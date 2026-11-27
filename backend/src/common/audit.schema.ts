import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { baseSchemaOptions } from './utils/money';

export type AuditLogDocument = HydratedDocument<AuditLog>;

@Schema({ ...baseSchemaOptions, collection: 'auditLogs' })
export class AuditLog {
  @Prop({ type: Types.ObjectId, ref: 'User' })
  actor?: Types.ObjectId;

  @Prop({ required: true })
  actorLabel: string; // email or name snapshot (never a password/token)

  @Prop({ required: true, index: true })
  action: string; // e.g. LOGIN, STUDENT_CREATED, PAYMENT_REFUNDED

  @Prop({ required: true, index: true })
  module: string; // e.g. students, payments, auth

  @Prop({ type: Types.ObjectId })
  targetId?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Branch', index: true })
  branch?: Types.ObjectId;

  @Prop({ type: Object })
  before?: Record<string, unknown>;

  @Prop({ type: Object })
  after?: Record<string, unknown>;

  @Prop()
  ip?: string;

  @Prop()
  userAgent?: string;
}

const AuditLogSchema = SchemaFactory.createForClass(AuditLog);
AuditLogSchema.index({ createdAt: -1 });
AuditLogSchema.index({ module: 1, action: 1 });
export { AuditLogSchema };
