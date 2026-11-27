import { Module, Controller, Get, Post, Patch, Delete, Body, Param, Query, NotFoundException, ConflictException } from '@nestjs/common';
import { MongooseModule, InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, Min, MinLength } from 'class-validator';
import { Type } from 'class-transformer';
import { Building, BuildingSchema, Room, RoomSchema } from './schemas';
import { getPagination, paged, searchFilter, getSort } from '../../common/pagination';
import { Permissions, CurrentUser } from '../../common/decorators';
import { BranchScopeService } from '../../common/branch-scope.service';
import { AuditService } from '../../common/audit.service';

class BuildingDto {
  @IsOptional() @IsString() branch?: string;
  @IsString() @MinLength(1) @IsNotEmpty() name: string;
  @IsOptional() @IsString() code?: string;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) floorsCount?: number;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsEnum(['active', 'inactive']) status?: string;
}

export class BuildingsService {
  constructor(
    @InjectModel(Building.name) private readonly model: Model<Building>,
    @InjectModel(Room.name) private readonly rooms: Model<Room>,
    private readonly scope: BranchScopeService,
    private readonly audit: AuditService,
  ) {}

  async list(query: Record<string, unknown>, user: any) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = {
      ...searchFilter(query.search as string, ['name', 'code', 'notes']),
      ...this.scope.filter(user, query.branch as string | undefined),
    };
    if (query.status) filter.status = query.status;
    const sort = getSort(query as any, ['createdAt', 'name']);
    const [items, total] = await Promise.all([
      this.model.find(filter).sort(sort).skip(skip).limit(limit).lean(),
      this.model.countDocuments(filter),
    ]);
    return paged(items, total, page, limit);
  }

  async get(id: string, user: any) {
    const doc = await this.model.findById(id).lean();
    if (!doc) throw new NotFoundException('Building পাওয়া যায়নি');
    this.scope.assert(user, doc.branch);
    return doc;
  }

  async create(dto: BuildingDto, user: any) {
    const branch = this.scope.resolveWriteBranch(user, dto.branch);
    const doc = await this.model.create({
      branch: new Types.ObjectId(branch),
      name: dto.name.trim(),
      code: (dto.code || '').trim(),
      floorsCount: dto.floorsCount ?? 1,
      notes: dto.notes || '',
      status: dto.status || 'active',
    });
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'BUILDING_CREATED', module: 'infrastructure', targetId: String(doc._id), branch, after: { name: doc.name } });
    return doc.toJSON();
  }

  async update(id: string, dto: Partial<BuildingDto>, user: any) {
    const doc = await this.model.findById(id);
    if (!doc) throw new NotFoundException('Building পাওয়া যায়নি');
    this.scope.assert(user, doc.branch);
    Object.assign(doc, {
      ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
      ...(dto.code !== undefined ? { code: dto.code } : {}),
      ...(dto.floorsCount !== undefined ? { floorsCount: dto.floorsCount } : {}),
      ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
      ...(dto.status !== undefined ? { status: dto.status } : {}),
    });
    await doc.save();
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'BUILDING_UPDATED', module: 'infrastructure', targetId: id, branch: String(doc.branch) });
    return doc.toJSON();
  }

  async remove(id: string, user: any) {
    const doc = await this.model.findById(id);
    if (!doc) throw new NotFoundException('Building পাওয়া যায়নি');
    this.scope.assert(user, doc.branch);
    const rooms = await this.rooms.countDocuments({ building: doc._id });
    if (rooms > 0) throw new ConflictException(`এই building-এ ${rooms}টি room আছে। আগে room গুলো মুছুন/সরিয়ে নিন।`);
    await doc.deleteOne();
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'BUILDING_DELETED', module: 'infrastructure', targetId: id, branch: String(doc.branch) });
    return { deleted: true };
  }
}

@Controller('buildings')
export class BuildingsController {
  constructor(private readonly service: BuildingsService) {}

  @Get() @Permissions('infrastructure.read')
  list(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.list(query, user);
  }

  @Get(':id') @Permissions('infrastructure.read')
  get(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.get(id, user);
  }

  @Post() @Permissions('infrastructure.create')
  create(@Body() dto: BuildingDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Patch(':id') @Permissions('infrastructure.update')
  update(@Param('id') id: string, @Body() dto: Partial<BuildingDto>, @CurrentUser() user: any) {
    return this.service.update(id, dto, user);
  }

  @Delete(':id') @Permissions('infrastructure.delete')
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.remove(id, user);
  }
}

@Module({
  imports: [MongooseModule.forFeature([
    { name: Building.name, schema: BuildingSchema },
    { name: Room.name, schema: RoomSchema },
  ])],
  controllers: [BuildingsController],
  providers: [BuildingsService],
  exports: [BuildingsService, MongooseModule],
})
export class BuildingsModule {}

