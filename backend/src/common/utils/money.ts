import { Schema, Types } from 'mongoose';

/**
 * Money is stored as BSON Decimal128 in MongoDB (exact decimal arithmetic).
 * All read/write paths use paisa (integer minor unit) math under the hood,
 * so JavaScript floating point never corrupts money values.
 */
export const toPaisa = (v: number | string | Types.Decimal128): number => {
  const n = v === null || v === undefined ? 0 : typeof v === 'object' ? Number(v.toString()) : Number(v);
  if (!Number.isFinite(n)) throw new Error('Invalid money amount');
  return Math.round(n * 100);
};

export const fromPaisa = (p: number): number => Math.round(p) / 100;

export const moneyToDecimal = (v: number | string | Types.Decimal128): Types.Decimal128 =>
  Types.Decimal128.fromString(fromPaisa(toPaisa(v)).toFixed(2));

export const addMoney = (...values: Array<number | string | Types.Decimal128>): number =>
  fromPaisa(values.reduce<number>((acc, v) => acc + toPaisa(v), 0));

export const subtractMoney = (a: number | string | Types.Decimal128, ...values: Array<number | string | Types.Decimal128>): number =>
  fromPaisa(toPaisa(a) - values.reduce<number>((acc, v) => acc + toPaisa(v), 0));

export const mulMoney = (a: number | string | Types.Decimal128, factor: number): number =>
  fromPaisa(Math.round(toPaisa(a) * factor));

/** Mongoose path config for a Decimal128 money field that serializes as a JS number. */
export const moneyPath = (opts: { required?: boolean; default?: number } = {}) => ({
  type: Schema.Types.Decimal128,
  required: opts.required ?? false,
  default: opts.default !== undefined ? () => moneyToDecimal(opts.default as number) : undefined,
  get: (v: Types.Decimal128 | null | undefined) => (v === null || v === undefined ? v : Number(v.toString())),
  set: (v: number | string | Types.Decimal128 | null | undefined) =>
    v === null || v === undefined ? v : moneyToDecimal(v),
});

/** Shared schema options: timestamps + Decimal128 getters applied on JSON output. */
export const baseSchemaOptions = {
  timestamps: true as const,
  toJSON: { getters: true, virtuals: true },
  toObject: { getters: true, virtuals: true },
  versionKey: false as const,
};
