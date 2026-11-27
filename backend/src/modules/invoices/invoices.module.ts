import { Module, Controller, Get, Post, Patch, Body, Param, Query, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { MongooseModule, InjectModel, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Model, Types } from 'mongoose';
import { IsArray, IsDateString, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, Min, MinLength, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { baseSchemaOptions, moneyPath, toPaisa, fromPaisa } from '../../common/utils/money';
import { getPagination, paged, searchFilter, getSort } from '../../common/pagination';
import { Permissions, CurrentUser } from '../../common/decorators';
import { BranchScopeService } from '../../common/branch-scope.service';
import { AuditService } from '../../common/audit.service';
import { CounterService } from '../../common/counter.service';
import { Student, StudentSchema } from '../students/students.module';
import { FeeStructure, FeeStructureSchema } from '../fees/fees.module';
import { Branch, BranchSchema } from '../branches/branches.module';
import { SettingsService, SettingsModule } from '../settings/settings.module';

class InvoiceItemDto {
  @IsString() @IsNotEmpty() description: string;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(1) quantity?: number;
  @Type(() => Number) @IsNumber() @Min(0) unitAmount: number;
}

export type InvoiceDocument = HydratedDocument<Invoice>;

@Schema({ ...baseSchemaOptions, collection: 'invoices' })
export class Invoice {
  @Prop({ required: true, unique: true, index: true })
  invoiceNo: string;

  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true, index: true })
  branch: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Student', required: true, index: true })
  student: Types.ObjectId;

  @Prop({ index: true })
  period?: string; // YYYY-MM (null for ad-hoc manual invoices)

  @Prop({ required: true, enum: ['monthly', 'manual'], default: 'manual', index: true })
  kind: string;

  @Prop({ type: [Object], default: [] })
  items: { description: string; category?: string; quantity: number; unitAmount: number; amount: number }[];

  @Prop(moneyPath({ default: 0 })) subtotal: number;
  @Prop(moneyPath({ default: 0 })) discount: number;
  @Prop(moneyPath({ default: 0 })) lateFee: number;
  @Prop(moneyPath({ default: 0 })) total: number;
  @Prop(moneyPath({ default: 0 })) paidAmount: number;
  @Prop(moneyPath({ default: 0 })) dueAmount: number;

  @Prop({ required: true, index: true })
  dueDate: Date;

  @Prop({ default: () => new Date() })
  issuedAt: Date;

  @Prop({ required: true, enum: ['unpaid', 'partial', 'paid', 'void'], default: 'unpaid', index: true })
  status: string;

  @Prop({ default: '' })
  notes: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  createdBy?: Types.ObjectId;
}
export const InvoiceSchema = SchemaFactory.createForClass(Invoice);
// Idempotent monthly invoices: one monthly invoice per student per period.
InvoiceSchema.index({ student: 1, period: 1 }, { unique: true, partialFilterExpression: { kind: 'monthly' } });

export interface ComputedTotals { subtotal: number; discount: number; lateFee: number; total: number; dueAmount: number }
export function computeTotalsPaisa(items: { quantity: number; unitAmount: number }[], discountPaisa: number, lateFeePaisa: number): ComputedTotals {
  const subtotal = items.reduce((acc, i) => acc + toPaisa(i.unitAmount) * Math.max(1, i.quantity || 1), 0);
  const total = Math.max(0, subtotal - discountPaisa + lateFeePaisa);
  return {
    subtotal: fromPaisa(subtotal),
    discount: fromPaisa(discountPaisa),
    lateFee: fromPaisa(lateFeePaisa),
    total: fromPaisa(total),
    dueAmount: fromPaisa(total),
  };
}
export function invoiceStatus(totalPaisa: number, paidPaisa: number): string {
  if (paidPaisa <= 0) return 'unpaid';
  if (paidPaisa >= totalPaisa) return 'paid';
  return 'partial';
}

class ManualInvoiceDto {
  @IsString() @IsNotEmpty() student: string;
  @IsArray() @ValidateNested({ each: true }) @Type(() => InvoiceItemDto) items: InvoiceItemDto[];
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) discount?: number;
  @IsOptional() @IsDateString() dueDate?: string;
  @IsOptional() @IsString() period?: string;
  @IsOptional() @IsString() notes?: string;
}
class GenerateMonthlyDto {
  @IsString() @IsNotEmpty() period: string; // YYYY-MM
  @IsOptional() @IsString() branch?: string;
}
class ApplyLateFeesDto {
  @IsOptional() @IsDateString() asOf?: string;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) flat?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) percent?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) graceDays?: number;
}

export class InvoicesService {
  constructor(
    @InjectModel(Invoice.name) private readonly model: Model<Invoice>,
    @InjectModel(Student.name) private readonly students: Model<Student>,
    @InjectModel(FeeStructure.name) private readonly feeStructures: Model<FeeStructure>,
    @InjectModel(Branch.name) private readonly branches: Model<Branch>,
    private readonly scope: BranchScopeService,
    private readonly audit: AuditService,
    private readonly counters: CounterService,
    private readonly settings: SettingsService,
  ) {}

  private async branchContexts(user: any, requestedBranch?: string) {
    if (requestedBranch) {
      this.scope.assert(user, requestedBranch);
      const b = await this.branches.findById(requestedBranch).lean();
      return b ? [b] : [];
    }
    if (user?.isSuper) return this.branches.find({ status: 'active' }).lean();
    const ids = (user?.branches || []).map((b: string) => new Types.ObjectId(b));
    return this.branches.find({ _id: { $in: ids }, status: 'active' }).lean();
  }

  async list(query: Record<string, unknown>, user: any) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = {
      ...this.scope.filter(user, query.branch as string | undefined),
    };
    const q = (query.search as string || '').trim();
    if (q) filter.invoiceNo = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    if (query.student) filter.student = new Types.ObjectId(String(query.student));
    if (query.status) filter.status = query.status;
    if (query.period) filter.period = query.period;
    if (query.kind) filter.kind = query.kind;
    if (query.from || query.to) {
      filter.issuedAt = {} as Record<string, Date>;
      if (query.from) (filter.issuedAt as any).$gte = new Date(String(query.from));
      if (query.to) (filter.issuedAt as any).$lte = new Date(String(query.to));
    }
    const sort = getSort(query as any, ['createdAt', 'issuedAt', 'dueDate', 'total', 'invoiceNo'], { issuedAt: -1 });
    const [items, total, sums] = await Promise.all([
      this.model.find(filter).sort(sort).skip(skip).limit(limit)
        .populate('student', 'name studentId phone').lean(),
      this.model.countDocuments(filter),
      this.model.aggregate([
        { $match: filter },
        { $group: { _id: null, totalBilled: { $sum: { $toDouble: '$total' } }, totalDue: { $sum: { $toDouble: '$dueAmount' } }, totalPaid: { $sum: { $toDouble: '$paidAmount' } } } },
      ]),
    ]);
    const summary = sums[0] ? { totalBilled: sums[0].totalBilled, totalDue: sums[0].totalDue, totalPaid: sums[0].totalPaid } : { totalBilled: 0, totalDue: 0, totalPaid: 0 };
    return { ...paged(items, total, page, limit), summary };
  }

  async get(id: string, user: any) {
    const doc = await this.model.findById(id).populate('student', 'name studentId phone currentRoom').populate({ path: 'student', populate: [{ path: 'branch', select: 'name code' }, { path: 'currentRoom', select: 'roomNumber' }] }).lean();
    if (!doc) throw new NotFoundException('Invoice পাওয়া যায়নি');
    this.scope.assert(user, (doc as any).branch);
    return doc;
  }

  private async nextInvoiceNo(branchCode: string, period?: string) {
    const { invoicePrefix } = await this.settings.invoiceDefaults();
    const seq = await this.counters.next('invoice');
    const stamp = period ? period.replace('-', '') : new Date().toISOString().slice(0, 10).replace(/-/g, '');
    return `${invoicePrefix}-${branchCode}-${stamp}-${String(seq).padStart(4, '0')}`;
  }

  async createManual(dto: ManualInvoiceDto, user: any) {
    const student = await this.students.findById(dto.student).lean();
    if (!student) throw new NotFoundException('Student পাওয়া যায়নি');
    this.scope.assert(user, student.branch);
    if (!dto.items?.length) throw new BadRequestException('অন্তত একটি invoice item লাগবে');
    const { invoiceDueDays } = await this.settings.invoiceDefaults();
    const items = dto.items.map((i) => ({
      description: i.description,
      category: i.category,
      quantity: i.quantity ?? 1,
      unitAmount: i.unitAmount,
      amount: fromPaisa(toPaisa(i.unitAmount) * (i.quantity ?? 1)),
    }));
    const totals = computeTotalsPaisa(items, toPaisa(dto.discount ?? 0), 0);
    const dueDate = dto.dueDate ? new Date(dto.dueDate) : new Date(Date.now() + invoiceDueDays * 86400000);
    const branchDoc = await this.branches.findById(student.branch).select('code').lean();
    const invoiceNo = await this.nextInvoiceNo(branchDoc?.code || 'HO', dto.period);
    const doc = await this.model.create({
      invoiceNo,
      branch: student.branch,
      student: student._id,
      period: dto.period,
      kind: 'manual',
      items,
      ...totals,
      dueDate,
      issuedAt: new Date(),
      status: 'unpaid',
      notes: dto.notes || '',
      createdBy: new Types.ObjectId(user.id),
    });
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'INVOICE_CREATED', module: 'invoices', targetId: String(doc._id), branch: String(student.branch), after: { invoiceNo, total: totals.total } });
    return doc.toJSON();
  }

  /** Idempotent monthly invoice generation — one per student per period. */
  async generateMonthly(dto: GenerateMonthlyDto, user: any) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(dto.period)) throw new BadRequestException('period অবশ্যই YYYY-MM ফরম্যাটে দিন');
    const [year, month] = dto.period.split('-').map(Number);
    const branchDocs = await this.branchContexts(user, dto.branch);
    const result = { period: dto.period, created: 0, skipped: 0, errors: [] as Array<{ student?: string; reason: string }> };

    for (const branch of branchDocs as any[]) {
      const structures = await this.feeStructures.find({
        recurring: true, frequency: 'monthly', status: 'active',
        $or: [{ branch: branch._id }, { branch: { $exists: false } }],
      }).lean();
      if (structures.length === 0) {
        result.errors.push({ reason: `${branch.code}: কোনো recurring monthly fee structure নেই` });
        continue;
      }
      const maxDueDay = Math.max(...structures.map((s) => s.dueDay || 10));
      const dueDate = new Date(year, month - 1, Math.min(maxDueDay, 28), 23, 59, 59);
      const students = await this.students.find({ branch: branch._id, status: 'active' }).select('_id name studentId').lean();

      for (const student of students) {
        try {
          const exists = await this.model.exists({ student: student._id, period: dto.period, kind: 'monthly' });
          if (exists) { result.skipped++; continue; }
          const items = structures.map((s: any) => ({
            description: s.name,
            category: s.category,
            quantity: 1,
            unitAmount: Number(s.amount?.toString?.() ?? s.amount),
            amount: Number(s.amount?.toString?.() ?? s.amount),
          }));
          const totals = computeTotalsPaisa(items, 0, 0);
          const invoiceNo = await this.nextInvoiceNo(branch.code || 'HO', dto.period);
          await this.model.create({
            invoiceNo,
            branch: branch._id,
            student: student._id,
            period: dto.period,
            kind: 'monthly',
            items,
            ...totals,
            dueDate,
            issuedAt: new Date(),
            status: 'unpaid',
            createdBy: new Types.ObjectId(user.id),
          });
          result.created++;
        } catch (err: any) {
          if (err?.code === 11000) { result.skipped++; continue; }
          result.errors.push({ student: student.studentId, reason: err?.message || 'অজানা ত্রুটি' });
        }
      }
    }
    await this.audit.log({ actorId: user?.id, actorLabel: user?.email, action: 'INVOICES_GENERATED_MONTHLY', module: 'invoices', after: { period: dto.period, created: result.created, skipped: result.skipped } });
    return result;
  }

  /** One-time late fee sweep for overdue invoices (idempotent per invoice). */
  async applyLateFees(dto: ApplyLateFeesDto, user: any) {
    const defaults = await this.settings.invoiceDefaults();
    const graceDays = dto.graceDays ?? defaults.graceDays;
    const flat = dto.flat ?? defaults.lateFeeFlat;
    const percent = dto.percent ?? defaults.lateFeePercent;
    const asOf = dto.asOf ? new Date(dto.asOf) : new Date();
    const cutoff = new Date(asOf.getTime() - graceDays * 86400000);
    const overdue = await this.model.find({
      kind: 'monthly', status: { $in: ['unpaid', 'partial'] }, dueDate: { $lt: cutoff }, lateFee: 0, ...this.scope.filter(user, undefined),
    });
    let updated = 0;
    for (const inv of overdue) {
      const totalPaisa = toPaisa(inv.total as any);
      const flatPaisa = toPaisa(flat);
      const percentPaisa = Math.round((totalPaisa * percent) / 100);
      const lateFee = fromPaisa(Math.max(0, flatPaisa + percentPaisa));
      if (lateFee <= 0) continue;
      const paid = toPaisa(inv.paidAmount as any);
      inv.lateFee = lateFee as any;
      inv.total = fromPaisa(totalPaisa + toPaisa(lateFee)) as any;
      inv.dueAmount = fromPaisa(totalPaisa + toPaisa(lateFee) - paid) as any;
      await inv.save();
      updated++;
    }
    if (updated > 0) await this.audit.log({ actorId: user?.id, actorLabel: user?.email, action: 'LATE_FEES_APPLIED', module: 'invoices', after: { updated, asOf: asOf.toISOString() } });
    return { updated, graceDays, flat, percent };
  }

  async void(id: string, user: any) {
    const doc = await this.model.findById(id);
    if (!doc) throw new NotFoundException('Invoice পাওয়া যায়নি');
    this.scope.assert(user, doc.branch);
    if (toPaisa(doc.paidAmount as any) > 0) throw new ConflictException('Payment সম্পন্ন invoice void করা যাবে না — প্রথমে refund করুন');
    doc.status = 'void';
    await doc.save();
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'INVOICE_VOIDED', module: 'invoices', targetId: id, branch: String(doc.branch) });
    return doc.toJSON();
  }
}

@Controller('invoices')
export class InvoicesController {
  constructor(private readonly service: InvoicesService) {}

  @Get() @Permissions('invoices.read')
  list(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.list(query, user);
  }

  @Get(':id') @Permissions('invoices.read')
  get(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.get(id, user);
  }

  @Post() @Permissions('invoices.create')
  create(@Body() dto: ManualInvoiceDto, @CurrentUser() user: any) {
    return this.service.createManual(dto, user);
  }

  @Post('generate-monthly') @Permissions('invoices.manage')
  generateMonthly(@Body() dto: GenerateMonthlyDto, @CurrentUser() user: any) {
    return this.service.generateMonthly(dto, user);
  }

  @Post('apply-late-fees') @Permissions('invoices.manage')
  applyLateFees(@Body() dto: ApplyLateFeesDto, @CurrentUser() user: any) {
    return this.service.applyLateFees(dto, user);
  }

  @Post(':id/void') @Permissions('invoices.manage')
  void(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.void(id, user);
  }
}

@Module({
  imports: [
    SettingsModule,
    MongooseModule.forFeature([
      { name: Invoice.name, schema: InvoiceSchema },
      { name: Student.name, schema: StudentSchema },
      { name: FeeStructure.name, schema: FeeStructureSchema },
      { name: Branch.name, schema: BranchSchema },
    ]),
  ],
  controllers: [InvoicesController],
  providers: [InvoicesService],
  exports: [InvoicesService, MongooseModule],
})
export class InvoicesModule {}
