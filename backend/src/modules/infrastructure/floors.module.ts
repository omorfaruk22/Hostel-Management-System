import { Module, Controller, Get, Post, Patch, Delete, Body, Param, Query, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { MongooseModule, InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { IsNotEmpty, IsNumber, IsOptional, IsString, MinLength } from 'class-validator';
import { Type } from 'class-transformer';
import { Floor, FloorSchema, Building, BuildingSchema, Room, RoomSchema } from './schemas';
import { getPagination, paged, searchFilter, getSort } from '../../common/pagination';
import { Permissions, CurrentUser } from '../../common/decorators';
import { BranchScopeService } from '../../common/branch-scope.service';
import { AuditService } from '../../common/audit.service';

class FloorDto {
  @IsOptional() @IsString() branch?: string;
  @IsString() @IsNotEmpty() building: string;
  @IsString() @MinLength(1) name: string;
  @IsOptional() @Type(() => Number) @IsNumber() order?: number;
}

export class FloorsService {
  constructor(
    @InjectModel(Floor.name) private readonly model: Model<Floor>,
    @InjectModel(Building.name) private readonly buildings: Model<Building>,
    @InjectModel(Room.name) private readonly rooms: Model<Room>,
    private readonly scope: BranchScopeService,
    private readonly audit: AuditService,
  ) {}

  async list(query: Record<string, unknown>, user: any) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = {
      ...searchFilter(query.search as string, ['name']),
      ...this.scope.filter(user, query.branch as string | undefined),
    };
    if (query.building) {
      this.scope.assert(user, await this.branchOfBuilding(String(query.building)));
      filter.building = new Types.ObjectId(String(query.building));
    }
    const sort = getSort(query as any, ['order', 'name', 'createdAt'], { order: 1 });
    const [items, total] = await Promise.all([
      this.model.find(filter).sort(sort).skip(skip).limit(limit).populate('building', 'name').lean(),
      this.model.countDocuments(filter),
    ]);
    return paged(items, total, page, limit);
  }

  private async branchOfBuilding(buildingId: string): Promise<string> {
    const b = await this.buildings.findById(buildingId).select('branch').lean();
    if (!b) throw new BadRequestException('Building ঠিকমতো উল্লেখ করা হয়নি');
    return String(b.branch);
  }

  async create(dto: FloorDto, user: any) {
    const branch = await this.branchOfBuilding(dto.building);
    this.scope.assert(user, branch);
    const doc = await this.model.create({
      branch: new Types.ObjectId(branch),
      building: new Types.ObjectId(dto.building),
      name: dto.name.trim(),
      order: dto.order ?? 0,
    });
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'FLOOR_CREATED', module: 'infrastructure', targetId: String(doc._id), branch });
    return doc.toJSON();
  }

  async update(id: string, dto: Partial<FloorDto>, user: any) {
    const doc = await this.model.findById(id);
    if (!doc) throw new NotFoundException('Floor পাওয়া যায়নি');
    this.scope.assert(user, doc.branch);
    if (dto.name !== undefined) doc.name = dto.name.trim();
    if (dto.order !== undefined) doc.order = dto.order;
    await doc.save();
    return doc.toJSON();
  }

  async remove(id: string, user: any) {
    const doc = await this.model.findById(id);
    if (!doc) throw new NotFoundException('Floor পাওয়া যায়নি');
    this.scope.assert(user, doc.branch);
    const rooms = await this.rooms.countDocuments({ floor: doc._id });
    if (rooms > 0) throw new ConflictException(`এই floor-এ ${rooms}টি room আছে`);
    await doc.deleteOne();
    return { deleted: true };
  }
}

@Controller('floors')
export class FloorsController {
  constructor(private readonly service: FloorsService) {}

  @Get() @Permissions('infrastructure.read')
  list(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.list(query, user);
  }

  @Post() @Permissions('infrastructure.create')
  create(@Body() dto: FloorDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Patch(':id') @Permissions('infrastructure.update')
  update(@Param('id') id: string, @Body() dto: Partial<FloorDto>, @CurrentUser() user: any) {
    return this.service.update(id, dto, user);
  }

  @Delete(':id') @Permissions('infrastructure.delete')
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.remove(id, user);
  }
}

@Module({
  imports: [MongooseModule.forFeature([
    { name: Floor.name, schema: FloorSchema },
    { name: Building.name, schema: BuildingSchema },
    { name: Room.name, schema: RoomSchema },
  ])],
  controllers: [FloorsController],
  providers: [FloorsService],
  exports: [FloorsService, MongooseModule],
})
export class FloorsModule {}
