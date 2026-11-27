import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { baseSchemaOptions, moneyPath } from '../../common/utils/money';

@Schema({ ...baseSchemaOptions, collection: 'buildings' })
export class Building {
  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true, index: true })
  branch: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ default: '' })
  code: string;

  @Prop({ default: 1, min: 0 })
  floorsCount: number;

  @Prop({ default: 'active', enum: ['active', 'inactive'], index: true })
  status: string;

  @Prop({ default: '' })
  notes: string;
}
export const BuildingSchema = SchemaFactory.createForClass(Building);
export type BuildingDocument = HydratedDocument<Building>;
BuildingSchema.index({ branch: 1, name: 1 }, { unique: true });

@Schema({ ...baseSchemaOptions, collection: 'floors' })
export class Floor {
  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true, index: true })
  branch: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Building', required: true, index: true })
  building: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name: string; // e.g. "Ground", "1", "2"

  @Prop({ default: 0 })
  order: number;
}
export const FloorSchema = SchemaFactory.createForClass(Floor);
export type FloorDocument = HydratedDocument<Floor>;
FloorSchema.index({ building: 1, name: 1 }, { unique: true });

@Schema({ ...baseSchemaOptions, collection: 'rooms' })
export class Room {
  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true, index: true })
  branch: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Building', required: true, index: true })
  building: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Floor' })
  floor?: Types.ObjectId;

  @Prop({ required: true, trim: true })
  roomNumber: string;

  @Prop({ required: true, enum: ['single', 'double', 'triple', 'dormitory', 'deluxe'], default: 'double' })
  category: string;

  @Prop({ type: Number, required: true, min: 1, max: 50 })
  capacity: number;

  @Prop({ required: true, enum: ['boys', 'girls', 'any'], default: 'any' })
  genderPolicy: string;

  @Prop({ type: [String], default: [] })
  amenities: string[];

  @Prop(moneyPath({ default: 0 }))
  monthlyRent: number;

  @Prop({ default: 'available', enum: ['available', 'occupied', 'maintenance', 'inactive'], index: true })
  status: string;

  @Prop({ default: '' })
  notes: string;
}
export const RoomSchema = SchemaFactory.createForClass(Room);
export type RoomDocument = HydratedDocument<Room>;
RoomSchema.index({ branch: 1, building: 1, roomNumber: 1 }, { unique: true });

@Schema({ ...baseSchemaOptions, collection: 'beds' })
export class Bed {
  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true, index: true })
  branch: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Building', index: true })
  building?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Room', required: true, index: true })
  room: Types.ObjectId;

  @Prop({ required: true, trim: true, uppercase: true })
  bedNumber: string; // e.g. A, B, 1, 2

  @Prop({ default: 'available', enum: ['available', 'occupied', 'maintenance', 'inactive'], index: true })
  status: string;

  @Prop({ default: '' })
  notes: string;
}
export const BedSchema = SchemaFactory.createForClass(Bed);
export type BedDocument = HydratedDocument<Bed>;
BedSchema.index({ room: 1, bedNumber: 1 }, { unique: true });
BedSchema.index({ branch: 1, status: 1 });
