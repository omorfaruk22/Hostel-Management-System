import { Module, Controller, Get, Post, Patch, Delete, Body, Param, Query, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { MongooseModule, InjectModel, InjectConnection } from '@nestjs/mongoose';
import { Connection, Model, Types } from 'mongoose';
import { IsArray, IsBoolean, IsEnum, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Min, MinLength, Max } from 'class-validator';
import { Type } from 'class-transformer';
import { Room, RoomSchema, Bed, BedSchema, Building, BuildingSchema, Floor, FloorSchema } from './schemas';
import { Allocation, AllocationSchema } from '../allocations/allocation.schema';
import { getPagination, paged, getSort } from '../../common/pagination';
import { Permissions, CurrentUser } from '../../common/decorators';
import { BranchScopeService } from '../../common/branch-scope.service';
import { AuditService } from '../../common/audit.service';

class RoomDto {
  @IsOptional() @IsString() branch?: string;
  @IsString() @IsNotEmpty() building: string;
  @IsOptional() @IsString() floor?: string;
  @IsString() @MinLength(1) roomNumber: string;
  @IsEnum(['single', 'double', 'triple', 'dormitory', 'deluxe']) category: string;
  @Type(() => Number) @IsInt() @Min(1) @Max(50) capacity: number;
  @IsEnum(['boys', 'girls', 'any']) genderPolicy: string;
  @IsOptional() @IsArray() @IsString({ each: true }) amenities?: string[];
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) monthlyRent?: number;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsInt() @Min(0) @Max(50) @Type(() => Number) initialBeds?: number;
}
class RoomUpdateDto {
  @IsOptional() @IsString() floor?: string;
  @IsOptional() @IsEnum(['single', 'double', 'triple', 'dormitory', 'deluxe']) category?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50) capacity?: number;
  @IsOptional() @IsEnum(['boys', 'girls', 'any']) genderPolicy?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) amenities?: string[];
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) monthlyRent?: number;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsEnum(['available', 'occupied', 'maintenance', 'inactive']) status?: string;
}

export class RoomsService {
  constructor(
    @InjectModel(Room.name) private readonly model: Model<Room>,
    @InjectModel(Bed.name) private readonly beds: Model<Bed>,
    @InjectModel(Building.name) private readonly buildings: Model<Building>,
    @InjectModel(Floor.name) private readonly floors: Model<Floor>,
    @InjectModel(Allocation.name) private readonly allocations: Model<Allocation>,
    @InjectConnection() private readonly connection: Connection,
    private readonly scope: BranchScopeService,
    private readonly audit: AuditService,
  ) {}

  private escape(s: string) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  async list(query: Record<string, unknown>, user: any) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = {
      ...this.scope.filter(user, query.branch as string | undefined),
    };
    if (query.building) filter.building = new Types.ObjectId(String(query.building));
    if (query.floor) filter.floor = new Types.ObjectId(String(query.floor));
    if (query.status) filter.status = query.status;
    if (query.category) filter.category = query.category;
    if (query.genderPolicy) filter.genderPolicy = query.genderPolicy;
    const q = (query.search as string || '').trim();
    if (q) filter.roomNumber = new RegExp(this.escape(q), 'i');
    if (query.availableOnly === 'true') filter.status = 'available';
    const sort = getSort(query as any, ['roomNumber', 'createdAt', 'monthlyRent'], { roomNumber: 1 });
    const [items, total] = await Promise.all([
      this.model.find(filter).sort(sort).skip(skip).limit(limit)
        .populate('building', 'name').populate('floor', 'name').lean(),
      this.model.countDocuments(filter),
    ]);
    // Attach live bed statistics in one aggregation.
    const ids = items.map((r: any) => r._id);
    const stats = ids.length
      ? await this.beds.aggregate([
          { $match: { room: { $in: ids } } },
          { $group: { _id: '$room', total: { $sum: 1 }, available: { $sum: { $cond: [{ $eq: ['$status', 'available'] }, 1, 0] } }, occupied: { $sum: { $cond: [{ $eq: ['$status', 'occupied'] }, 1, 0] } } } },
        ])
      : [];
    const statMap = new Map(stats.map((s: any) => [String(s._id), s]));
    const withStats = items.map((r: any) => ({
      ...r,
      bedsTotal: statMap.get(String(r._id))?.total ?? 0,
      bedsAvailable: statMap.get(String(r._id))?.available ?? 0,
      bedsOccupied: statMap.get(String(r._id))?.occupied ?? 0,
    }));
    return paged(withStats, total, page, limit);
  }

  async get(id: string, user: any) {
    const room = await this.model.findById(id).populate('building', 'name').populate('floor', 'name').lean();
    if (!room) throw new NotFoundException('Room পাওয়া যায়নি');
    this.scope.assert(user, (room as any).branch);
    const beds = await this.beds.find({ room: room._id }).sort({ bedNumber: 1 }).lean();
    return { ...room, beds };
  }

  async create(dto: RoomDto, user: any) {
    const branch = this.scope.resolveWriteBranch(user, dto.branch);
    const building = await this.buildings.findById(dto.building).lean();
    if (!building) throw new BadRequestException('Building সঠিক নয়');
    if (String(building.branch) !== String(branch)) throw new BadRequestException('Building এই branch-এর অন্তর্গত নয়');
    if (dto.floor) {
      const floor = await this.floors.findById(dto.floor).lean();
      if (!floor || String(floor.branch) !== String(branch)) throw new BadRequestException('Floor সঠিক নয়');
    }
    const initialBeds = dto.initialBeds ?? 0;
    if (initialBeds > dto.capacity) throw new BadRequestException('শুরুর bed সংখ্যা capacity-এর বেশি হতে পারে না');

    // Room + initial beds in ONE transaction so we never get a room without beds.
    const session = await this.connection.startSession();
    let createdId: Types.ObjectId | undefined;
    try {
      await session.withTransaction(async () => {
        const [room] = await this.model.create([{
          branch: new Types.ObjectId(branch),
          building: new Types.ObjectId(dto.building),
          floor: dto.floor ? new Types.ObjectId(dto.floor) : undefined,
          roomNumber: dto.roomNumber.trim(),
          category: dto.category,
          capacity: dto.capacity,
          genderPolicy: dto.genderPolicy,
          amenities: dto.amenities || [],
          monthlyRent: dto.monthlyRent ?? 0,
          notes: dto.notes || '',
        }], { session });
        if (initialBeds > 0) {
          await this.beds.create(
            Array.from({ length: initialBeds }, (_, i) => ({
              branch: new Types.ObjectId(branch),
              building: new Types.ObjectId(dto.building),
              room: room._id,
              bedNumber: String(i + 1),
              status: 'available',
            })),
            { session, ordered: true },
          );
        }
        createdId = room._id;
      });
    } finally {
      await session.endSession();
    }
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'ROOM_CREATED', module: 'infrastructure', targetId: String(createdId), branch, after: { roomNumber: dto.roomNumber, beds: initialBeds } });
    return this.get(String(createdId), user);
  }

  async update(id: string, dto: RoomUpdateDto, user: any) {
    const room = await this.model.findById(id);
    if (!room) throw new NotFoundException('Room পাওয়া যায়নি');
    this.scope.assert(user, room.branch);
    if (dto.capacity !== undefined && dto.capacity < room.capacity) {
      const bedCount = await this.beds.countDocuments({ room: room._id });
      if (bedCount > dto.capacity) throw new BadRequestException(`room-এ ইতিমধ্যে ${bedCount}টি bed আছে — capacity এর নিচে নামানো যাবে না`);
    }
    Object.assign(room, { ...dto, floor: dto.floor ? new Types.ObjectId(dto.floor) : room.floor });
    await room.save();
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'ROOM_UPDATED', module: 'infrastructure', targetId: id, branch: String(room.branch) });
    return room.toJSON();
  }

  async remove(id: string, user: any) {
    const room = await this.model.findById(id);
    if (!room) throw new NotFoundException('Room পাওয়া যায়নি');
    this.scope.assert(user, room.branch);
    const [occupied, allocations] = await Promise.all([
      this.beds.countDocuments({ room: room._id, status: 'occupied' }),
      this.allocations.countDocuments({ room: room._id, status: 'active' }),
    ]);
    if (occupied > 0 || allocations > 0) throw new ConflictException('এই room-এ সক্রিয় বাসিন্দা আছেন — আগে check-out/transfer করুন');
    const session = await this.connection.startSession();
    await session.withTransaction(async () => {
      await this.beds.deleteMany({ room: room._id }, { session });
      await this.model.deleteOne({ _id: room._id }, { session });
    });
    await session.endSession();
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'ROOM_DELETED', module: 'infrastructure', targetId: id, branch: String(room.branch) });
    return { deleted: true };
  }
}

@Controller('rooms')
export class RoomsController {
  constructor(private readonly service: RoomsService) {}

  @Get() @Permissions('infrastructure.read')
  list(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.list(query, user);
  }

  @Get(':id') @Permissions('infrastructure.read')
  get(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.get(id, user);
  }

  @Post() @Permissions('infrastructure.create')
  create(@Body() dto: RoomDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Patch(':id') @Permissions('infrastructure.update')
  update(@Param('id') id: string, @Body() dto: RoomUpdateDto, @CurrentUser() user: any) {
    return this.service.update(id, dto, user);
  }

  @Delete(':id') @Permissions('infrastructure.delete')
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.remove(id, user);
  }
}

@Module({
  imports: [MongooseModule.forFeature([
    { name: Room.name, schema: RoomSchema },
    { name: Bed.name, schema: BedSchema },
    { name: Building.name, schema: BuildingSchema },
    { name: Floor.name, schema: FloorSchema },
    { name: Allocation.name, schema: AllocationSchema },
  ])],
  controllers: [RoomsController],
  providers: [RoomsService],
  exports: [RoomsService, MongooseModule],
})
export class RoomsModule {}
