import { Global, Module, Injectable } from '@nestjs/common';
import { MongooseModule, InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuditLog, AuditLogSchema } from './audit.schema';

export interface AuditEntry {
  actorId?: string | Types.ObjectId | null;
  actorLabel: string;
  action: string;
  module: string;
  targetId?: string | Types.ObjectId | null;
  branch?: string | Types.ObjectId | null;
  before?: object | Record<string, unknown> | null;
  after?: object | Record<string, unknown> | null;
  ip?: string;
  userAgent?: string;
}

/** Fire-and-forget audit logger. Never throws into the request flow. */
@Injectable()
export class AuditService {
  constructor(@InjectModel(AuditLog.name) private readonly model: Model<AuditLog>) {}

  async log(entry: AuditEntry): Promise<void> {
    try {
      if (!entry || !entry.action || !entry.module) return;
      // Never persist secrets
      const clean = (obj?: object | Record<string, unknown> | null): Record<string, unknown> | undefined => {
        if (!obj) return undefined;
        const clone = { ...(obj as Record<string, unknown>) };
        for (const key of Object.keys(clone)) {
          if (/pass(word|hash)|token|secret/i.test(key)) delete clone[key];
        }
        return clone;
      };
      await this.model.create({
        actor: entry.actorId ? new Types.ObjectId(String(entry.actorId)) : undefined,
        actorLabel: entry.actorLabel || 'system',
        action: entry.action,
        module: entry.module,
        targetId: entry.targetId ? new Types.ObjectId(String(entry.targetId)) : undefined,
        branch: entry.branch ? new Types.ObjectId(String(entry.branch)) : undefined,
        before: clean(entry.before),
        after: clean(entry.after),
        ip: entry.ip,
        userAgent: entry.userAgent,
      });
    } catch (err) {
      // Auditing must never break the main operation; log and move on.
      console.warn('[audit] failed to write audit log:', (err as Error)?.message);
    }
  }
}

@Global()
@Module({
  imports: [MongooseModule.forFeature([{ name: AuditLog.name, schema: AuditLogSchema }])],
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule {}
