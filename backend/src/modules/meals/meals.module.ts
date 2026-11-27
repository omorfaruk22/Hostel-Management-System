import { Module, Controller, Get, Post, Patch, Delete, Body, Param, Query, NotFoundException, BadRequestException } from '@nestjs/common';
import { MongooseModule, InjectModel, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Model, Types } from 'mongoose';
import { IsArray, IsBoolean, IsDateString, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, Matches, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { baseSchemaOptions, moneyPath, toPaisa, fromPaisa } from '../../common/utils/money';
import { getPagination, paged, searchFilter, getSort } from '../../common/pagination';
import { Permissions, CurrentUser } from '../../common/decorators';
import { BranchScopeService } from '../../common/branch-scope.service';
import { AuditService } from '../../common/audit.service';
import { Student, StudentSchema } from '../students/students.module';

/* ---------- Schemas ---------- */
export type MealPlanDocument = HydratedDocument<MealPlan>;
@Schema({ ...baseSchemaOptions, collection: 'mealPlans' })
export class MealPlan {
  @Prop({ type: Types.ObjectId, ref: 'Branch', index: true })
  branch?: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name: string; // e.g. "৩ বেলা মিল", "দুপুরের মিল"

  @Prop({ type: [String], enum: ['breakfast', 'lunch', 'dinner'], default: ['lunch'] })
  meals: string[];

  @Prop(moneyPath({ default: 0 }))
  price: number; // per day

  @Prop({ default: 'active', enum: ['active', 'inactive'] })
  status: string;
}
export const MealPlanSchema = SchemaFactory.createForClass(MealPlan);

export type DailyMenuDocument = HydratedDocument<DailyMenu>;
@Schema({ ...baseSchemaOptions, collection: 'dailyMenus' })
export class DailyMenu {
  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true, index: true })
  branch: Types.ObjectId;

  @Prop({ required: true, match: /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, index: true })
  date: string;

  @Prop({ default: '' }) breakfast: string;
  @Prop({ default: '' }) lunch: string;
  @Prop({ default: '' }) dinner: string;
}
export const DailyMenuSchema = SchemaFactory.createForClass(DailyMenu);
DailyMenuSchema.index({ branch: 1, date: 1 }, { unique: true });

export type MealRecordDocument = HydratedDocument<MealRecord>;
@Schema({ ...baseSchemaOptions, collection: 'mealRecords' })
export class MealRecord {
  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true, index: true })
  branch: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Student', required: true, index: true })
  student: Types.ObjectId;

  @Prop({ required: true, match: /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, index: true })
  date: string;

  @Prop({ required: true, enum: ['breakfast', 'lunch', 'dinner'] })
  mealType: string;

  @Prop({ default: true })
  taken: boolean;
}
export const MealRecordSchema = SchemaFactory.createForClass(MealRecord);
MealRecordSchema.index({ student: 1, date: 1, mealType: 1 }, { unique: true });
MealRecordSchema.index({ branch: 1, date: 1 });

export type MealPreferenceDocument = HydratedDocument<MealPreference>;
@Schema({ ...baseSchemaOptions, collection: 'mealPreferences' })
export class MealPreference {
  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true, index: true })
  branch: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Student', required: true, unique: true, index: true })
  student: Types.ObjectId;

  @Prop({ required: true, enum: ['regular', 'vegetarian', 'no-onion', 'no-garlic', 'spicy', 'mild', 'other'], default: 'regular' })
  preference: string;

  @Prop({ default: '' })
  note: string;
}
export const MealPreferenceSchema = SchemaFactory.createForClass(MealPreference);

/* ---------- DTOs ---------- */
class MealPlanDto {
  @IsOptional() @IsString() branch?: string;
  @IsString() @IsNotEmpty() name: string;
  @IsArray() @IsString({ each: true }) meals: string[];
  @Type(() => Number) @IsNumber() @Min(0) price: number;
  @IsOptional() @IsEnum(['active', 'inactive']) status?: string;
}
class MenuDto {
  @IsOptional() @IsString() branch?: string;
  @IsString() @Matches(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/) date: string;
  @IsOptional() @IsString() breakfast?: string;
  @IsOptional() @IsString() lunch?: string;
  @IsOptional() @IsString() dinner?: string;
}
class MealRecordDto {
  @IsOptional() @IsString() branch?: string;
  @IsString() date: string;
  @IsArray() records: { student: string; mealType: 'breakfast' | 'lunch' | 'dinner'; taken?: boolean }[];
}
class PreferenceDto {
  @IsOptional() @IsString() branch?: string;
  @IsString() student: string;
  @IsEnum(['regular', 'vegetarian', 'no-onion', 'no-garlic', 'spicy', 'mild', 'other']) preference: string;
  @IsOptional() @IsString() note?: string;
}

export class MealsService {
  constructor(
    @InjectModel(MealPlan.name) private readonly plans: Model<MealPlan>,
    @InjectModel(DailyMenu.name) private readonly menus: Model<DailyMenu>,
    @InjectModel(MealRecord.name) private readonly records: Model<MealRecord>,
    @InjectModel(MealPreference.name) private readonly preferences: Model<MealPreference>,
    @InjectModel(Student.name) private readonly students: Model<Student>,
    private readonly scope: BranchScopeService,
    private readonly audit: AuditService,
  ) {}

  /* Plans */
  listPlans(query: Record<string, unknown>, user: any) {
    const filter: Record<string, unknown> = { ...this.scope.filter(user, query.branch as string | undefined) };
    if (query.status) filter.status = query.status;
    if (query.search) Object.assign(filter, searchFilter(String(query.search), ['name']));
    return this.plans.find(filter).sort({ createdAt: -1 }).lean();
  }
  createPlan(dto: MealPlanDto, user: any) {
    const branch = dto.branch ? this.scope.resolveWriteBranch(user, dto.branch) : undefined;
    if (dto.branch) (dto as any).branch = new Types.ObjectId(branch);
    return this.plans.create(dto as any).then((d) => d.toJSON());
  }
  async updatePlan(id: string, dto: Partial<MealPlanDto>, user: any) {
    const doc = await this.plans.findById(id);
    if (!doc) throw new NotFoundException('Meal plan পাওয়া যায়নি');
    if (doc.branch) this.scope.assert(user, doc.branch);
    Object.assign(doc, dto);
    await doc.save();
    return doc.toJSON();
  }
  async removePlan(id: string, user: any) {
    const doc = await this.plans.findById(id);
    if (!doc) throw new NotFoundException('Meal plan পাওয়া যায়নি');
    if (doc.branch) this.scope.assert(user, doc.branch);
    await doc.deleteOne();
    return { deleted: true };
  }

  /* Menus */
  listMenus(query: Record<string, unknown>, user: any) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = { ...this.scope.filter(user, query.branch as string | undefined) };
    if (query.month) filter.date = { $regex: `^${String(query.month)}-` } as any;
    if (query.date) filter.date = String(query.date);
    return this.menus.find(filter).sort({ date: -1 }).skip(skip).limit(limit).lean()
      .then(async (items) => paged(items, await this.menus.countDocuments(filter), page, limit));
  }
  async upsertMenu(dto: MenuDto, user: any) {
    const branch = this.scope.resolveWriteBranch(user, dto.branch);
    const doc = await this.menus.findOneAndUpdate(
      { branch: new Types.ObjectId(branch), date: dto.date },
      { $set: { breakfast: dto.breakfast ?? '', lunch: dto.lunch ?? '', dinner: dto.dinner ?? '' } },
      { new: true, upsert: true },
    ).lean();
    return doc;
  }

  /* Records */
  async recordMeals(dto: MealRecordDto, user: any) {
    const branch = this.scope.resolveWriteBranch(user, dto.branch);
    if (!dto.records?.length) throw new BadRequestException('কমপক্ষে একটি রেকর্ড দিন');
    const ops = dto.records.map((r) => ({
      updateOne: {
        filter: { student: new Types.ObjectId(r.student), date: dto.date, mealType: r.mealType },
        update: { $set: { branch: new Types.ObjectId(branch), taken: r.taken ?? true } },
        upsert: true,
      },
    }));
    const res = await this.records.bulkWrite(ops as any[], { ordered: false });
    return { date: dto.date, upserted: res.upsertedCount, modified: res.modifiedCount };
  }
  async listRecords(query: Record<string, unknown>, user: any) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = { ...this.scope.filter(user, query.branch as string | undefined) };
    if (query.date) filter.date = String(query.date);
    if (query.month) filter.date = { $regex: `^${String(query.month)}-` } as any;
    if (query.student) filter.student = new Types.ObjectId(String(query.student));
    if (query.mealType) filter.mealType = query.mealType;
    const [items, total] = await Promise.all([
      this.records.find(filter).sort({ date: -1 }).skip(skip).limit(limit).populate('student', 'name studentId').lean(),
      this.records.countDocuments(filter),
    ]);
    return paged(items, total, page, limit);
  }

  /* Preferences */
  async listPreferences(query: Record<string, unknown>, user: any) {
    const filter: Record<string, unknown> = { ...this.scope.filter(user, query.branch as string | undefined) };
    const items = await this.preferences.find(filter).populate('student', 'name studentId').lean();
    return items;
  }
  async upsertPreference(dto: PreferenceDto, user: any) {
    const branch = this.scope.resolveWriteBranch(user, dto.branch);
    const doc = await this.preferences.findOneAndUpdate(
      { student: new Types.ObjectId(dto.student) },
      { $set: { branch: new Types.ObjectId(branch), preference: dto.preference, note: dto.note || '' } },
      { new: true, upsert: true },
    ).lean();
    return doc;
  }

  /* Monthly meal report: per-student taken counts + estimated charge from plan price × days? Charged per planned plan is ambiguous; report shows counts + simple estimate (price×taken days using first active plan). */
  async monthlyReport(query: Record<string, unknown>, user: any) {
    const month = String(query.month || new Date().toISOString().slice(0, 7));
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new BadRequestException('month অবশ্যই YYYY-MM');
    const filter: Record<string, unknown> = { ...this.scope.filter(user, query.branch as string | undefined), date: { $regex: `^${month}-` } };
    const rows = await this.records.aggregate([
      { $match: filter },
      { $group: { _id: '$student', breakfast: { $sum: { $cond: [{ $and: [{ $eq: ['$mealType', 'breakfast'] }, '$taken'] }, 1, 0] } }, lunch: { $sum: { $cond: [{ $and: [{ $eq: ['$mealType', 'lunch'] }, '$taken'] }, 1, 0] } }, dinner: { $sum: { $cond: [{ $and: [{ $eq: ['$mealType', 'dinner'] }, '$taken'] }, 1, 0] } }, total: { $sum: { $cond: ['$taken', 1, 0] } } } },
      { $sort: { total: -1 } },
    ]);
    const ids = rows.map((r: any) => r._id);
    const students = await this.students.find({ _id: { $in: ids } }).select('name studentId').lean();
    const nameMap = new Map(students.map((s: any) => [String(s._id), s]));
    return rows.map((r: any) => ({ student: r._id, name: (nameMap.get(String(r._id)) as any)?.name, studentId: (nameMap.get(String(r._id)) as any)?.studentId, breakfast: r.breakfast, lunch: r.lunch, dinner: r.dinner, total: r.total }));
  }
}

@Controller('meals')
export class MealsController {
  constructor(private readonly service: MealsService) {}

  @Get('plans') @Permissions('meals.read')
  plans(@Query() query: Record<string, unknown>, @CurrentUser() user: any) { return this.service.listPlans(query, user); }

  @Post('plans') @Permissions('meals.manage')
  createPlan(@Body() dto: MealPlanDto, @CurrentUser() user: any) { return this.service.createPlan(dto, user); }

  @Patch('plans/:id') @Permissions('meals.manage')
  updatePlan(@Param('id') id: string, @Body() dto: Partial<MealPlanDto>, @CurrentUser() user: any) { return this.service.updatePlan(id, dto, user); }

  @Delete('plans/:id') @Permissions('meals.manage')
  removePlan(@Param('id') id: string, @CurrentUser() user: any) { return this.service.removePlan(id, user); }

  @Get('menus') @Permissions('meals.read')
  menus(@Query() query: Record<string, unknown>, @CurrentUser() user: any) { return this.service.listMenus(query, user); }

  @Post('menus') @Permissions('meals.manage')
  upsertMenu(@Body() dto: MenuDto, @CurrentUser() user: any) { return this.service.upsertMenu(dto, user); }

  @Post('records') @Permissions('meals.manage')
  record(@Body() dto: MealRecordDto, @CurrentUser() user: any) { return this.service.recordMeals(dto, user); }

  @Get('records') @Permissions('meals.read')
  records(@Query() query: Record<string, unknown>, @CurrentUser() user: any) { return this.service.listRecords(query, user); }

  @Get('preferences') @Permissions('meals.read')
  preferences(@Query() query: Record<string, unknown>, @CurrentUser() user: any) { return this.service.listPreferences(query, user); }

  @Post('preferences') @Permissions('meals.manage')
  upsertPreference(@Body() dto: PreferenceDto, @CurrentUser() user: any) { return this.service.upsertPreference(dto, user); }

  @Get('report') @Permissions('meals.read')
  report(@Query() query: Record<string, unknown>, @CurrentUser() user: any) { return this.service.monthlyReport(query, user); }
}

@Module({
  imports: [MongooseModule.forFeature([
    { name: MealPlan.name, schema: MealPlanSchema },
    { name: DailyMenu.name, schema: DailyMenuSchema },
    { name: MealRecord.name, schema: MealRecordSchema },
    { name: MealPreference.name, schema: MealPreferenceSchema },
    { name: Student.name, schema: StudentSchema },
  ])],
  controllers: [MealsController],
  providers: [MealsService],
  exports: [MealsService, MongooseModule],
})
export class MealsModule {}
