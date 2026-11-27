import { Module, Controller, Get, Param, Query, NotFoundException } from '@nestjs/common';
import { MongooseModule, InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { AuditLog, AuditLogSchema } from '../../common/audit.schema';
import { getPagination, paged, searchFilter, getSort } from '../../common/pagination';
import { Permissions } from '../../common/decorators';
import { escapeRegex } from '../../common/pagination';

export class AuditLogsService {
  constructor(@InjectModel(AuditLog.name) private readonly model: Model<AuditLog>) {}

  async list(query: Record<string, unknown>) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = {};
    if (query.module) filter.module = query.module;
    if (query.action) filter.action = query.action;
    if (query.actor) filter.actor = new Types.ObjectId(String(query.actor));
    if (query.branch) filter.branch = new Types.ObjectId(String(query.branch));
    const q = (query.search as string || '').trim();
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ actorLabel: rx }, { action: rx }, { module: rx }];
    }
    if (query.from || query.to) {
      filter.createdAt = {} as Record<string, Date>;
      if (query.from) (filter.createdAt as any).$gte = new Date(String(query.from));
      if (query.to) (filter.createdAt as any).$lte = new Date(String(query.to) + 'T23:59:59.999Z');
    }
    const sort = getSort(query as any, ['createdAt', 'module', 'action'], { createdAt: -1 });
    const [items, total] = await Promise.all([
      this.model.find(filter).sort(sort).skip(skip).limit(limit).populate('branch', 'name code').lean(),
      this.model.countDocuments(filter),
    ]);
    return paged(items, total, page, limit);
  }

  async get(id: string) {
    const doc = await this.model.findById(id).populate('branch', 'name code').populate('actor', 'name email').lean();
    if (!doc) throw new NotFoundException('Audit log পাওয়া যায়নি');
    return doc;
  }

  async facets() {
    const [modules, actions] = await Promise.all([
      this.model.distinct('module'),
      this.model.distinct('action'),
    ]);
    return { modules, actions };
  }
}

@Controller('audit-logs')
export class AuditLogsController {
  constructor(private readonly service: AuditLogsService) {}

  @Get() @Permissions('audit-logs.read')
  list(@Query() query: Record<string, unknown>) {
    return this.service.list(query);
  }

  @Get('facets') @Permissions('audit-logs.read')
  facets() {
    return this.service.facets();
  }

  @Get(':id') @Permissions('audit-logs.read')
  get(@Param('id') id: string) {
    return this.service.get(id);
  }
}

@Module({
  imports: [MongooseModule.forFeature([{ name: AuditLog.name, schema: AuditLogSchema }])],
  controllers: [AuditLogsController],
  providers: [AuditLogsService],
})
export class AuditLogsModule {}
