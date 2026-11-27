import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { baseSchemaOptions, moneyPath } from '../../common/utils/money';

@Schema({ ...baseSchemaOptions, collection: 'allocations' })
export class Allocation {
  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true, index: true })
  branch: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Student', required: true, index: true })
  student: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Room', required: true, index: true })
  room: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Bed', required: true, index: true })
  bed: Types.ObjectId;

  @Prop({ required: true, default: () => new Date() })
  checkInDate: Date;

  @Prop()
  expectedCheckOutDate?: Date;

  @Prop()
  actualCheckOutDate?: Date;

  @Prop({ required: true, enum: ['active', 'checkedOut', 'transferred'], default: 'active', index: true })
  status: string;

  @Prop({ default: 'check-in', enum: ['check-in', 'transfer'] })
  reason: string;

  @Prop(moneyPath({ default: 0 }))
  securityDeposit: number;

  @Prop(moneyPath({ default: 0 }))
  monthlyRent: number;

  @Prop({ type: Types.ObjectId, ref: 'Allocation' })
  previousAllocation?: Types.ObjectId;

  @Prop({ default: '' })
  notes: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  createdBy?: Types.ObjectId;
}
export const AllocationSchema = SchemaFactory.createForClass(Allocation);
export type AllocationDocument = HydratedDocument<Allocation>;
// Only one ACTIVE allocation per bed at a time — enforced at the database level.
AllocationSchema.index({ bed: 1, status: 1 }, { unique: true, partialFilterExpression: { status: 'active' } });
AllocationSchema.index({ student: 1, status: 1 });
