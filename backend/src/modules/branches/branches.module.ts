import {
  Module, Controller, Get, Post, Patch, Body, Param, Query, NotFoundException, BadRequestException,
} from '@nestjs/common';
import { MongooseModule, InjectModel, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Model, Types } from 'mongoose';
import { IsEmail, IsEnum, IsNumber, IsOptional, IsString, Min, MinLength, IsDateString } from 'class-validator';
import { Type } from 'class-transformer';
import { baseSchemaOptions } from '../../common/utils/money';
import { getPagination, paged, searchFilter, getSort } from '../../common/pagination';
import { Permissions, CurrentUser, Public } from '../../common/decorators';
import { BranchScopeService } from '../../common/branch-scope.service';
import { AuditService } from '../../common/audit.service';
import { UsersService } from '../users/users.module';

export type BranchDocument = HydratedDocument<Branch>;

@Schema({ ...baseSchemaOptions, collection: 'branches' })
export class Branch {
  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, unique: true, uppercase: true, trim: true, index: true })
  code: string;

  @Prop({ required: true, enum: ['boys', 'girls', 'mixed'], index: true })
  type: string;

  @Prop({ required: true })
  address: string;

  @Prop({ required: true, trim: true })
  city: string;

  @Prop({ required: true, trim: true })
  district: string;

  @Prop({ required: true, trim: true })
  phone: string;

  @Prop({ trim: true, lowercase: true })
  email?: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  manager?: Types.ObjectId;

  @Prop()
  openingDate?: Date;

  @Prop({ default: 'active', enum: ['active', 'inactive'], index: true })
  status: string;

  @Prop({ type: Number, default: 0, min: 0 })
  capacity: number;

  @Prop({ default: '' })
  notes: string;
}
export const BranchSchema = SchemaFactory.createForClass(Branch);

class CreateBranchDto {
  @IsString() @MinLength(2) name: string;
  @IsString() @MinLength(2) code: string;
  @IsEnum(['boys', 'girls', 'mixed']) type: string;
  @IsString() address: string;
  @IsString() city: string;
  @IsString() district: string;
  @IsString() phone: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() manager?: string;
  @IsOptional() @IsDateString() openingDate?: string;
  @IsOptional() @IsNumber() @Min(0) @Type(() => Number) capacity?: number;
  @IsOptional() @IsString() notes?: string;
}
class UpdateBranchDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() city?: string;
  @IsOptional() @IsString() district?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() manager?: string;
  @IsOptional() @IsDateString() openingDate?: string;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) capacity?: number;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsEnum(['boys', 'girls', 'mixed']) type?: string;
}

export class BranchesService {
  constructor(
    @InjectModel(Branch.name) private readonly model: Model<Branch>,
    private readonly scope: BranchScopeService,
    private readonly audit: AuditService,
    private readonly users: UsersService,
  ) {}

  async list(query: Record<string, unknown>, user: any) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = {
      ...searchFilter(query.search as string, ['name', 'code', 'city', 'district', 'phone']),
      ...this.scope.filter(user, query.branch as string | undefined),
    };
    if (query.status) filter.status = query.status;
    if (query.type) filter.type = query.type;
    const sort = getSort(query as any, ['createdAt', 'name', 'code']);
    const [items, total] = await Promise.all([
      this.model.find(filter).sort(sort).skip(skip).limit(limit).populate('manager', 'name email phone').lean(),
      this.model.countDocuments(filter),
    ]);
    return paged(items, total, page, limit);
  }

  /** Active branches visible to the user — used by the branch switcher & dropdowns. */
  active(user: any) {
    const filter: Record<string, unknown> = { status: 'active', ...this.scope.filter(user, undefined) };
    return this.model.find(filter).sort({ name: 1 }).select('name code type status capacity').lean();
  }

  async get(id: string, user: any) {
    this.scope.assert(user, id);
    const branch = await this.model.findById(id).populate('manager', 'name email phone').lean();
    if (!branch) throw new NotFoundException('Branch পাওয়া যায়নি');
    return branch;
  }

  async create(dto: CreateBranchDto, actor: any) {
    const code = dto.code.toUpperCase().trim();
    const exists = await this.model.exists({ code });
    if (exists) throw new BadRequestException(`Branch code ${code} আগে থেকেই ব্যবহার হচ্ছে`);
    const created = await this.model.create({
      ...dto,
      code,
      openingDate: dto.openingDate ? new Date(dto.openingDate) : undefined,
      manager: dto.manager ? new Types.ObjectId(dto.manager) : undefined,
    });
    if (dto.manager) await this.users.assignBranchToUser(dto.manager, String(created._id));
    await this.audit.log({ actorId: actor?.id, actorLabel: actor?.email, action: 'BRANCH_CREATED', module: 'branches', targetId: String(created._id), branch: String(created._id), after: { name: created.name, code } });
    return created.toJSON();
  }

  async update(id: string, dto: UpdateBranchDto, actor: any) {
    this.scope.assert(actor, id);
    const before = await this.model.findById(id).lean();
    if (!before) throw new NotFoundException('Branch পাওয়া যায়নি');
    const update: Record<string, unknown> = { ...dto };
    if (dto.manager !== undefined) update.manager = dto.manager ? new Types.ObjectId(dto.manager) : null;
    if (dto.openingDate !== undefined) update.openingDate = dto.openingDate ? new Date(dto.openingDate) : null;
    const updated = await this.model.findByIdAndUpdate(id, update, { new: true, runValidators: true }).lean();
    if (dto.manager) await this.users.assignBranchToUser(dto.manager, id);
    await this.audit.log({ actorId: actor?.id, actorLabel: actor?.email, action: 'BRANCH_UPDATED', module: 'branches', targetId: id, branch: id, before: { name: before.name, status: before.status }, after: update });
    return updated;
  }

  async setStatus(id: string, status: 'active' | 'inactive', actor: any) {
    this.scope.assert(actor, id);
    const updated = await this.model.findByIdAndUpdate(id, { status }, { new: true }).lean();
    if (!updated) throw new NotFoundException('Branch পাওয়া যায়নি');
    await this.audit.log({ actorId: actor?.id, actorLabel: actor?.email, action: status === 'active' ? 'BRANCH_ACTIVATED' : 'BRANCH_DEACTIVATED', module: 'branches', targetId: id, branch: id });
    return updated;
  }

  listPublic() {
    return this.model.find({ status: 'active' }).sort({ name: 1 }).select('name code type city district').lean();
  }

  async remove(id: string, actor: any) {
    this.scope.assert(actor, id);
    // Financial/historical records must be preserved → soft delete via status.
    return this.setStatus(id, 'inactive', actor);
  }
}

@Controller('branches')
export class BranchesController {
  constructor(private readonly service: BranchesService) {}

  @Get() @Permissions('branches.read')
  list(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.list(query, user);
  }

  @Get('active') @Permissions('branches.read')
  active(@CurrentUser() user: any) {
    return this.service.active(user);
  }

  @Public()
  @Get('public')
  publicList() {
    // Minimal, safe projection for public application/apply forms.
    return this.service.listPublic();
  }

  @Get(':id') @Permissions('branches.read')
  get(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.get(id, user);
  }

  @Post() @Permissions('branches.create')
  create(@Body() dto: CreateBranchDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Patch(':id') @Permissions('branches.update')
  update(@Param('id') id: string, @Body() dto: UpdateBranchDto, @CurrentUser() user: any) {
    return this.service.update(id, dto, user);
  }

  @Patch(':id/status') @Permissions('branches.update')
  setStatus(@Param('id') id: string, @Body('status') status: 'active' | 'inactive', @CurrentUser() user: any) {
    if (!['active', 'inactive'].includes(status)) throw new BadRequestException('status অবশ্যই active অথবা inactive');
    return this.service.setStatus(id, status, user);
  }

  @Patch(':id/assign-manager') @Permissions('branches.manage')
  assignManager(@Param('id') id: string, @Body('managerId') managerId: string, @CurrentUser() user: any) {
    if (!managerId) throw new BadRequestException('managerId প্রয়োজন');
    return this.service.update(id, { manager: managerId }, user);
  }

  @Patch(':id/deactivate') @Permissions('branches.manage')
  deactivate(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.setStatus(id, 'inactive', user);
  }

  @Patch(':id/activate') @Permissions('branches.manage')
  activate(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.setStatus(id, 'active', user);
  }
}

@Module({
  imports: [MongooseModule.forFeature([{ name: Branch.name, schema: BranchSchema }])],
  controllers: [BranchesController],
  providers: [BranchesService],
  exports: [BranchesService, MongooseModule],
})
export class BranchesModule {}

