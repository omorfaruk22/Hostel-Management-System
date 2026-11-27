import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { baseSchemaOptions } from '../../common/utils/money';

@Schema({ ...baseSchemaOptions, collection: 'settings' })
export class Settings {
  @Prop({ required: true, unique: true, index: true, default: 'org' })
  key: string;

  @Prop({ required: true, trim: true, default: 'আমার হোস্টেল' })
  orgName: string;

  @Prop({ default: '' })
  logo: string;

  @Prop({ default: '' })
  contactEmail: string;

  @Prop({ default: '' })
  contactPhone: string;

  @Prop({ default: '' })
  address: string;

  @Prop({ default: '' })
  website: string;

  @Prop({ default: 'BDT' })
  currency: string;

  @Prop({ default: 'Asia/Dhaka' })
  timezone: string;

  @Prop({ default: 'bn', enum: ['bn', 'en'] })
  language: string;

  @Prop({ default: 'INV' })
  invoicePrefix: string;

  @Prop({ default: 7, min: 1, max: 28 })
  invoiceDueDays: number;

  @Prop({ default: 50, min: 0 })
  lateFeeFlat: number;

  @Prop({ default: 0, min: 0, max: 100 })
  lateFeePercent: number;

  @Prop({ default: 5, min: 0 })
  graceDays: number;

  @Prop({ default: true })
  notifyEmail: boolean;

  @Prop({ default: true })
  notifySms: boolean;

  @Prop({ default: 8, min: 6 })
  passwordMinLength: number;

  @Prop({ default: 60, min: 5 })
  sessionTimeoutMinutes: number;

  @Prop({ default: '' })
  backupNotes: string;
}
export const SettingsSchema = SchemaFactory.createForClass(Settings);
export type SettingsDocument = HydratedDocument<Settings>;
