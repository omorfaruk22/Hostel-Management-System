import { Module, Controller, Get, Post, Body, Param, Query, NotFoundException, BadRequestException, ConflictException, Headers, HttpCode, UnauthorizedException } from '@nestjs/common';
import { MongooseModule, InjectModel, InjectConnection, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Connection, HydratedDocument, Model, Types } from 'mongoose';
import { IsDateString, IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, Min, MinLength } from 'class-validator';
import { Type } from 'class-transformer';
import { createHmac, timingSafeEqual } from 'crypto';
import { baseSchemaOptions, moneyPath, toPaisa, fromPaisa } from '../../common/utils/money';
import { getPagination, paged, getSort } from '../../common/pagination';
import { Permissions, CurrentUser, Public } from '../../common/decorators';
import { BranchScopeService } from '../../common/branch-scope.service';
import { AuditService } from '../../common/audit.service';
import { CounterService } from '../../common/counter.service';
import { Invoice, InvoiceSchema, invoiceStatus } from '../invoices/invoices.module';
import { Student, StudentSchema } from '../students/students.module';
import { Transaction, TransactionSchema } from '../accounting/accounting.module';
import { Branch, BranchSchema } from '../branches/branches.module';
import { ConfigService } from '@nestjs/config';

export type PaymentDocument = HydratedDocument<Payment>;
@Schema({ ...baseSchemaOptions, collection: 'payments' })
export class Payment {
  @Prop({ required: true, unique: true, index: true })
  paymentNo: string;

  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true, index: true })
  branch: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Invoice', required: true, index: true })
  invoice: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Student', required: true, index: true })
  student: Types.ObjectId;

  @Prop(moneyPath({ required: true }))
  amount: number;

  @Prop({ required: true, enum: ['cash', 'bank', 'bkash', 'nagad', 'rocket', 'card', 'online', 'other'], index: true })
  method: string;

  @Prop({ trim: true })
  transactionId?: string;

  @Prop({ default: () => new Date(), index: true })
  paidAt: Date;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  receivedBy?: Types.ObjectId;

  @Prop({ required: true, enum: ['pending', 'verified', 'failed', 'refunded'], default: 'pending', index: true })
  status: string;

  @Prop(moneyPath({ default: 0 }))
  refundedAmount: number;

  @Prop({ unique: true, sparse: true, index: true })
  idempotencyKey?: string;

  @Prop({ default: '' })
  notes: string;
}
export const PaymentSchema = SchemaFactory.createForClass(Payment);

export type RefundDocument = HydratedDocument<Refund>;
@Schema({ ...baseSchemaOptions, collection: 'refunds' })
export class Refund {
  @Prop({ required: true, unique: true, index: true })
  refundNo: string;

  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true, index: true })
  branch: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Payment', required: true, index: true })
  payment: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Invoice' })
  invoice?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Student' })
  student?: Types.ObjectId;

  @Prop(moneyPath({ required: true }))
  amount: number;

  @Prop({ required: true })
  reason: string;

  @Prop({ default: 'completed', enum: ['completed'] })
  status: string;

  @Prop({ default: () => new Date() })
  processedAt: Date;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  processedBy?: Types.ObjectId;
}
export const RefundSchema = SchemaFactory.createForClass(Refund);

export type WebhookEventDocument = HydratedDocument<WebhookEvent>;
@Schema({ ...baseSchemaOptions, collection: 'webhookEvents' })
export class WebhookEvent {
  @Prop({ required: true, unique: true, index: true })
  eventId: string;

  @Prop({ required: true, index: true })
  provider: string;

  @Prop({ type: Object })
  payload: Record<string, unknown>;

  @Prop({ required: true, default: 'received', enum: ['received', 'initiated', 'processed', 'ignored', 'failed'], index: true })
  status: string;

  @Prop({ default: '' })
  note: string;
}
export const WebhookEventSchema = SchemaFactory.createForClass(WebhookEvent);

class RecordPaymentDto {
  @IsString() @IsNotEmpty() invoice: string;
  @Type(() => Number) @IsNumber() @Min(0.01) amount: number;
  @IsEnum(['cash', 'bank', 'bkash', 'nagad', 'other']) method: string;
  @IsOptional() @IsString() transactionId?: string;
  @IsOptional() @IsDateString() paidAt?: string;
  @IsOptional() @IsString() idempotencyKey?: string;
  @IsOptional() @IsString() notes?: string;
}
class RefundDto {
  @IsString() @IsNotEmpty() payment: string;
  @Type(() => Number) @IsNumber() @Min(0.01) amount: number;
  @IsString() @MinLength(3) reason: string;
}

export class PaymentsService {
  constructor(
    @InjectModel(Payment.name) private readonly model: Model<Payment>,
    @InjectModel(Refund.name) private readonly refunds: Model<Refund>,
    @InjectModel(WebhookEvent.name) private readonly events: Model<WebhookEvent>,
    @InjectModel(Invoice.name) private readonly invoices: Model<Invoice>,
    @InjectModel(Student.name) private readonly students: Model<Student>,
    @InjectModel(Transaction.name) private readonly transactions: Model<Transaction>,
    @InjectModel(Branch.name) private readonly branches: Model<Branch>,
    @InjectConnection() private readonly connection: Connection,
    private readonly scope: BranchScopeService,
    private readonly audit: AuditService,
    private readonly counters: CounterService,
    private readonly config: ConfigService,
  ) {}

  private async nextNo(prefix: string, branchCode: string) {
    const seq = await this.counters.next(prefix.toLowerCase());
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    return `${prefix}-${branchCode}-${stamp}-${String(seq).padStart(4, '0')}`;
  }

  private async postIncomeIfVerified(session: any, payment: any, user: any) {
    // Idempotent: sourceRef unique — a retried event never double-counts income.
    try {
      await this.transactions.create([{
        branch: payment.branch,
        type: 'income',
        amount: payment.amount,
        category: 'payment',
        description: `Payment ${payment.paymentNo} (${payment.method})`,
        sourceRef: `payment:${payment._id}`,
        date: payment.paidAt || new Date(),
        createdBy: user ? new Types.ObjectId(user.id) : undefined,
      }], session ? { session } : {});
    } catch (err: any) {
      if (err?.code !== 11000) throw err;
    }
  }

  async record(dto: RecordPaymentDto, user: any) {
    // Fast path for idempotent retries
    if (dto.idempotencyKey) {
      const existing = await this.model.findOne({ idempotencyKey: dto.idempotencyKey }).lean();
      if (existing) return { payment: existing, idempotentReplay: true };
    }

    const invoice = await this.invoices.findById(dto.invoice);
    if (!invoice) throw new NotFoundException('Invoice পাওয়া যায়নি');
    this.scope.assert(user, invoice.branch);
    if (invoice.status === 'void') throw new BadRequestException('Void invoice-এ payment নেওয়া যাবে না');

    const amountPaisa = toPaisa(dto.amount);
    const duePaisa = toPaisa(invoice.dueAmount as any);
    if (amountPaisa <= 0) throw new BadRequestException('Amount শূন্যের বেশি হতে হবে');
    if (amountPaisa > duePaisa) throw new BadRequestException(`Invoice-এ বাকি আছে মাত্র ${fromPaisa(duePaisa)} — এর বেশি payment নেওয়া যাবে না`);

    const branch = await this.branches.findById(invoice.branch).select('code').lean();
    const paymentNo = await this.nextNo('PAY', branch?.code || 'HO');
    const verified = dto.method === 'cash'; // manual bank/bKash/Nagad entries await verification

    const session = await this.connection.startSession();
    let createdPayment: any;
    try {
      await session.withTransaction(async () => {
        const fresh = await this.invoices.findOne({ _id: invoice._id, status: { $ne: 'void' } }).session(session);
        if (!fresh) throw new NotFoundException('Invoice পাওয়া যায়নি');
        const freshDue = toPaisa(fresh.dueAmount as any);
        if (amountPaisa > freshDue) throw new ConflictException('এই মুহূর্তে invoice-এর due পরিবর্তন হয়ে গেছে — আবার চেষ্টা করুন');
        const paidPaisa = toPaisa(fresh.paidAmount as any) + amountPaisa;
        const totalPaisa = toPaisa(fresh.total as any);
        fresh.paidAmount = fromPaisa(paidPaisa) as any;
        fresh.dueAmount = fromPaisa(totalPaisa - paidPaisa) as any;
        fresh.status = invoiceStatus(totalPaisa, paidPaisa);
        await fresh.save({ session });

        const [payment] = await this.model.create([{
          paymentNo,
          branch: fresh.branch,
          invoice: fresh._id,
          student: fresh.student,
          amount: fromPaisa(amountPaisa),
          method: dto.method,
          transactionId: dto.transactionId,
          paidAt: dto.paidAt ? new Date(dto.paidAt) : new Date(),
          receivedBy: new Types.ObjectId(user.id),
          status: verified ? 'verified' : 'pending',
          idempotencyKey: dto.idempotencyKey,
          notes: dto.notes || '',
        }], { session });
        createdPayment = payment;
        if (verified) await this.postIncomeIfVerified(session, payment, user);
      });
    } finally {
      await session.endSession();
    }
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'PAYMENT_CREATED', module: 'payments', targetId: String(createdPayment._id), branch: String(invoice.branch), after: { paymentNo, amount: dto.amount, method: dto.method, status: verified ? 'verified' : 'pending' } });
    return { payment: createdPayment.toJSON(), idempotentReplay: false };
  }

  async verify(id: string, user: any) {
    const payment = await this.model.findById(id);
    if (!payment) throw new NotFoundException('Payment পাওয়া যায়নি');
    this.scope.assert(user, payment.branch);
    if (payment.status !== 'pending') throw new BadRequestException('শুধুমাত্র pending payment verify করা যায়');
    payment.status = 'verified';
    await payment.save();
    await this.postIncomeIfVerified(null, payment, user);
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'PAYMENT_VERIFIED', module: 'payments', targetId: id, branch: String(payment.branch) });
    return payment.toJSON();
  }

  async list(query: Record<string, unknown>, user: any) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = { ...this.scope.filter(user, query.branch as string | undefined) };
    if (query.method) filter.method = query.method;
    if (query.status) filter.status = query.status;
    if (query.student) filter.student = new Types.ObjectId(String(query.student));
    if (query.invoice) filter.invoice = new Types.ObjectId(String(query.invoice));
    const q = (query.search as string || '').trim();
    if (q) filter.$or = [{ paymentNo: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }, { transactionId: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }];
    if (query.from || query.to) {
      filter.paidAt = {} as Record<string, Date>;
      if (query.from) (filter.paidAt as any).$gte = new Date(String(query.from));
      if (query.to) (filter.paidAt as any).$lte = new Date(String(query.to) + 'T23:59:59.999Z');
    }
    const sort = getSort(query as any, ['paidAt', 'amount', 'createdAt'], { paidAt: -1 });
    const [items, total, sums] = await Promise.all([
      this.model.find(filter).sort(sort).skip(skip).limit(limit)
        .populate('student', 'name studentId').populate('invoice', 'invoiceNo period').lean(),
      this.model.countDocuments(filter),
      this.model.aggregate([{ $match: { ...filter, status: 'verified' } }, { $group: { _id: null, sum: { $sum: { $toDouble: '$amount' } } } }]),
    ]);
    return { ...paged(items, total, page, limit), verifiedTotal: sums[0]?.sum ?? 0 };
  }

  reconciliation(query: Record<string, unknown>, user: any) {
    const filter: Record<string, unknown> = { ...this.scope.filter(user, query.branch as string | undefined) };
    if (query.from || query.to) {
      filter.paidAt = {} as Record<string, Date>;
      if (query.from) (filter.paidAt as any).$gte = new Date(String(query.from));
      if (query.to) (filter.paidAt as any).$lte = new Date(String(query.to) + 'T23:59:59.999Z');
    }
    return this.model.aggregate([
      { $match: filter },
      { $group: { _id: { method: '$method', status: '$status' }, count: { $sum: 1 }, total: { $sum: { $toDouble: '$amount' } } } },
      { $sort: { '_id.method': 1, '_id.status': 1 } },
    ]).then((rows) => rows.map((r: any) => ({ method: r._id.method, status: r._id.status, count: r.count, total: r.total })));
  }

  async refund(dto: RefundDto, user: any) {
    const payment = await this.model.findById(dto.payment);
    if (!payment) throw new NotFoundException('Payment পাওয়া যায়নি');
    this.scope.assert(user, payment.branch);
    if (payment.status === 'failed') throw new BadRequestException('Failed payment refund করা যাবে না');
    const refundable = toPaisa(payment.amount as any) - toPaisa(payment.refundedAmount as any);
    const amountPaisa = toPaisa(dto.amount);
    if (amountPaisa <= 0) throw new BadRequestException('Refund amount শূন্যের বেশি হতে হবে');
    if (amountPaisa > refundable) throw new BadRequestException(`সর্বোচ্চ refund করা যাবে ${fromPaisa(refundable)}`);

    const branch = await this.branches.findById(payment.branch).select('code').lean();
    const refundNo = await this.nextNo('RFD', branch?.code || 'HO');

    const session = await this.connection.startSession();
    let refundId = '';
    try {
      await session.withTransaction(async () => {
        const [refund] = await this.refunds.create([{
          refundNo,
          branch: payment.branch,
          payment: payment._id,
          invoice: payment.invoice,
          student: payment.student,
          amount: fromPaisa(amountPaisa),
          reason: dto.reason,
          status: 'completed',
          processedAt: new Date(),
          processedBy: new Types.ObjectId(user.id),
        }], { session });
        refundId = String(refund._id);

        const refundedPaisa = toPaisa(payment.refundedAmount as any) + amountPaisa;
        payment.refundedAmount = fromPaisa(refundedPaisa) as any;
        if (refundedPaisa >= toPaisa(payment.amount as any)) payment.status = 'refunded';
        await payment.save({ session });

        const invoice = await this.invoices.findById(payment.invoice).session(session);
        if (invoice) {
          const paidPaisa = Math.max(0, toPaisa(invoice.paidAmount as any) - amountPaisa);
          const totalPaisa = toPaisa(invoice.total as any);
          invoice.paidAmount = fromPaisa(paidPaisa) as any;
          invoice.dueAmount = fromPaisa(totalPaisa - paidPaisa) as any;
          invoice.status = invoiceStatus(totalPaisa, paidPaisa);
          await invoice.save({ session });
        }
        // Accounting outflow (idempotent)
        try {
          await this.transactions.create([{
            branch: payment.branch,
            type: 'expense',
            amount: fromPaisa(amountPaisa),
            category: 'refund',
            description: `Refund ${refundNo} (${dto.reason})`,
            sourceRef: `refund:${refundId}`,
            date: new Date(),
            createdBy: new Types.ObjectId(user.id),
          }], { session });
        } catch (err: any) {
          if (err?.code !== 11000) throw err;
        }
      });
    } finally {
      await session.endSession();
    }
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'REFUND_ISSUED', module: 'payments', targetId: refundId, branch: String(payment.branch), after: { refundNo, amount: dto.amount, reason: dto.reason } });
    return { refundNo, amount: dto.amount, message: 'Refund সম্পন্ন হয়েছে' };
  }

  listRefunds(query: Record<string, unknown>, user: any) {
    return (async () => {
      const { page, limit, skip } = getPagination(query as any);
      const filter: Record<string, unknown> = { ...this.scope.filter(user, query.branch as string | undefined) };
      if (query.from || query.to) {
        filter.processedAt = {} as Record<string, Date>;
        if (query.from) (filter.processedAt as any).$gte = new Date(String(query.from));
        if (query.to) (filter.processedAt as any).$lte = new Date(String(query.to) + 'T23:59:59.999Z');
      }
      const [items, total] = await Promise.all([
        this.refunds.find(filter).sort({ processedAt: -1 }).skip(skip).limit(limit)
          .populate('payment', 'paymentNo method transactionId').populate('student', 'name studentId').lean(),
        this.refunds.countDocuments(filter),
      ]);
      return paged(items, total, page, limit);
    })();
  }

  /* ----- SSLCommerz webhook (signature-verified, idempotent) ----- */
  async handleSslcommerzWebhook(body: Record<string, any>, signature: string | undefined, userAgent?: string) {
    const secret = this.config.get<string>('SSLCOMMERZ_WEBHOOK_SECRET');
    if (!secret) throw new UnauthorizedException('Webhook secret কনফিগার করা নেই — env এ SSLCOMMERZ_WEBHOOK_SECRET দিন');
    if (!signature) throw new UnauthorizedException('Missing signature header');
    const expected = createHmac('sha256', secret).update(JSON.stringify(body ?? {})).digest('hex');
    const a = Buffer.from(expected);
    const b = Buffer.from(String(signature));
    if (a.length !== b.length || !timingSafeEqual(a, b)) throw new UnauthorizedException('Invalid webhook signature');

    return this.processWebhookBody({ ...body, provider: 'sslcommerz' }, userAgent);
  }

  /**
   * Shared webhook core: idempotent event lookup/create by tran_id, invoice
   * resolution, VALID-status check, verified payment + ledger income through
   * the same idempotent transaction as the real IPN flow. Used by the
   * SSLCommerz IPN endpoint (after HMAC auth) and by the built-in DEMO
   * gateway (authorized by possession of the unguessable demo tran_id; the
   * invoice/amount are ALWAYS taken from the stored demo session, never
   * from the caller).
   */
  private async processWebhookBody(body: Record<string, any>, userAgent?: string) {
    const eventId = String(body?.tran_id || body?.event_id || createHmac('sha256', 'event-salt').update(JSON.stringify(body ?? {})).digest('hex').slice(0, 32));
    const existing = await this.events.findOne({ eventId });
    const isDemoInitiated = !!existing && existing.provider === 'demo' && existing.status === 'initiated';
    if (existing && !isDemoInitiated) return { received: true, idempotentReplay: true, eventId };

    const event = existing ?? (await this.events.create({ eventId, provider: String(body?.provider ?? 'sslcommerz'), payload: body, status: 'received' }));
    if (existing) (event as any).payload = body;
    try {
      const invoiceNo = body?.value_a || body?.invoice_no;
      const amount = Number(body?.amount || body?.store_amount || 0);
      const valid = String(body?.status || '').toUpperCase() === 'VALID' || String(body?.risk_level) === '0';
      if (!invoiceNo || !valid) {
        event.status = 'ignored';
        event.note = 'Not a VALID payment or invoice reference missing';
        await event.save();
        return { received: true, eventId, processed: false };
      }
      const invoice = await this.invoices.findOne({ invoiceNo });
      if (!invoice) {
        event.status = 'failed';
        event.note = `Invoice ${invoiceNo} not found`;
        await event.save();
        return { received: true, eventId, processed: false };
      }
      // Post payment through the SAME idempotent path (unique idempotencyKey).
      await this.recordWebhookPayment(invoice, amount, eventId, userAgent, String(body?.provider ?? 'sslcommerz') === 'demo' ? 'DEMO gateway payment (auto-verified via webhook)' : 'SSLCommerz IPN');
      event.status = 'processed';
      await event.save();
      return { received: true, eventId, processed: true };
    } catch (err: any) {
      event.status = 'failed';
      event.note = err?.message || 'processing error';
      await event.save();
      return { received: true, eventId, processed: false };
    }
  }

  /* ----- Built-in DEMO gateway (student portal test payments) ----- */
  async demoSession(t: string) {
    const ev = await this.events.findOne({ eventId: String(t ?? '').trim(), provider: 'demo' }).lean();
    if (!ev) throw new NotFoundException('Demo session পাওয়া যায়নি');
    const p: any = ev.payload ?? {};
    return {
      ok: true,
      provider: 'demo',
      status: ev.status,
      invoiceNo: p.value_a ?? null,
      amount: Number(p.amount ?? 0),
      studentName: p.studentName ?? null,
      currency: 'BDT',
      payable: ev.status === 'initiated',
    };
  }

  async demoConfirm(t: string, userAgent?: string) {
    const token = String(t ?? '').trim();
    if (!token) throw new BadRequestException('t required');
    const ev = await this.events.findOne({ eventId: token, provider: 'demo' });
    if (!ev) throw new NotFoundException('Demo session পাওয়া যায়নি');
    if (ev.status !== 'initiated') {
      return { received: true, idempotentReplay: true, eventId: ev.eventId, status: ev.status };
    }
    const p: any = ev.payload ?? {};
    // Invoice/amount come ONLY from the stored session — never from the caller.
    const body = { tran_id: ev.eventId, value_a: p.value_a, invoice_no: p.value_a, amount: p.amount, status: 'VALID', currency: 'BDT', provider: 'demo' };
    return this.processWebhookBody(body, userAgent ?? 'demo-gateway');
  }

  private async recordWebhookPayment(invoice: any, amount: number, eventId: string, _ua?: string, notes = 'SSLCommerz IPN') {
    const amountPaisa = toPaisa(amount);
    const duePaisa = toPaisa(invoice.dueAmount as any);
    const payPaisa = Math.min(amountPaisa, duePaisa);
    if (payPaisa <= 0) return;
    const branch = await this.branches.findById(invoice.branch).select('code').lean();
    const paymentNo = await this.nextNo('PAY', branch?.code || 'HO');
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const fresh = await this.invoices.findById(invoice._id).session(session);
        if (!fresh) return;
        const paidPaisa = toPaisa(fresh.paidAmount as any) + payPaisa;
        const totalPaisa = toPaisa(fresh.total as any);
        fresh.paidAmount = fromPaisa(paidPaisa) as any;
        fresh.dueAmount = fromPaisa(totalPaisa - paidPaisa) as any;
        fresh.status = invoiceStatus(totalPaisa, paidPaisa);
        await fresh.save({ session });
        const [payment] = await this.model.create([{
          paymentNo,
          branch: fresh.branch,
          invoice: fresh._id,
          student: fresh.student,
          amount: fromPaisa(payPaisa),
          method: 'other',
          transactionId: eventId,
          paidAt: new Date(),
          status: 'verified',
          idempotencyKey: `webhook:${eventId}`,
          notes,
        }], { session });
        await this.postIncomeIfVerified(session, payment, null);
      });
    } finally {
      await session.endSession();
    }
  }
}

@Controller('payments')
export class PaymentsController {
  constructor(private readonly service: PaymentsService) {}

  @Get() @Permissions('payments.read')
  list(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.list(query, user);
  }

  @Get('reconciliation') @Permissions('payments.read')
  reconciliation(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.reconciliation(query, user);
  }

  @Post() @Permissions('payments.create')
  record(@Body() dto: RecordPaymentDto, @CurrentUser() user: any) {
    return this.service.record(dto, user);
  }

  @Post(':id/verify') @Permissions('payments.verify')
  verify(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.verify(id, user);
  }

  @Post('refunds') @Permissions('payments.refund')
  refund(@Body() dto: RefundDto, @CurrentUser() user: any) {
    return this.service.refund(dto, user);
  }

  @Get('refunds/list') @Permissions('payments.read')
  listRefunds(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.listRefunds(query, user);
  }

  @Public()
  @Get('demo/session')
  demoSession(@Query('t') t: string) {
    return this.service.demoSession(t);
  }

  @Public()
  @Post('demo/confirm') @HttpCode(200)
  demoConfirm(@Body() body: Record<string, any>, @Headers('user-agent') userAgent?: string) {
    return this.service.demoConfirm(String(body?.t ?? ''), userAgent);
  }

  @Public()
  @Post('webhook/sslcommerz') @HttpCode(200)
  async sslcommerz(@Body() body: Record<string, any>, @Headers('x-signature') signature?: string, @Headers('user-agent') userAgent?: string) {
    return this.service.handleSslcommerzWebhook(body, signature, userAgent);
  }
}

@Module({
  imports: [MongooseModule.forFeature([
    { name: Payment.name, schema: PaymentSchema },
    { name: Refund.name, schema: RefundSchema },
    { name: WebhookEvent.name, schema: WebhookEventSchema },
    { name: Invoice.name, schema: InvoiceSchema },
    { name: Student.name, schema: StudentSchema },
    { name: Transaction.name, schema: TransactionSchema },
    { name: Branch.name, schema: BranchSchema },
  ])],
  controllers: [PaymentsController],
  providers: [PaymentsService],
  exports: [PaymentsService, MongooseModule],
})
export class PaymentsModule {}
