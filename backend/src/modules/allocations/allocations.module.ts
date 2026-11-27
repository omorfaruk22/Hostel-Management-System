import { Module, Controller, Get, Post, Body, Param, Query, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { MongooseModule, InjectModel, InjectConnection } from '@nestjs/mongoose';
import { Connection, Model, Types } from 'mongoose';
import { IsDateString, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { Allocation, AllocationSchema } from './allocation.schema';
import { Student, StudentSchema } from '../students/students.module';
import { Bed, BedSchema, Room, RoomSchema } from '../infrastructure/schemas';
import { getPagination, paged, getSort } from '../../common/pagination';
import { Permissions, CurrentUser } from '../../common/decorators';
import { BranchScopeService } from '../../common/branch-scope.service';
import { AuditService } from '../../common/audit.service';

class CheckInDto {
  @IsString() @IsNotEmpty() studentId: string;
  @IsString() @IsNotEmpty() roomId: string;
  @IsString() @IsNotEmpty() bedId: string;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) securityDeposit?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) monthlyRent?: number;
  @IsOptional() @IsDateString() expectedCheckOutDate?: string;
  @IsOptional() @IsString() notes?: string;
}
class TransferDto {
  @IsString() @IsNotEmpty() studentId: string;
  @IsString() @IsNotEmpty() roomId: string;
  @IsString() @IsNotEmpty() bedId: string;
  @IsOptional() @IsString() notes?: string;
}
class CheckOutDto {
  @IsString() @IsNotEmpty() studentId: string;
  @IsOptional() @IsString() notes?: string;
}

export class AllocationsService {
  constructor(
    @InjectModel(Allocation.name) private readonly model: Model<Allocation>,
    @InjectModel(Student.name) private readonly students: Model<Student>,
    @InjectModel(Bed.name) private readonly beds: Model<Bed>,
    @InjectModel(Room.name) private readonly rooms: Model<Room>,
    @InjectConnection() private readonly connection: Connection,
    private readonly scope: BranchScopeService,
    private readonly audit: AuditService,
  ) {}

  async list(query: Record<string, unknown>, user: any) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = {
      ...this.scope.filter(user, query.branch as string | undefined),
    };
    if (query.student) filter.student = new Types.ObjectId(String(query.student));
    if (query.bed) filter.bed = new Types.ObjectId(String(query.bed));
    if (query.room) filter.room = new Types.ObjectId(String(query.room));
    if (query.status) filter.status = query.status;
    const sort = getSort(query as any, ['createdAt', 'checkInDate'], { checkInDate: -1 });
    const [items, total] = await Promise.all([
      this.model.find(filter).sort(sort).skip(skip).limit(limit)
        .populate('student', 'name studentId phone')
        .populate('room', 'roomNumber category').populate('bed', 'bedNumber')
        .lean(),
      this.model.countDocuments(filter),
    ]);
    return paged(items, total, page, limit);
  }

  private async lockRoomAndBed(session: any, branch: Types.ObjectId, roomId: string, bedId: string) {
    const room = await this.rooms.findOne({ _id: roomId, branch }).session(session);
    if (!room) throw new BadRequestException('Room সঠিক নয়');
    const bed = await this.beds.findOne({ _id: bedId, room: room._id }).session(session);
    if (!bed) throw new BadRequestException('Bed সঠিক নয়');
    if (bed.status !== 'available') throw new ConflictException('এই bed ইতিমধ্যে দখল হয়ে গেছে');
    return { room, bed };
  }

  private async syncRoomStatus(session: any, roomId: Types.ObjectId) {
    const available = await this.beds.countDocuments({ room: roomId, status: 'available' }).session(session);
    await this.rooms.updateOne({ _id: roomId }, { $set: { status: available === 0 ? 'occupied' : 'available' } }).session(session);
  }

  async checkIn(dto: CheckInDto, user: any) {
    const student = await this.students.findById(dto.studentId);
    if (!student) throw new NotFoundException('Student পাওয়া যায়নি');
    this.scope.assert(user, student.branch);
    if (student.status !== 'active') throw new BadRequestException('শুধুমাত্র active student-কে check-in করা যায়');
    const existing = await this.model.findOne({ student: student._id, status: 'active' }).lean();
    if (existing) throw new ConflictException('এই student-এর ইতিমধ্যে সক্রিয় allocation আছে — transfer করুন');

    const session = await this.connection.startSession();
    let allocationId: string | undefined;
    try {
      await session.withTransaction(async () => {
        const { room, bed } = await this.lockRoomAndBed(session, student.branch as Types.ObjectId, dto.roomId, dto.bedId);
        const [allocation] = await this.model.create([{
          branch: student.branch,
          student: student._id,
          room: room._id,
          bed: bed._id,
          checkInDate: new Date(),
          expectedCheckOutDate: dto.expectedCheckOutDate ? new Date(dto.expectedCheckOutDate) : undefined,
          status: 'active',
          reason: 'check-in',
          securityDeposit: dto.securityDeposit ?? 0,
          monthlyRent: dto.monthlyRent ?? 0,
          notes: dto.notes || '',
          createdBy: new Types.ObjectId(user.id),
        }], { session });
        allocationId = String(allocation._id);
        await this.beds.updateOne({ _id: bed._id }, { $set: { status: 'occupied' } }).session(session);
        await this.syncRoomStatus(session, room._id);
        student.currentRoom = room._id as Types.ObjectId;
        student.currentBed = bed._id as Types.ObjectId;
        await student.save({ session });
      });
    } finally {
      await session.endSession();
    }
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'BED_CHECKIN', module: 'allocations', targetId: allocationId, branch: String(student.branch), after: { student: String(student._id), bed: dto.bedId } });
    return { allocationId, message: 'Check-in সফল হয়েছে' };
  }

  async transfer(dto: TransferDto, user: any) {
    const student = await this.students.findById(dto.studentId);
    if (!student) throw new NotFoundException('Student পাওয়া যায়নি');
    this.scope.assert(user, student.branch);

    const session = await this.connection.startSession();
    let newAllocationId: string | undefined;
    try {
      await session.withTransaction(async () => {
        const current = await this.model.findOne({ student: student._id, status: 'active' }).session(session);
        if (!current) throw new BadRequestException('এই student-এর সক্রিয় allocation নেই');
        const { room, bed } = await this.lockRoomAndBed(session, student.branch as Types.ObjectId, dto.roomId, dto.bedId);
        if (String(bed._id) === String(current.bed)) throw new BadRequestException('student ইতিমধ্যে এই bed-এ আছে');

        // Close the old allocation (history preserved), open the new one.
        current.status = 'transferred';
        current.actualCheckOutDate = new Date();
        await current.save({ session });

        const [next] = await this.model.create([{
          branch: student.branch,
          student: student._id,
          room: room._id,
          bed: bed._id,
          checkInDate: new Date(),
          expectedCheckOutDate: current.expectedCheckOutDate,
          status: 'active',
          reason: 'transfer',
          securityDeposit: current.securityDeposit,
          monthlyRent: current.monthlyRent,
          previousAllocation: current._id,
          notes: dto.notes || '',
          createdBy: new Types.ObjectId(user.id),
        }], { session });
        newAllocationId = String(next._id);

        await this.beds.updateOne({ _id: current.bed }, { $set: { status: 'available' } }).session(session);
        await this.beds.updateOne({ _id: bed._id }, { $set: { status: 'occupied' } }).session(session);
        await this.syncRoomStatus(session, current.room as Types.ObjectId);
        await this.syncRoomStatus(session, room._id);

        student.currentRoom = room._id as Types.ObjectId;
        student.currentBed = bed._id as Types.ObjectId;
        await student.save({ session });
      });
    } finally {
      await session.endSession();
    }
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'ROOM_TRANSFER', module: 'allocations', targetId: newAllocationId, branch: String(student.branch), after: { bed: dto.bedId } });
    return { allocationId: newAllocationId, message: 'Transfer সফল হয়েছে' };
  }

  async checkOut(dto: CheckOutDto, user: any) {
    const student = await this.students.findById(dto.studentId);
    if (!student) throw new NotFoundException('Student পাওয়া যায়নি');
    this.scope.assert(user, student.branch);

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const current = await this.model.findOne({ student: student._id, status: 'active' }).session(session);
        if (!current) throw new BadRequestException('এই student-এর সক্রিয় allocation নেই');
        current.status = 'checkedOut';
        current.actualCheckOutDate = new Date();
        if (dto.notes) current.notes = [current.notes, dto.notes].filter(Boolean).join(' | ');
        await current.save({ session });
        await this.beds.updateOne({ _id: current.bed }, { $set: { status: 'available' } }).session(session);
        await this.syncRoomStatus(session, current.room as Types.ObjectId);
        student.currentRoom = undefined;
        student.currentBed = undefined;
        student.status = 'checkedOut';
        await student.save({ session });
      });
    } finally {
      await session.endSession();
    }
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'BED_CHECKOUT', module: 'allocations', branch: String(student.branch), after: { student: String(student._id) } });
    return { message: 'Check-out সফল হয়েছে' };
  }
}

@Controller('allocations')
export class AllocationsController {
  constructor(private readonly service: AllocationsService) {}

  @Get() @Permissions('allocations.read')
  list(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.list(query, user);
  }

  @Post('check-in') @Permissions('allocations.create')
  checkIn(@Body() dto: CheckInDto, @CurrentUser() user: any) {
    return this.service.checkIn(dto, user);
  }

  @Post('transfer') @Permissions('allocations.manage')
  transfer(@Body() dto: TransferDto, @CurrentUser() user: any) {
    return this.service.transfer(dto, user);
  }

  @Post('check-out') @Permissions('allocations.manage')
  checkOut(@Body() dto: CheckOutDto, @CurrentUser() user: any) {
    return this.service.checkOut(dto, user);
  }
}

@Module({
  imports: [MongooseModule.forFeature([
    { name: Allocation.name, schema: AllocationSchema },
    { name: Student.name, schema: StudentSchema },
    { name: Bed.name, schema: BedSchema },
    { name: Room.name, schema: RoomSchema },
  ])],
  controllers: [AllocationsController],
  providers: [AllocationsService],
  exports: [AllocationsService, MongooseModule],
})
export class AllocationsModule {}
