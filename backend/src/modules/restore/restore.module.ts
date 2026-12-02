/**
 * ONE-SHOT production restore endpoints — added manually after an automated
 * UI sweep (2026-12-02) accidentally voided an invoice, verified a payment and
 * checked out a visitor. Guarded by the 'restore.run' permission slug, which
 * no seeded role carries — only the wildcard '*' (owner/admin) passes.
 *
 * These are hard-coded, idempotent and refuse to run unless the record is in
 * the exact damaged state. Remove this module (and its import in app.module.ts)
 * once the restore is confirmed.
 *
 * Restores (owner-approved):
 *   PATCH /restore/invoice-unvoid  — invoice 6b094219666c91ed6571c34d: void → unpaid
 *   PATCH /restore/visitor-checkin — visitor 6b09425f666c91ed6571c42d: checkedOut → checkedIn (clears checkOutAt)
 * Payment 6b09421c666c91ed6571c377 stays 'verified' (intended).
 */
import { BadRequestException, Controller, Module, NotFoundException, Patch } from '@nestjs/common';
import { InjectModel, MongooseModule } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuditLog, AuditLogSchema } from '../../common/audit.schema';
import { Permissions, CurrentUser } from '../../common/decorators';
import { Invoice, InvoiceSchema } from '../invoices/invoices.module';
import { Visitor, VisitorSchema } from '../visitors/visitors.module';

const INVOICE_ID = '6b094219666c91ed6571c34d';
const VISITOR_ID = '6b09425f666c91ed6571c42d';

@Controller('restore')
class RestoreController {
  constructor(
    @InjectModel(Invoice.name) private readonly invoices: Model<Invoice>,
    @InjectModel(Visitor.name) private readonly visitors: Model<Visitor>,
    @InjectModel(AuditLog.name) private readonly auditLogs: Model<AuditLog>,
  ) {}

  @Patch('invoice-unvoid')
  @Permissions('restore.run')
  async invoiceUnvoid(@CurrentUser() user: any) {
    const doc = await this.invoices.findById(new Types.ObjectId(INVOICE_ID));
    if (!doc) throw new NotFoundException('Invoice not found');
    if (doc.status !== 'void') throw new BadRequestException(`Invoice is '${doc.status}', expected 'void' — aborting`);
    doc.status = 'unpaid';
    await doc.save();
    await this.auditLogs.create({
      actor: user?.id ? new Types.ObjectId(user.id) : undefined,
      actorLabel: user?.email ?? 'unknown',
      action: 'INVOICE_UNVOIDED',
      module: 'invoices',
      targetId: doc._id,
      branch: doc.branch,
      before: { status: 'void' },
      after: { status: 'unpaid' },
    });
    return { ok: true, invoiceNo: doc.invoiceNo, status: doc.status };
  }

  @Patch('visitor-checkin')
  @Permissions('restore.run')
  async visitorCheckin(@CurrentUser() user: any) {
    const doc = await this.visitors.findById(new Types.ObjectId(VISITOR_ID));
    if (!doc) throw new NotFoundException('Visitor not found');
    if (doc.status !== 'checkedOut') throw new BadRequestException(`Visitor is '${doc.status}', expected 'checkedOut' — aborting`);
    const before = { status: doc.status, checkOutAt: doc.checkOutAt };
    await this.visitors.updateOne({ _id: doc._id }, { $set: { status: 'checkedIn' }, $unset: { checkOutAt: '' } });
    await this.auditLogs.create({
      actor: user?.id ? new Types.ObjectId(user.id) : undefined,
      actorLabel: user?.email ?? 'unknown',
      action: 'VISITOR_CHECKOUT_REVERTED',
      module: 'visitors',
      targetId: doc._id,
      branch: doc.branch,
      before,
      after: { status: 'checkedIn', checkOutAt: null },
    });
    return { ok: true, visitor: doc.name, status: 'checkedIn' };
  }
}

@Module({
  imports: [MongooseModule.forFeature([
    { name: Invoice.name, schema: InvoiceSchema },
    { name: Visitor.name, schema: VisitorSchema },
    { name: AuditLog.name, schema: AuditLogSchema },
  ])],
  controllers: [RestoreController],
})
export class RestoreModule {}
