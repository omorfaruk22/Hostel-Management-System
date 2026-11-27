import { Module, Controller, Get, Post, Body, Param, Query, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { MongooseModule, InjectModel, InjectConnection, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Connection, HydratedDocument, Model, Types } from 'mongoose';
import { IsDateString, IsEnum, IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';
import { baseSchemaOptions, moneyPath, toPaisa, fromPaisa } from '../../common/utils/money';
import { getPagination, paged, getSort } from '../../common/pagination';
import { Permissions, CurrentUser } from '../../common/decorators';
import { BranchScopeService } from '../../common/branch-scope.service';
import { AuditService } from '../../common/audit.service';
import { Staff, StaffSchema } from '../staff/staff.module';
import { Transaction, TransactionSchema } from '../accounting/accounting.module';

export type PayrollDocument = HydratedDocument<Payroll>;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

@Schema({ ...baseSchemaOptions, collection: 'payrolls' })
export class Payroll {
  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true, index: true })
  branch: Types.ObjectId;

  @Prop({ required: true, match: MONTH_RE, index: true })
  month: string; // YYYY-MM

  @Prop({ type: Types.ObjectId, ref: 'Staff', required: true, index: true })
  staff: Types.ObjectId;

  @Prop(moneyPath({ default: 0 }))
  basic: number;

  @Prop({ type: [Object], default: [] })
  allowances: { name: string; amount: number }[];

  @Prop({ type: [Object], default: [] })
  deductions: { name: string; amount: number }[];

  @Prop(moneyPath({ default: 0 }))
  gross: number;

  @Prop(moneyPath({ default: 0 }))
  totalDeductions: number;

  @Prop(moneyPath({ default: 0 }))
  net: number;

  @Prop({ required: true, enum: ['draft', 'paid'], default: 'draft', index: true })
  status: string;

  @Prop()
  paidAt?: Date;

  @Prop({ default: '' })
  notes: string;
}
export const PayrollSchema = SchemaFactory.createForClass(Payroll);
PayrollSchema.index({ staff: 1, month: 1 }, { unique: true });

class GenerateDto {
  @IsString() @IsNotEmpty() @Matches(MONTH_RE, { message: 'month অবশ্যই YYYY-MM ফরম্যাটে দিন' }) month: string;
  @IsOptional() @IsString() branch?: string;
}
class PayDto {
  @IsOptional() @IsDateString() paidAt?: string;
  @IsOptional() @IsString() notes?: string;
}

export class PayrollService {
  constructor(
    @InjectModel(Payroll.name) private readonly model: Model<Payroll>,
    @InjectModel(Staff.name) private readonly staffModel: Model<Staff>,
    @InjectModel(Transaction.name) private readonly transactions: Model<Transaction>,
    @InjectConnection() private readonly connection: Connection,
    private readonly scope: BranchScopeService,
    private readonly audit: AuditService,
  ) {}

  async generate(dto: GenerateDto, user: any) {
    const filter: Record<string, unknown> = { status: 'active', ...this.scope.filter(user, dto.branch) };
    const staffList = await this.staffModel.find(filter).lean();
    let created = 0, skipped = 0;
    const errors: Array<{ employeeId?: string; reason: string }> = [];
    for (const staff of staffList as any[]) {
      const exists = await this.model.exists({ staff: staff._id, month: dto.month });
      if (exists) { skipped++; continue; }
      const ss = staff.salaryStructure || { basic: 0, allowances: [], deductions: [] };
      const allowances = (ss.allowances || []).map((a: any) => ({ name: a.name, amount: Number(a.amount) || 0 }));
      const deductions = (ss.deductions || []).map((d: any) => ({ name: d.name, amount: Number(d.amount) || 0 }));
      const grossPaisa = toPaisa(ss.basic || 0) + allowances.reduce((acc: number, a: any) => acc + toPaisa(a.amount), 0);
      const deductionPaisa = deductions.reduce((acc: number, d: any) => acc + toPaisa(d.amount), 0);
      const netPaisa = Math.max(0, grossPaisa - deductionPaisa);
      try {
        await this.model.create({
          branch: staff.branch,
          month: dto.month,
          staff: staff._id,
          basic: ss.basic || 0,
          allowances,
          deductions,
          gross: fromPaisa(grossPaisa),
          totalDeductions: fromPaisa(deductionPaisa),
          net: fromPaisa(netPaisa),
          status: 'draft',
        });
        created++;
      } catch (err: any) {
        if (err?.code === 11000) skipped++;
        else errors.push({ employeeId: staff.employeeId, reason: err?.message || 'ত্রুটি' });
      }
    }
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'PAYROLL_GENERATED', module: 'payroll', after: { month: dto.month, created, skipped } });
    return { month: dto.month, created, skipped, errors };
  }

  async list(query: Record<string, unknown>, user: any) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = { ...this.scope.filter(user, query.branch as string | undefined) };
    if (query.month) filter.month = String(query.month);
    if (query.status) filter.status = query.status;
    if (query.staff) filter.staff = new Types.ObjectId(String(query.staff));
    const sort = getSort(query as any, ['month', 'createdAt', 'net'], { month: -1 });
    const [items, total, sums] = await Promise.all([
      this.model.find(filter).sort(sort).skip(skip).limit(limit).populate('staff', 'name employeeId designation').populate('branch', 'name code').lean(),
      this.model.countDocuments(filter),
      this.model.aggregate([{ $match: filter }, { $group: { _id: null, gross: { $sum: { $toDouble: '$gross' } }, net: { $sum: { $toDouble: '$net' } }, deductions: { $sum: { $toDouble: '$totalDeductions' } } } }]),
    ]);
    return { ...paged(items, total, page, limit), summary: sums[0] ?? { gross: 0, net: 0, deductions: 0 } };
  }

  async markPaid(id: string, dto: PayDto, user: any) {
    const payroll = await this.model.findById(id).populate('staff', 'name employeeId branch');
    if (!payroll) throw new NotFoundException('Payroll পাওয়া যায়নি');
    this.scope.assert(user, payroll.branch);
    if (payroll.status === 'paid') throw new ConflictException('এই payroll ইতিমধ্যে paid হয়েছে');

    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        payroll.status = 'paid';
        payroll.paidAt = dto.paidAt ? new Date(dto.paidAt) : new Date();
        if (dto.notes) payroll.notes = dto.notes;
        await payroll.save({ session });
        try {
          await this.transactions.create([{
            branch: payroll.branch,
            type: 'expense',
            amount: payroll.net,
            category: 'payroll',
            description: `Salary ${payroll.month} — ${(payroll.staff as any)?.name ?? ''} (${(payroll.staff as any)?.employeeId ?? ''})`,
            sourceRef: `payroll:${payroll._id}`,
            date: payroll.paidAt,
            createdBy: new Types.ObjectId(user.id),
          }], { session });
        } catch (err: any) {
          if (err?.code !== 11000) throw err;
        }
      });
    } finally {
      await session.endSession();
    }
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'PAYROLL_PAID', module: 'payroll', targetId: id, branch: String(payroll.branch), after: { month: payroll.month, net: Number(payroll.net) } });
    return payroll.toJSON();
  }
}

@Controller('payroll')
export class PayrollController {
  constructor(private readonly service: PayrollService) {}

  @Get() @Permissions('payroll.read')
  list(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.list(query, user);
  }

  @Post('generate') @Permissions('payroll.manage')
  generate(@Body() dto: GenerateDto, @CurrentUser() user: any) {
    return this.service.generate(dto, user);
  }

  @Post(':id/pay') @Permissions('payroll.manage')
  markPaid(@Param('id') id: string, @Body() dto: PayDto, @CurrentUser() user: any) {
    return this.service.markPaid(id, dto, user);
  }
}

@Module({
  imports: [MongooseModule.forFeature([
    { name: Payroll.name, schema: PayrollSchema },
    { name: Staff.name, schema: StaffSchema },
    { name: Transaction.name, schema: TransactionSchema },
  ])],
  controllers: [PayrollController],
  providers: [PayrollService],
  exports: [PayrollService, MongooseModule],
})
export class PayrollModule {}
