import { Injectable, Logger, Module } from '@nestjs/common';
import { Cron, ScheduleModule } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import { InvoicesModule, InvoicesService } from '../invoices/invoices.module';
import { PayrollModule, PayrollService } from '../payroll/payroll.module';
import { AuditService } from '../../common/audit.service';

/**
 * Background jobs for the hostel cycle. Everything is OFF unless ENABLE_SCHEDULER=true
 * and all jobs are idempotent (unique student+period invoice, unique staff+month payroll,
 * per-invoice late-fee flag), so re-runs never double-charge anyone.
 *
 * Jobs:
 *   1st of month 00:30 — create monthly invoices for all active students + draft payroll sheets
 *   Daily        01:30 — apply late fees (flat + percent) to overdue invoices per org settings
 */
@Injectable()
export class SchedulerService {
  private readonly logger = new Logger('Scheduler');

  constructor(
    private readonly config: ConfigService,
    private readonly invoices: InvoicesService,
    private readonly payroll: PayrollService,
    private readonly audit: AuditService,
    @InjectConnection() private readonly connection: Connection,
  ) {}

  private enabled(): boolean {
    return String(this.config.get('ENABLE_SCHEDULER') ?? '').toLowerCase() === 'true';
  }

  /** Synthetic super-user so all branch filters resolve; id must reference a real user for audit/createdBy. */
  private async systemUser() {
    const users = this.connection.collection('users');
    const ownerEmail = String(this.config.get('OWNER_EMAIL') ?? '').toLowerCase().trim();
    const doc =
      (ownerEmail ? await users.findOne({ email: ownerEmail }) : null) ??
      (await users.findOne({ status: 'active' }, { sort: { createdAt: 1 } }));
    if (!doc) return null;
    return { id: String(doc._id), email: `scheduler:${doc.email}`, isSuper: true, branches: [] as string[] };
  }

  private currentPeriod(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  @Cron('30 0 1 * *')
  async monthlyCycle() {
    if (!this.enabled()) return;
    const user = await this.systemUser();
    if (!user) {
      this.logger.error('monthly cycle: no user found to attribute the run to — skipped');
      return;
    }
    const period = this.currentPeriod();
    this.logger.log(`monthly cycle starting for ${period}`);
    try {
      const inv = await this.invoices.generateMonthly({ period }, user);
      this.logger.log(`monthly invoices ${period}: created=${inv.created} skipped=${inv.skipped} errors=${inv.errors.length}`);
      await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'SCHEDULER_MONTHLY_INVOICES', module: 'scheduler', after: { period, created: inv.created, skipped: inv.skipped } });
    } catch (err: any) {
      this.logger.error(`monthly invoices failed: ${err?.message ?? err}`);
    }
    try {
      const pr = await this.payroll.generate({ month: period }, user);
      this.logger.log(`payroll ${period}: created=${pr.created} skipped=${pr.skipped} errors=${pr.errors.length}`);
      await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'SCHEDULER_PAYROLL_GENERATED', module: 'scheduler', after: { month: period, created: pr.created, skipped: pr.skipped } });
    } catch (err: any) {
      this.logger.error(`payroll generation failed: ${err?.message ?? err}`);
    }
  }

  @Cron('30 1 * * *')
  async lateFeeSweep() {
    if (!this.enabled()) return;
    const user = await this.systemUser();
    if (!user) return;
    try {
      const res = await this.invoices.applyLateFees({}, user);
      if (res.updated > 0) {
        this.logger.log(`late fees applied to ${res.updated} overdue invoice(s)`);
        await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'SCHEDULER_LATE_FEES', module: 'scheduler', after: { updated: res.updated } });
      }
    } catch (err: any) {
      this.logger.error(`late fee sweep failed: ${err?.message ?? err}`);
    }
  }
}

@Module({
  imports: [ScheduleModule.forRoot(), InvoicesModule, PayrollModule],
  providers: [SchedulerService],
})
export class SchedulerModule {}
