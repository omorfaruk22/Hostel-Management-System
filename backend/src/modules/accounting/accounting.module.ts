import { Module, Controller, Get, Post, Patch, Body, Param, Query, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { MongooseModule, InjectModel, InjectConnection, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Connection, HydratedDocument, Model, Types } from 'mongoose';
import { IsDateString, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, Min, MinLength } from 'class-validator';
import { Type } from 'class-transformer';
import { baseSchemaOptions, moneyPath, moneyToDecimal, toPaisa, fromPaisa } from '../../common/utils/money';
import { getPagination, paged, searchFilter, getSort } from '../../common/pagination';
import { Permissions, CurrentUser } from '../../common/decorators';
import { BranchScopeService } from '../../common/branch-scope.service';
import { AuditService } from '../../common/audit.service';
import { CounterService } from '../../common/counter.service';

export type AccountDocument = HydratedDocument<Account>;
@Schema({ ...baseSchemaOptions, collection: 'accounts' })
export class Account {
  @Prop({ type: Types.ObjectId, ref: 'Branch', index: true })
  branch?: Types.ObjectId; // null = head office / shared

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, enum: ['cash', 'bank', 'mobile_banking', 'other'], index: true })
  type: string;

  @Prop({ default: '' })
  number: string;

  @Prop(moneyPath({ default: 0 }))
  openingBalance: number;

  @Prop({ default: 'active', enum: ['active', 'inactive'], index: true })
  status: string;

  @Prop({ default: '' })
  notes: string;
}
export const AccountSchema = SchemaFactory.createForClass(Account);
export { AccountSchema as AccountSchemaExport };

export type TransactionDocument = HydratedDocument<Transaction>;
@Schema({ ...baseSchemaOptions, collection: 'transactions' })
export class Transaction {
  @Prop({ type: Types.ObjectId, ref: 'Branch', index: true })
  branch?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Account', index: true })
  account?: Types.ObjectId;

  @Prop({ required: true, enum: ['income', 'expense', 'transfer'], index: true })
  type: string;

  @Prop(moneyPath({ required: true }))
  amount: number;

  @Prop({ required: true, index: true })
  category: string; // payment / refund / expense:<title> / payroll / manual / transfer...

  @Prop({ default: '' })
  description: string;

  // Guarantees idempotency: a payment/refund/expense/payroll event posts at most once.
  @Prop({ unique: true, sparse: true, index: true })
  sourceRef?: string;

  @Prop({ default: () => new Date(), index: true })
  date: Date;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  createdBy?: Types.ObjectId;
}
export const TransactionSchema = SchemaFactory.createForClass(Transaction);
export { TransactionSchema as TransactionSchemaExport };
TransactionSchema.index({ branch: 1, date: -1 });
TransactionSchema.index({ account: 1, date: 1 });

export type ExpenseDocument = HydratedDocument<Expense>;
@Schema({ ...baseSchemaOptions, collection: 'expenses' })
export class Expense {
  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true, index: true })
  branch: Types.ObjectId;

  @Prop({ required: true, trim: true })
  title: string;

  @Prop({ required: true, index: true })
  category: string;

  @Prop(moneyPath({ required: true }))
  amount: number;

  @Prop({ type: Types.ObjectId, ref: 'Account' })
  account?: Types.ObjectId;

  @Prop({ default: () => new Date(), index: true })
  date: Date;

  @Prop({ default: '' })
  vendor: string;

  @Prop({ default: '' })
  paymentMethod: string;

  @Prop({ default: '' })
  notes: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  createdBy?: Types.ObjectId;
}
export const ExpenseSchema = SchemaFactory.createForClass(Expense);

class AccountDto {
  @IsOptional() @IsString() branch?: string;
  @IsString() @MinLength(2) name: string;
  @IsEnum(['cash', 'bank', 'mobile_banking', 'other']) type: string;
  @IsOptional() @IsString() number?: string;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) openingBalance?: number;
  @IsOptional() @IsString() notes?: string;
}
class ExpenseDto {
  @IsOptional() @IsString() branch?: string;
  @IsString() @IsNotEmpty() title: string;
  @IsString() @IsNotEmpty() category: string;
  @Type(() => Number) @IsNumber() @Min(0.01) amount: number;
  @IsOptional() @IsString() account?: string;
  @IsOptional() @IsDateString() date?: string;
  @IsOptional() @IsString() vendor?: string;
  @IsOptional() @IsString() paymentMethod?: string;
  @IsOptional() @IsString() notes?: string;
}
class ManualIncomeDto {
  @IsOptional() @IsString() branch?: string;
  @IsString() account: string;
  @Type(() => Number) @IsNumber() @Min(0.01) amount: number;
  @IsString() @IsNotEmpty() category: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsDateString() date?: string;
}
class TransferDto {
  @IsString() fromAccount: string;
  @IsString() toAccount: string;
  @Type(() => Number) @IsNumber() @Min(0.01) amount: number;
  @IsOptional() @IsDateString() date?: string;
  @IsOptional() @IsString() notes?: string;
}

export class AccountingService {
  constructor(
    @InjectModel(Account.name) private readonly accounts: Model<Account>,
    @InjectModel(Transaction.name) private readonly transactions: Model<Transaction>,
    @InjectModel(Expense.name) private readonly expenses: Model<Expense>,
    @InjectConnection() private readonly connection: Connection,
    private readonly scope: BranchScopeService,
    private readonly audit: AuditService,
  ) {}

  /* ----- Accounts ----- */
  async listAccounts(query: Record<string, unknown>, user: any) {
    const filter: Record<string, unknown> = {};
    if (query.branch === 'global') filter.branch = { $exists: false };
    else if (query.branch) filter.branch = new Types.ObjectId(String(query.branch));
    else if (!user?.isSuper) filter.$or = [{ branch: { $in: (user.branches || []).map((b: string) => new Types.ObjectId(b)) } }, { branch: { $exists: false } }];
    const items = await this.accounts.find(filter).sort({ type: 1, name: 1 }).populate('branch', 'name code').lean();
    // Running balances
    const ids = items.map((a: any) => a._id);
    const sums = await this.transactions.aggregate([
      { $match: { account: { $in: ids } } },
      { $group: { _id: '$account', income: { $sum: { $cond: [{ $eq: ['$type', 'income'] }, { $toDouble: '$amount' }, 0] } }, expense: { $sum: { $cond: [{ $eq: ['$type', 'expense'] }, { $toDouble: '$amount' }, 0] } } } },
    ]);
    const map = new Map(sums.map((s: any) => [String(s._id), s]));
    return items.map((a: any) => {
      const s = map.get(String(a._id));
      const opening = Number(a.openingBalance ?? 0);
      const balance = opening + (s?.income ?? 0) - (s?.expense ?? 0);
      return { ...a, openingBalance: opening, income: s?.income ?? 0, expense: s?.expense ?? 0, balance };
    });
  }

  async createAccount(dto: AccountDto, user: any) {
    let branch: Types.ObjectId | undefined;
    if (dto.branch) { this.scope.assert(user, dto.branch); branch = new Types.ObjectId(dto.branch); }
    const doc = await this.accounts.create({ ...dto, branch });
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'ACCOUNT_CREATED', module: 'accounting', targetId: String(doc._id), branch: dto.branch });
    return doc.toJSON();
  }

  async updateAccount(id: string, dto: Partial<AccountDto>, user: any) {
    const doc = await this.accounts.findById(id);
    if (!doc) throw new NotFoundException('Account পাওয়া যায়নি');
    if (doc.branch) this.scope.assert(user, doc.branch);
    Object.assign(doc, { ...dto, openingBalance: dto.openingBalance !== undefined ? moneyToDecimal(dto.openingBalance) : doc.openingBalance } as any);
    await doc.save();
    return doc.toJSON();
  }

  async removeAccount(id: string, user: any) {
    const doc = await this.accounts.findById(id);
    if (!doc) throw new NotFoundException('Account পাওয়া যায়নি');
    if (doc.branch) this.scope.assert(user, doc.branch);
    const used = await this.transactions.countDocuments({ account: doc._id });
    if (used > 0) throw new ConflictException('এই account-এ লেনদেন আছে — মুছা যাবে না');
    await doc.deleteOne();
    return { deleted: true };
  }

  /* ----- Transactions ----- */
  async listTransactions(query: Record<string, unknown>, user: any) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = { ...this.scope.filter(user, query.branch as string | undefined) };
    if (query.account) filter.account = new Types.ObjectId(String(query.account));
    if (query.type) filter.type = query.type;
    if (query.category) filter.category = query.category;
    const q = (query.search as string || '').trim();
    if (q) filter.$or = [{ description: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }, { category: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }];
    if (query.from || query.to) {
      filter.date = {} as Record<string, Date>;
      if (query.from) (filter.date as any).$gte = new Date(String(query.from));
      if (query.to) (filter.date as any).$lte = new Date(String(query.to) + 'T23:59:59.999Z');
    }
    const sort = getSort(query as any, ['date', 'amount', 'createdAt'], { date: -1 });
    const [items, total, sums] = await Promise.all([
      this.transactions.find(filter).sort(sort).skip(skip).limit(limit).populate('account', 'name type').populate('branch', 'name code').lean(),
      this.transactions.countDocuments(filter),
      this.transactions.aggregate([
        { $match: filter },
        { $group: { _id: null, income: { $sum: { $cond: [{ $eq: ['$type', 'income'] }, { $toDouble: '$amount' }, 0] } }, expense: { $sum: { $cond: [{ $eq: ['$type', 'expense'] }, { $toDouble: '$amount' }, 0] } } } },
      ]),
    ]);
    const summary = sums[0] ? { income: sums[0].income, expense: sums[0].expense, net: sums[0].income - sums[0].expense } : { income: 0, expense: 0, net: 0 };
    return { ...paged(items, total, page, limit), summary };
  }

  cashbook(query: Record<string, unknown>, user: any) {
    return this.listTransactions({ ...query, limit: Math.min(500, Number(query.limit) || 200) }, user);
  }

  async manualIncome(dto: ManualIncomeDto, user: any) {
    const branch = dto.branch ? this.scope.resolveWriteBranch(user, dto.branch) : undefined;
    const doc = await this.transactions.create({
      branch: branch ? new Types.ObjectId(branch) : undefined,
      account: new Types.ObjectId(dto.account),
      type: 'income',
      amount: dto.amount,
      category: dto.category,
      description: dto.description || '',
      date: dto.date ? new Date(dto.date) : new Date(),
      createdBy: new Types.ObjectId(user.id),
    });
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'INCOME_RECORDED', module: 'accounting', targetId: String(doc._id), branch, after: { amount: dto.amount, category: dto.category } });
    return doc.toJSON();
  }

  async transfer(dto: TransferDto, user: any) {
    if (dto.fromAccount === dto.toAccount) throw new BadRequestException('একই account-এ transfer করা যাবে না');
    const from = await this.accounts.findById(dto.fromAccount);
    const to = await this.accounts.findById(dto.toAccount);
    if (!from || !to) throw new NotFoundException('Account পাওয়া যায়নি');
    if (from.branch) this.scope.assert(user, from.branch);
    const session = await this.connection.startSession();
    const groupId = new Types.ObjectId();
    try {
      await session.withTransaction(async () => {
        await this.transactions.create([{
          branch: from.branch, account: from._id, type: 'expense', amount: dto.amount,
          category: 'transfer', description: `Transfer → ${to.name}${dto.notes ? ' — ' + dto.notes : ''}`,
          sourceRef: `transfer:${groupId}:out`, date: dto.date ? new Date(dto.date) : new Date(), createdBy: new Types.ObjectId(user.id),
        }, {
          branch: to.branch, account: to._id, type: 'income', amount: dto.amount,
          category: 'transfer', description: `Transfer ← ${from.name}${dto.notes ? ' — ' + dto.notes : ''}`,
          sourceRef: `transfer:${groupId}:in`, date: dto.date ? new Date(dto.date) : new Date(), createdBy: new Types.ObjectId(user.id),
        }], { session });
      });
    } finally {
      await session.endSession();
    }
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'ACCOUNT_TRANSFER', module: 'accounting', after: { from: dto.fromAccount, to: dto.toAccount, amount: dto.amount } });
    return { transferred: true, amount: dto.amount };
  }

  /* ----- Expenses ----- */
  async listExpenses(query: Record<string, unknown>, user: any) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = { ...this.scope.filter(user, query.branch as string | undefined) };
    if (query.category) filter.category = query.category;
    const q = (query.search as string || '').trim();
    if (q) filter.$or = [{ title: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }, { vendor: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }];
    if (query.from || query.to) {
      filter.date = {} as Record<string, Date>;
      if (query.from) (filter.date as any).$gte = new Date(String(query.from));
      if (query.to) (filter.date as any).$lte = new Date(String(query.to) + 'T23:59:59.999Z');
    }
    const sort = getSort(query as any, ['date', 'amount', 'createdAt'], { date: -1 });
    const [items, total] = await Promise.all([
      this.expenses.find(filter).sort(sort).skip(skip).limit(limit).populate('account', 'name type').populate('branch', 'name code').lean(),
      this.expenses.countDocuments(filter),
    ]);
    return paged(items, total, page, limit);
  }

  async createExpense(dto: ExpenseDto, user: any) {
    const branch = this.scope.resolveWriteBranch(user, dto.branch);
    let account: Types.ObjectId | undefined;
    if (dto.account) {
      const acc = await this.accounts.findById(dto.account);
      if (!acc) throw new NotFoundException('Account পাওয়া যায়নি');
      account = acc._id as Types.ObjectId;
    }
    const session = await this.connection.startSession();
    let expenseId = '';
    try {
      await session.withTransaction(async () => {
        const [expense] = await this.expenses.create([{
          branch: new Types.ObjectId(branch),
          title: dto.title,
          category: dto.category,
          amount: dto.amount,
          account,
          date: dto.date ? new Date(dto.date) : new Date(),
          vendor: dto.vendor || '',
          paymentMethod: dto.paymentMethod || '',
          notes: dto.notes || '',
          createdBy: new Types.ObjectId(user.id),
        }], { session });
        expenseId = String(expense._id);
        await this.transactions.create([{
          branch: new Types.ObjectId(branch),
          account,
          type: 'expense',
          amount: dto.amount,
          category: `expense:${dto.category}`,
          description: dto.title,
          sourceRef: `expense:${expenseId}`,
          date: expense.date,
          createdBy: new Types.ObjectId(user.id),
        }], { session });
      });
    } finally {
      await session.endSession();
    }
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'EXPENSE_RECORDED', module: 'accounting', targetId: expenseId, branch, after: { title: dto.title, amount: dto.amount } });
    return { id: expenseId, recorded: true };
  }

  /* ----- Summaries ----- */
  async summary(query: Record<string, unknown>, user: any) {
    const filter: Record<string, unknown> = { ...this.scope.filter(user, query.branch as string | undefined) };
    if (query.month) {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(query.month))) throw new BadRequestException('month অবশ্যই YYYY-MM');
      const [y, m] = String(query.month).split('-').map(Number);
      filter.date = { $gte: new Date(y, m - 1, 1), $lt: new Date(y, m, 1) };
    } else if (query.from || query.to) {
      filter.date = {} as Record<string, Date>;
      if (query.from) (filter.date as any).$gte = new Date(String(query.from));
      if (query.to) (filter.date as any).$lte = new Date(String(query.to) + 'T23:59:59.999Z');
    }
    const [totals, byCategory] = await Promise.all([
      this.transactions.aggregate([{ $match: filter }, { $group: { _id: '$type', sum: { $sum: { $toDouble: '$amount' } } } }]),
      this.transactions.aggregate([{ $match: { ...filter, type: 'expense' } }, { $group: { _id: '$category', sum: { $sum: { $toDouble: '$amount' } } } }, { $sort: { sum: -1 } }, { $limit: 10 }]),
    ]);
    const t = Object.fromEntries(totals.map((x: any) => [x._id, x.sum]));
    return { income: t.income || 0, expense: t.expense || 0, net: (t.income || 0) - (t.expense || 0), topExpenseCategories: byCategory.map((c: any) => ({ category: c._id, amount: c.sum })) };
  }

  profitLoss(query: Record<string, unknown>, user: any) {
    return this.summary(query, user);
  }
}

@Controller('accounting')
export class AccountingController {
  constructor(private readonly service: AccountingService) {}

  @Get('accounts') @Permissions('accounting.read')
  listAccounts(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.listAccounts(query, user);
  }

  @Post('accounts') @Permissions('accounting.manage')
  createAccount(@Body() dto: AccountDto, @CurrentUser() user: any) {
    return this.service.createAccount(dto, user);
  }

  @Patch('accounts/:id') @Permissions('accounting.manage')
  updateAccount(@Param('id') id: string, @Body() dto: Partial<AccountDto>, @CurrentUser() user: any) {
    return this.service.updateAccount(id, dto, user);
  }

  @Patch('accounts/:id/remove') @Permissions('accounting.manage')
  removeAccount(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.removeAccount(id, user);
  }

  @Get('transactions') @Permissions('accounting.read')
  listTransactions(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.listTransactions(query, user);
  }

  @Get('cashbook') @Permissions('accounting.read')
  cashbook(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.cashbook(query, user);
  }

  @Post('income') @Permissions('accounting.manage')
  manualIncome(@Body() dto: ManualIncomeDto, @CurrentUser() user: any) {
    return this.service.manualIncome(dto, user);
  }

  @Post('transfer') @Permissions('accounting.manage')
  transfer(@Body() dto: TransferDto, @CurrentUser() user: any) {
    return this.service.transfer(dto, user);
  }

  @Get('expenses') @Permissions('accounting.read')
  listExpenses(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.listExpenses(query, user);
  }

  @Post('expenses') @Permissions('accounting.manage')
  createExpense(@Body() dto: ExpenseDto, @CurrentUser() user: any) {
    return this.service.createExpense(dto, user);
  }

  @Get('summary') @Permissions('accounting.read')
  summary(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.summary(query, user);
  }

  @Get('profit-loss') @Permissions('accounting.read')
  profitLoss(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.profitLoss(query, user);
  }
}

@Module({
  imports: [MongooseModule.forFeature([
    { name: Account.name, schema: AccountSchema },
    { name: Transaction.name, schema: TransactionSchema },
    { name: Expense.name, schema: ExpenseSchema },
  ])],
  controllers: [AccountingController],
  providers: [AccountingService],
  exports: [AccountingService, MongooseModule],
})
export class AccountingModule {}
