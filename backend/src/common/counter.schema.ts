import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { baseSchemaOptions } from './utils/money';

export type CounterDocument = HydratedDocument<Counter>;
@Schema({ ...baseSchemaOptions, collection: 'counters' })
export class Counter {
  @Prop({ required: true, unique: true, index: true }) name: string;
  @Prop({ required: true, default: 0 }) seq: number;
}
export const CounterSchema = SchemaFactory.createForClass(Counter);
