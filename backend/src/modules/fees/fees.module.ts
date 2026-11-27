import { Module, Controller, Get, Post, Patch, Delete, Body, Param, Query, NotFoundException } from '@nestjs/common';
import { MongooseModule, InjectModel, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Model, Types } from 'mongoose';
import { IsArray, IsBoolean, IsEnum, IsInt, IsNotEmpty, IsNumber, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';
import { Type } from 'class-transformer';
import { baseSchemaOptions, moneyPath } from '../../common/utils/money';
import { getPagination, paged, searchFilter, getSort } from '../../common/pagination';
import { Permissions, CurrentUser } from '../../common/decorators';
import { BranchScopeService } from '../../common/branch-scope.service';
import { AuditService } from '../../common/audit.service';

export type FeeStructureDocument = HydratedDocument<FeeStructure>;

export const FEE_CATEGORIES = ['admission', 'monthly_rent', 'meal', 'utility', 'security_deposit', 'late_fee', 'other'] as const;

@Schema({ ...baseSchemaOptions, collection: 'feeStructures' })
export class FeeStructure {
  @Prop({ type: Types.ObjectId, ref: 'Branch', index: true })
  branch?: Types.ObjectId; // null = applies to all branches

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, enum: FEE_CATEGORIES, index: true })
  category: string;

  @Prop(moneyPath({ required: true }))
  amount: number;

  @Prop({ required: true, enum: ['one_time', 'monthly'], default: 'monthly', index: true })
  frequency: string;

  @Prop({ type: Number, min: 1, max: 28, default: 10 })
  dueDay: number; // day of month invoices fall due (monthly)

  @Prop(moneyPath({ default: 0 }))
  lateFeeFlat: number;

  @Prop({ type: Number, min: 0, max: 100, default: 0 })
  lateFeePercent: number;

  @Prop({ type: Number, min: 0, default: 5 })
  graceDays: number;

  @Prop({ type: Boolean, default: true })
  recurring: boolean; // included in monthly invoice generation

  @Prop({ default: 'active', enum: ['active', 'inactive'], index: true })
  status: string;

  @Prop({ default: '' })
  description: string;
}
export const FeeStructureSchema = SchemaFactory.createForClass(FeeStructure);

class FeeDto {
  @IsOptional() @IsString() branch?: string; // omit = global
  @IsString() @MinLength(2) name: string;
  @IsEnum(FEE_CATEGORIES) category: string;
  @Type(() => Number) @IsNumber() @Min(0) amount: number;
  @IsEnum(['one_time', 'monthly']) frequency: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(28) dueDay?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) lateFeeFlat?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) @Max(100) lateFeePercent?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) graceDays?: number;
  @IsOptional() @IsBoolean() recurring?: boolean;
  @IsOptional() @IsString() description?: string;
}

export class FeesService {
  constructor(
    @InjectModel(FeeStructure.name) private readonly model: Model<FeeStructure>,
    private readonly scope: BranchScopeService,
    private readonly audit: AuditService,
  ) {}

  async list(query: Record<string, unknown>, user: any) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = {
      ...searchFilter(query.search as string, ['name', 'category']),
    };
    if (query.branch === 'global') filter.branch = { $exists: false };
    else if (query.branch) {
      this.scope.assert(user, String(query.branch));
      filter.$or = [{ branch: new Types.ObjectId(String(query.branch)) }, { branch: { $exists: false } }];
    } else if (!user?.isSuper) {
      filter.$or = [{ branch: { $in: (user.branches || []).map((b: string) => new Types.ObjectId(b)) } }, { branch: { $exists: false } }];
    }
    if (query.category) filter.category = query.category;
    if (query.frequency) filter.frequency = query.frequency;
    if (query.status) filter.status = query.status;
    const sort = getSort(query as any, ['createdAt', 'name', 'amount']);
    const [items, total] = await Promise.all([
      this.model.find(filter).sort(sort).skip(skip).limit(limit).populate('branch', 'name code').lean(),
      this.model.countDocuments(filter),
    ]);
    return paged(items, total, page, limit);
  }

  /** Active recurring structures effective for a branch (branch-specific + global). */
  recurringForBranch(branchId: string) {
    return this.model.find({
      recurring: true,
      frequency: 'monthly',
      status: 'active',
      $or: [{ branch: new Types.ObjectId(branchId) }, { branch: { $exists: false } }],
    }).lean();
  }

  async create(dto: FeeDto, user: any) {
    let branch: Types.ObjectId | undefined;
    if (dto.branch) {
      this.scope.assert(user, dto.branch);
      branch = new Types.ObjectId(dto.branch);
    } else if (!user?.isSuper) {
      // Scoped users cannot create global fee structures.
      throw new NotFoundException('শুধুমাত্র Owner/Admin global fee structure তৈরি করতে পারেন');
    }
    const doc = await this.model.create({ ...dto, branch });
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'FEE_STRUCTURE_CREATED', module: 'fees', targetId: String(doc._id), branch: dto.branch, after: { name: doc.name, category: doc.category, amount: dto.amount } });
    return doc.toJSON();
  }

  async update(id: string, dto: Partial<FeeDto>, user: any) {
    const doc = await this.model.findById(id);
    if (!doc) throw new NotFoundException('Fee structure পাওয়া যায়নি');
    if (doc.branch) this.scope.assert(user, doc.branch);
    else if (!user?.isSuper) throw new NotFoundException('Global fee structure সম্পাদনা করা যাবে না');
    if (dto.branch !== undefined) {
      if (dto.branch) { this.scope.assert(user, dto.branch); }
    }
    const update: Record<string, unknown> = { ...dto };
    if (dto.branch !== undefined) update.branch = dto.branch ? new Types.ObjectId(dto.branch) : undefined;
    Object.assign(doc, update);
    await doc.save();
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'FEE_STRUCTURE_UPDATED', module: 'fees', targetId: id });
    return doc.toJSON();
  }

  async remove(id: string, user: any) {
    const doc = await this.model.findById(id);
    if (!doc) throw new NotFoundException('Fee structure পাওয়া যায়নি');
    if (doc.branch) this.scope.assert(user, doc.branch);
    else if (!user?.isSuper) throw new NotFoundException('Global fee structure মুছা যাবে না');
    await doc.deleteOne();
    return { deleted: true };
  }
}

@Controller('fee-structures')
export class FeesController {
  constructor(private readonly service: FeesService) {}

  @Get() @Permissions('fees.read')
  list(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.list(query, user);
  }

  @Post() @Permissions('fees.manage')
  create(@Body() dto: FeeDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Patch(':id') @Permissions('fees.manage')
  update(@Param('id') id: string, @Body() dto: Partial<FeeDto>, @CurrentUser() user: any) {
    return this.service.update(id, dto, user);
  }

  @Delete(':id') @Permissions('fees.manage')
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.remove(id, user);
  }
}

@Module({
  imports: [MongooseModule.forFeature([{ name: FeeStructure.name, schema: FeeStructureSchema }])],
  controllers: [FeesController],
  providers: [FeesService],
  exports: [FeesService, MongooseModule],
})
export class FeesModule {}
