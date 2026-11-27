import { Module, Controller, Get, Post, Patch, Delete, Body, Param, Query, NotFoundException, ConflictException } from '@nestjs/common';
import { MongooseModule, InjectModel, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Model, Types } from 'mongoose';
import { IsArray, IsDateString, IsEmail, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, Min, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { baseSchemaOptions } from '../../common/utils/money';
import { getPagination, paged, searchFilter, getSort } from '../../common/pagination';
import { Permissions, CurrentUser } from '../../common/decorators';
import { BranchScopeService } from '../../common/branch-scope.service';
import { AuditService } from '../../common/audit.service';
import { CounterService } from '../../common/counter.service';

class SalaryComponentDto {
  @IsString() name: string;
  @IsNumber() @Min(0) @Type(() => Number) amount: number;
}
class SalaryDto {
  @IsNumber() @Min(0) @Type(() => Number) basic: number;
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => SalaryComponentDto) allowances?: SalaryComponentDto[];
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => SalaryComponentDto) deductions?: SalaryComponentDto[];
}

export type StaffDocument = HydratedDocument<Staff>;
@Schema({ ...baseSchemaOptions, collection: 'staff' })
export class Staff {
  @Prop({ required: true, unique: true, index: true })
  employeeId: string; // EMP-00001

  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true, index: true })
  branch: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop()
  photo?: string;

  @Prop({ required: true, trim: true })
  designation: string;

  @Prop({ default: 'operations', trim: true, index: true })
  department: string;

  @Prop({ required: true, trim: true, index: true })
  phone: string;

  @Prop({ lowercase: true, trim: true })
  email?: string;

  @Prop({ default: '' })
  address: string;

  @Prop({ type: Object })
  emergencyContact?: { name: string; phone: string };

  @Prop({ default: () => new Date() })
  joiningDate: Date;

  @Prop({ type: Object, default: () => ({ basic: 0, allowances: [], deductions: [] }) })
  salaryStructure: { basic: number; allowances: { name: string; amount: number }[]; deductions: { name: string; amount: number }[] };

  @Prop({ default: 'active', enum: ['active', 'inactive', 'resigned'], index: true })
  status: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  user?: Types.ObjectId;

  @Prop({ default: '' })
  notes: string;
}
export const StaffSchema = SchemaFactory.createForClass(Staff);
StaffSchema.index({ branch: 1, status: 1 });

class StaffDto {
  @IsOptional() @IsString() branch?: string;
  @IsString() @IsNotEmpty() name: string;
  @IsString() @IsNotEmpty() designation: string;
  @IsOptional() @IsString() department?: string;
  @IsString() phone: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() photo?: string;
  @IsOptional() @Type(() => Object) emergencyContact?: { name: string; phone: string };
  @IsOptional() @IsDateString() joiningDate?: string;
  @IsOptional() @ValidateNested() @Type(() => SalaryDto) salaryStructure?: SalaryDto;
  @IsOptional() @IsString() notes?: string;
}

export class StaffService {
  constructor(
    @InjectModel(Staff.name) private readonly model: Model<Staff>,
    private readonly scope: BranchScopeService,
    private readonly audit: AuditService,
    private readonly counters: CounterService,
  ) {}

  async list(query: Record<string, unknown>, user: any) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = {
      ...searchFilter(query.search as string, ['name', 'phone', 'email', 'employeeId', 'designation']),
      ...this.scope.filter(user, query.branch as string | undefined),
    };
    if (query.status) filter.status = query.status;
    if (query.department) filter.department = query.department;
    const sort = getSort(query as any, ['createdAt', 'name', 'employeeId', 'joiningDate']);
    const [items, total] = await Promise.all([
      this.model.find(filter).sort(sort).skip(skip).limit(limit).populate('branch', 'name code').lean(),
      this.model.countDocuments(filter),
    ]);
    return paged(items, total, page, limit);
  }

  async get(id: string, user: any) {
    const doc = await this.model.findById(id).populate('branch', 'name code').lean();
    if (!doc) throw new NotFoundException('Staff পাওয়া যায়নি');
    this.scope.assert(user, (doc as any).branch?._id ?? doc.branch);
    return doc;
  }

  async create(dto: StaffDto, user: any) {
    const branch = this.scope.resolveWriteBranch(user, dto.branch);
    const seq = await this.counters.next('staff');
    const employeeId = `EMP-${String(seq).padStart(5, '0')}`;
    const salary = dto.salaryStructure ? {
      basic: dto.salaryStructure.basic,
      allowances: (dto.salaryStructure.allowances || []).map((a) => ({ name: a.name, amount: a.amount })),
      deductions: (dto.salaryStructure.deductions || []).map((d) => ({ name: d.name, amount: d.amount })),
    } : { basic: 0, allowances: [], deductions: [] };
    const doc = await this.model.create({
      ...dto,
      branch: new Types.ObjectId(branch),
      employeeId,
      salaryStructure: salary,
      joiningDate: dto.joiningDate ? new Date(dto.joiningDate) : new Date(),
    });
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'STAFF_CREATED', module: 'staff', targetId: String(doc._id), branch, after: { employeeId, name: doc.name } });
    return doc.toJSON();
  }

  async update(id: string, dto: Partial<StaffDto>, user: any) {
    const doc = await this.model.findById(id);
    if (!doc) throw new NotFoundException('Staff পাওয়া যায়নি');
    this.scope.assert(user, doc.branch);
    const { joiningDate, salaryStructure, branch, ...rest } = dto as any;
    Object.assign(doc, rest);
    if (joiningDate !== undefined) doc.joiningDate = new Date(joiningDate);
    if (salaryStructure !== undefined) {
      doc.salaryStructure = {
        basic: salaryStructure.basic ?? 0,
        allowances: salaryStructure.allowances || [],
        deductions: salaryStructure.deductions || [],
      };
    }
    await doc.save();
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'STAFF_UPDATED', module: 'staff', targetId: id, branch: String(doc.branch) });
    return doc.toJSON();
  }

  async setStatus(id: string, status: 'active' | 'inactive' | 'resigned', user: any) {
    const doc = await this.model.findByIdAndUpdate(id, { status }, { new: true }).lean();
    if (!doc) throw new NotFoundException('Staff পাওয়া যায়নি');
    this.scope.assert(user, doc.branch);
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'STAFF_STATUS_CHANGED', module: 'staff', targetId: id, branch: String(doc.branch), after: { status } });
    return doc;
  }

  remove(id: string, user: any) {
    // Soft delete via status to preserve payroll history.
    return this.setStatus(id, 'inactive', user);
  }
}

@Controller('staff')
export class StaffController {
  constructor(private readonly service: StaffService) {}

  @Get() @Permissions('staff.read')
  list(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.list(query, user);
  }

  @Get(':id') @Permissions('staff.read')
  get(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.get(id, user);
  }

  @Post() @Permissions('staff.create')
  create(@Body() dto: StaffDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Patch(':id') @Permissions('staff.update')
  update(@Param('id') id: string, @Body() dto: Partial<StaffDto>, @CurrentUser() user: any) {
    return this.service.update(id, dto, user);
  }

  @Patch(':id/status') @Permissions('staff.update')
  setStatus(@Param('id') id: string, @Body('status') status: 'active' | 'inactive' | 'resigned', @CurrentUser() user: any) {
    return this.service.setStatus(id, status, user);
  }

  @Delete(':id') @Permissions('staff.delete')
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.remove(id, user);
  }
}

@Module({
  imports: [MongooseModule.forFeature([{ name: Staff.name, schema: StaffSchema }])],
  controllers: [StaffController],
  providers: [StaffService],
  exports: [StaffService, MongooseModule],
})
export class StaffModule {}
