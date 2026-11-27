import { Module, Controller, Get, Post, Patch, Delete, Body, Param, Query, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { MongooseModule, InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { Bed, BedSchema, Room, RoomSchema } from './schemas';
import { Allocation, AllocationSchema } from '../allocations/allocation.schema';
import { getPagination, paged, getSort } from '../../common/pagination';
import { Permissions, CurrentUser } from '../../common/decorators';
import { BranchScopeService } from '../../common/branch-scope.service';
import { AuditService } from '../../common/audit.service';

class BedDto {
  @IsString() @IsNotEmpty() room: string;
  @IsString() @IsNotEmpty() bedNumber: string;
  @IsOptional() @IsString() notes?: string;
}
class BedUpdateDto {
  @IsOptional() @IsEnum(['available', 'occupied', 'maintenance', 'inactive']) status?: string;
  @IsOptional() @IsString() notes?: string;
}

export class BedsService {
  constructor(
    @InjectModel(Bed.name) private readonly model: Model<Bed>,
    @InjectModel(Room.name) private readonly rooms: Model<Room>,
    @InjectModel(Allocation.name) private readonly allocations: Model<Allocation>,
    private readonly scope: BranchScopeService,
    private readonly audit: AuditService,
  ) {}

  async list(query: Record<string, unknown>, user: any) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = {
      ...this.scope.filter(user, query.branch as string | undefined),
    };
    if (query.room) filter.room = new Types.ObjectId(String(query.room));
    if (query.status) filter.status = query.status;
    const sort = getSort(query as any, ['bedNumber', 'createdAt'], { bedNumber: 1 });
    const [items, total] = await Promise.all([
      this.model.find(filter).sort(sort).skip(skip).limit(limit)
        .populate({ path: 'room', select: 'roomNumber category building', populate: { path: 'building', select: 'name' } })
        .lean(),
      this.model.countDocuments(filter),
    ]);
    return paged(items, total, page, limit);
  }

  async create(dto: BedDto, user: any) {
    const room = await this.rooms.findById(dto.room).lean();
    if (!room) throw new BadRequestException('Room সঠিক নয়');
    this.scope.assert(user, room.branch);
    const count = await this.model.countDocuments({ room: room._id });
    if (count >= room.capacity) throw new BadRequestException(`এই room-এর capacity (${room.capacity}) পূর্ণ হয়ে গেছে`);
    const exists = await this.model.exists({ room: room._id, bedNumber: dto.bedNumber.trim().toUpperCase() });
    if (exists) throw new ConflictException(`Bed ${dto.bedNumber.toUpperCase()} আগে থেকেই আছে`);
    const doc = await this.model.create({
      branch: room.branch,
      building: room.building,
      room: room._id,
      bedNumber: dto.bedNumber.trim().toUpperCase(),
      status: 'available',
      notes: dto.notes || '',
    });
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'BED_CREATED', module: 'infrastructure', targetId: String(doc._id), branch: String(room.branch), after: { room: dto.room, bedNumber: doc.bedNumber } });
    return doc.toJSON();
  }

  async update(id: string, dto: BedUpdateDto, user: any) {
    const bed = await this.model.findById(id);
    if (!bed) throw new NotFoundException('Bed পাওয়া যায়নি');
    this.scope.assert(user, bed.branch);
    if (dto.status === 'available' || dto.status === 'inactive') {
      const active = await this.allocations.countDocuments({ bed: bed._id, status: 'active' });
      if (active > 0) throw new ConflictException('এই bed-এ সক্রিয় allocation আছে — অবস্থা বদলানো যাবে না');
    }
    Object.assign(bed, dto);
    await bed.save();
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'BED_UPDATED', module: 'infrastructure', targetId: id, branch: String(bed.branch), after: dto });
    return bed.toJSON();
  }

  async remove(id: string, user: any) {
    const bed = await this.model.findById(id);
    if (!bed) throw new NotFoundException('Bed পাওয়া যায়নি');
    this.scope.assert(user, bed.branch);
    if (bed.status === 'occupied') throw new ConflictException('ব্যবহৃত bed মুছা যাবে না');
    const active = await this.allocations.countDocuments({ bed: bed._id, status: 'active' });
    if (active > 0) throw new ConflictException('এই bed-এ সক্রিয় allocation আছে');
    await bed.deleteOne();
    return { deleted: true };
  }
}

@Controller('beds')
export class BedsController {
  constructor(private readonly service: BedsService) {}

  @Get() @Permissions('infrastructure.read')
  list(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.list(query, user);
  }

  @Post() @Permissions('infrastructure.create')
  create(@Body() dto: BedDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Patch(':id') @Permissions('infrastructure.update')
  update(@Param('id') id: string, @Body() dto: BedUpdateDto, @CurrentUser() user: any) {
    return this.service.update(id, dto, user);
  }

  @Delete(':id') @Permissions('infrastructure.delete')
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.remove(id, user);
  }
}

@Module({
  imports: [MongooseModule.forFeature([
    { name: Bed.name, schema: BedSchema },
    { name: Room.name, schema: RoomSchema },
    { name: Allocation.name, schema: AllocationSchema },
  ])],
  controllers: [BedsController],
  providers: [BedsService],
  exports: [BedsService, MongooseModule],
})
export class BedsModule {}
