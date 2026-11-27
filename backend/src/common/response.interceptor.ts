import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, map } from 'rxjs';

/**
 * Recursively converts BSON values (Decimal128 → number, ObjectId → string)
 * so every API payload contains plain JSON-friendly primitives.
 */
export function sanitizeMoney(value: any): any {
  if (value === null || value === undefined) return value;
  if (value instanceof Date) return value;
  if (Array.isArray(value)) return value.map(sanitizeMoney);
  if (typeof value !== 'object') return value;
  const v = value as any;
  if (v._bsontype === 'Decimal128') return Number(v.toString());
  if (typeof v.toHexString === 'function') return typeof v.toJSON === 'function' ? v.toJSON() : v.toString(); // ObjectId, etc.
  if ('$numberDecimal' in v && Object.keys(v).length === 1) return Number(v.$numberDecimal);
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(v)) out[key] = sanitizeMoney(v[key]);
  return out;
}

@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(_ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(
      map((data) => {
        if (data && typeof data === 'object' && 'success' in (data as object)) return data;
        return { success: true, data: sanitizeMoney(data) };
      }),
    );
  }
}
