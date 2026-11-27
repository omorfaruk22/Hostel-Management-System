import { Module, Controller, Get, Post, Patch, Body, Param, Query, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { MongooseModule, InjectModel, InjectConnection, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Connection, HydratedDocument, Model, Types } from 'mongoose';
import { IsBoolean, IsDateString, IsEmail, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, Min, MinLength, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { Throttle } from '@nestjs/throttler';
import { baseSchemaOptions, moneyPath } from '../../common/utils/money';
import { getPagination, paged, searchFilter, getSort } from '../../common/pagination';
import { Permissions, CurrentUser, Public } from '../../common/decorators';
import { BranchScopeService } from '../../common/branch-scope.service';
import { AuditService } from '../../common/audit.service';
import { CounterService } from '../../common/counter.service';
import { Student, StudentSchema } from '../students/students.module';
import { Guardian, GuardianSchema } from '../guardians/guardians.module';
import { Allocation, AllocationSchema } from '../allocations/allocation.schema';
import { Bed, BedSchema, Room, RoomSchema } from '../infrastructure/schemas';
import { Branch, BranchSchema } from '../branches/branches.module';

class EmergencyContactDto {
  @IsString() name: string;
  @IsString() relation: string;
  @IsString() phone: string;
}
class EducationDto {
  @IsOptional() @IsString() institution?: string;
  @IsOptional() @IsString() classOrYear?: string;
  @IsOptional() @IsString() group?: string;
}
class GuardianSnapshotDto {
  @IsString() name: string;
  @IsString() relation: string;
  @IsString() phone: string;
  @IsOptional() @IsEmail() email?: string;
}

export type AdmissionDocument = HydratedDocument<Admission>;

@Schema({ ...baseSchemaOptions, collection: 'admissions' })
export class Admission {
  @Prop({ required: true, unique: true, index: true })
  applicationId: string; // e.g. ADM-00001

  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true, index: true })
  branch: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, enum: ['male', 'female'], index: true })
  gender: string;

  @Prop()
  dateOfBirth?: Date;

  @Prop({ required: true, trim: true, index: true })
  phone: string;

  @Prop({ lowercase: true, trim: true })
  email?: string;

  @Prop({ required: true })
  address: string;

  @Prop({ type: Object })
  education?: EducationDto;

  @Prop({ type: Object })
  emergencyContact?: EmergencyContactDto;

  @Prop({ type: Object })
  guardianSnapshot?: GuardianSnapshotDto;

  @Prop({ default: '' })
  notes: string;

  @Prop({ required: true, enum: ['pending', 'verified', 'approved', 'rejected'], default: 'pending', index: true })
  status: string;

  @Prop({ default: () => new Date() })
  appliedAt: Date;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  reviewedBy?: Types.ObjectId;

  @Prop()
  reviewedAt?: Date;

  @Prop({ default: '' })
  reviewNote: string;

  @Prop(moneyPath({ default: 0 }))
  admissionFee: number;

  @Prop({ default: false })
  admissionFeePaid: boolean;

  @Prop({ type: Types.ObjectId, ref: 'Student' })
  student?: Types.ObjectId;
}
export const AdmissionSchema = SchemaFactory.createForClass(Admission);

class CreateAdmissionDto {
  @IsOptional() @IsString() branch?: string;
  @IsString() @MinLength(2) name: string;
  @IsEnum(['male', 'female']) gender: string;
  @IsOptional() @IsDateString() dateOfBirth?: string;
  @IsString() phone: string;
  @IsOptional() @IsEmail() email?: string;
  @IsString() address: string;
  @IsOptional() @ValidateNested() @Type(() => EducationDto) education?: EducationDto;
  @IsOptional() @ValidateNested() @Type(() => EmergencyContactDto) emergencyContact?: EmergencyContactDto;
  @IsOptional() @ValidateNested() @Type(() => GuardianSnapshotDto) guardian?: GuardianSnapshotDto;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) admissionFee?: number;
}
class ReviewDto {
  @IsOptional() @IsString() note?: string;
}
class ApproveDto {
  @IsOptional() @IsString() roomId?: string;
  @IsOptional() @IsString() bedId?: string;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) monthlyRent?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) securityDeposit?: number;
  @IsOptional() @IsBoolean() admissionFeePaid?: boolean;
  @IsOptional() @IsDateString() expectedCheckOutDate?: string;
  @IsOptional() @IsString() note?: string;
}

export class AdmissionsService {
  constructor(
    @InjectModel(Admission.name) private readonly model: Model<Admission>,
    @InjectModel(Student.name) private readonly students: Model<Student>,
    @InjectModel(Guardian.name) private readonly guardians: Model<Guardian>,
    @InjectModel(Allocation.name) private readonly allocations: Model<Allocation>,
    @InjectModel(Bed.name) private readonly beds: Model<Bed>,
    @InjectModel(Room.name) private readonly rooms: Model<Room>,
    @InjectModel(Branch.name) private readonly branches: Model<Branch>,
    @InjectConnection() private readonly connection: Connection,
    private readonly scope: BranchScopeService,
    private readonly audit: AuditService,
    private readonly counters: CounterService,
  ) {}

  async publicApply(dto: CreateAdmissionDto) {
    // Public applicants must pick a real, active branch.
    if (!dto.branch) throw new BadRequestException('branch উল্লেখ করুন');
    const branch = await this.branches.findOne({ _id: dto.branch, status: 'active' }).lean();
    if (!branch) throw new BadRequestException('Branch সক্রিয় নয় অথবা নেই');
    return this.createInternal({ ...dto, branch: dto.branch }, undefined);
  }

  staffCreate(dto: CreateAdmissionDto, user: any) {
    const branch = this.scope.resolveWriteBranch(user, dto.branch);
    return this.createInternal({ ...dto, branch }, user);
  }

  private async createInternal(dto: CreateAdmissionDto, user?: any) {
    const seq = await this.counters.next('admission');
    const doc = await this.model.create({
      applicationId: `ADM-${String(seq).padStart(5, '0')}`,
      branch: new Types.ObjectId(dto.branch),
      name: dto.name,
      gender: dto.gender,
      dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : undefined,
      phone: dto.phone,
      email: dto.email,
      address: dto.address,
      education: dto.education,
      emergencyContact: dto.emergencyContact,
      guardianSnapshot: dto.guardian,
      notes: dto.notes || '',
      admissionFee: dto.admissionFee ?? 0,
      status: 'pending',
    });
    await this.audit.log({ actorId: user?.id, actorLabel: user?.email || 'public-applicant', action: 'ADMISSION_APPLIED', module: 'admissions', targetId: String(doc._id), branch: dto.branch });
    return doc.toJSON();
  }

  async list(query: Record<string, unknown>, user: any) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = {
      ...searchFilter(query.search as string, ['name', 'phone', 'applicationId']),
      ...this.scope.filter(user, query.branch as string | undefined),
    };
    if (query.status) filter.status = query.status;
    const sort = getSort(query as any, ['createdAt', 'appliedAt', 'name', 'applicationId'], { appliedAt: -1 });
    const [items, total] = await Promise.all([
      this.model.find(filter).sort(sort).skip(skip).limit(limit).populate('branch', 'name code').populate('student', 'studentId').lean(),
      this.model.countDocuments(filter),
    ]);
    return paged(items, total, page, limit);
  }

  async get(id: string, user: any) {
    const doc = await this.model.findById(id).populate('branch', 'name code type').populate('student').lean();
    if (!doc) throw new NotFoundException('আবেদন পাওয়া যায়নি');
    this.scope.assert(user, (doc as any).branch?._id ?? doc.branch);
    return doc;
  }

  async verify(id: string, dto: ReviewDto, user: any) {
    const doc = await this.model.findById(id);
    if (!doc) throw new NotFoundException('আবেদন পাওয়া যায়নি');
    this.scope.assert(user, doc.branch);
    if (doc.status !== 'pending') throw new BadRequestException('শুধুমাত্র pending আবেদন verify করা যায়');
    doc.status = 'verified';
    doc.reviewNote = dto?.note || '';
    doc.reviewedBy = new Types.ObjectId(user.id);
    doc.reviewedAt = new Date();
    await doc.save();
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'ADMISSION_VERIFIED', module: 'admissions', targetId: id, branch: String(doc.branch) });
    return doc.toJSON();
  }

  async reject(id: string, dto: ReviewDto, user: any) {
    const doc = await this.model.findById(id);
    if (!doc) throw new NotFoundException('আবেদন পাওয়া যায়নি');
    this.scope.assert(user, doc.branch);
    if (doc.status === 'approved') throw new BadRequestException('Approved আবেদন reject করা যাবে না');
    doc.status = 'rejected';
    doc.reviewNote = dto?.note || '';
    doc.reviewedBy = new Types.ObjectId(user.id);
    doc.reviewedAt = new Date();
    await doc.save();
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'ADMISSION_REJECTED', module: 'admissions', targetId: id, branch: String(doc.branch) });
    return doc.toJSON();
  }

  /**
   * Approve → create student (+ optional guardian + optional bed allocation)
   * in ONE MongoDB transaction.
   */
  async approve(id: string, dto: ApproveDto, user: any) {
    const application = await this.model.findById(id);
    if (!application) throw new NotFoundException('আবেদন পাওয়া যায়নি');
    this.scope.assert(user, application.branch);
    if (application.status === 'approved') throw new ConflictException('এই আবেদন আগেই approve হয়েছে');
    if (application.status === 'rejected') throw new BadRequestException('Rejected আবেদন approve করা যাবে না');

    if (dto.bedId && !dto.roomId) throw new BadRequestException('bedId দিলে roomId-ও লাগবে');

    const session = await this.connection.startSession();
    let studentResult: any;
    try {
      await session.withTransaction(async () => {
        // 1) Resolve bed availability inside the transaction (no race condition)
        let room: any = null;
        let bed: any = null;
        if (dto.roomId) {
          room = await this.rooms.findOne({ _id: dto.roomId, branch: application.branch }).session(session);
          if (!room) throw new BadRequestException('Room সঠিক নয়');
        }
        if (dto.bedId) {
          bed = await this.beds.findOne({ _id: dto.bedId, room: dto.roomId }).session(session);
          if (!bed) throw new BadRequestException('Bed সঠিক নয়');
          if (bed.status !== 'available') throw new ConflictException('এই bed টি ইতিমধ্যে দখল হয়ে গেছে');
        }

        // 2) Optional guardian snapshot → create guardian record
        let guardianId: Types.ObjectId | undefined;
        const gs = application.guardianSnapshot;
        if (gs?.name && gs?.phone) {
          const [guardian] = await this.guardians.create([{
            name: gs.name, relation: gs.relation || 'guardian', phone: gs.phone, email: gs.email,
            students: [],
          }], { session });
          guardianId = guardian._id;
        }

        // 3) Create student
        const seq = await this.counters.next('student');
        const studentId = `STU-${String(seq).padStart(5, '0')}`;
        const [student] = await this.students.create([{
          studentId,
          branch: application.branch,
          name: application.name,
          gender: application.gender,
          dateOfBirth: application.dateOfBirth,
          phone: application.phone,
          email: application.email,
          presentAddress: application.address,
          permanentAddress: application.address,
          education: application.education,
          emergencyContact: application.emergencyContact,
          admissionDate: new Date(),
          guardian: guardianId,
          currentRoom: room?._id,
          currentBed: bed?._id,
          status: 'active',
        }], { session });

        if (guardianId) {
          await this.guardians.updateOne({ _id: guardianId }, { $set: { students: [student._id] } }).session(session);
        }

        // 4) Optional bed allocation
        if (bed) {
          await this.allocations.create([{
            branch: application.branch,
            student: student._id,
            room: room._id,
            bed: bed._id,
            checkInDate: new Date(),
            expectedCheckOutDate: dto.expectedCheckOutDate ? new Date(dto.expectedCheckOutDate) : undefined,
            status: 'active',
            reason: 'check-in',
            securityDeposit: dto.securityDeposit ?? 0,
            monthlyRent: dto.monthlyRent ?? 0,
            createdBy: new Types.ObjectId(user.id),
          }], { session });
          await this.beds.updateOne({ _id: bed._id }, { $set: { status: 'occupied' } }).session(session);
          const remaining = await this.beds.countDocuments({ room: room._id, status: 'available' }).session(session);
          if (remaining === 0) {
            await this.rooms.updateOne({ _id: room._id }, { $set: { status: 'occupied' } }).session(session);
          }
        }

        application.status = 'approved';
        application.student = student._id as Types.ObjectId;
        application.reviewedBy = new Types.ObjectId(user.id);
        application.reviewedAt = new Date();
        application.reviewNote = dto.note || '';
        if (dto.admissionFeePaid !== undefined) application.admissionFeePaid = dto.admissionFeePaid;
        await application.save({ session });
        studentResult = student.toJSON();
      });
    } finally {
      await session.endSession();
    }

    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'ADMISSION_APPROVED', module: 'admissions', targetId: id, branch: String(application.branch), after: { studentId: studentResult?.studentId } });
    return { approved: true, student: studentResult };
  }
}

@Controller('admissions')
export class AdmissionsController {
  constructor(private readonly service: AdmissionsService) {}

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('apply')
  apply(@Body() dto: CreateAdmissionDto) {
    return this.service.publicApply(dto);
  }

  @Get() @Permissions('admissions.read')
  list(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.list(query, user);
  }

  @Get(':id') @Permissions('admissions.read')
  get(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.get(id, user);
  }

  @Post() @Permissions('admissions.create')
  create(@Body() dto: CreateAdmissionDto, @CurrentUser() user: any) {
    return this.service.staffCreate(dto, user);
  }

  @Patch(':id/verify') @Permissions('admissions.approve')
  verify(@Param('id') id: string, @Body() dto: ReviewDto, @CurrentUser() user: any) {
    return this.service.verify(id, dto, user);
  }

  @Patch(':id/reject') @Permissions('admissions.approve')
  reject(@Param('id') id: string, @Body() dto: ReviewDto, @CurrentUser() user: any) {
    return this.service.reject(id, dto, user);
  }

  @Post(':id/approve') @Permissions('admissions.approve')
  approve(@Param('id') id: string, @Body() dto: ApproveDto, @CurrentUser() user: any) {
    return this.service.approve(id, dto, user);
  }
}

@Module({
  imports: [MongooseModule.forFeature([
    { name: Admission.name, schema: AdmissionSchema },
    { name: Student.name, schema: StudentSchema },
    { name: Guardian.name, schema: GuardianSchema },
    { name: Allocation.name, schema: AllocationSchema },
    { name: Bed.name, schema: BedSchema },
    { name: Room.name, schema: RoomSchema },
    { name: Branch.name, schema: BranchSchema },
  ])],
  controllers: [AdmissionsController],
  providers: [AdmissionsService],
  exports: [AdmissionsService, MongooseModule],
})
export class AdmissionsModule {}
