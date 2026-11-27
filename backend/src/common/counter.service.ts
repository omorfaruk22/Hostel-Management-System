import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Counter } from './counter.schema';

/** Atomic, unique sequence generator (student IDs, invoice numbers, ...). */
@Injectable()
export class CounterService {
  constructor(@InjectModel(Counter.name) private readonly model: Model<Counter>) {}

  async next(name: string): Promise<number> {
    const doc = await this.model.findOneAndUpdate(
      { name },
      { $inc: { seq: 1 } },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    ).lean();
    return doc?.seq ?? 1;
  }
}
