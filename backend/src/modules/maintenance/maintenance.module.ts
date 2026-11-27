import { Module, Controller, Get, Post, Patch, Body, Param, Query, NotFoundException } from '@nestjs/common';
import { MongooseModule, InjectModel, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Model, Types } from 'mongoose';
import { IsEnum, IsNotEmpty, IsNumber, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { baseSchemaOptions, moneyPath } from '../../common/utils/money';
import { getPagination, paged, searchFilter, getSort } from '../../common/pagination';
import { Permissions, CurrentUser } from '../../common/decorators';
import { BranchScopeService } from '../../common/branch-scope.service';
import { AuditService } from '../../common/audit.service';

export type MaintenanceDocument = HydratedDocument<MaintenanceRequest>;

@Schema({ ...baseSchemaOptions, collection: 'maintenance' })
export class MaintenanceRequest {
  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true, index: true })
  branch: Types.ObjectId;

  @Prop({ required: true, trim: true })
  title: string;

  @Prop({ default: '' })
  description: string;

  @Prop({ required: true, enum: ['electrical', 'plumbing', 'furniture', 'internet', 'cleaning', 'structural', 'appliance', 'other'], default: 'other', index: true })
  category: string;

  @Prop({ type: Types.ObjectId, ref: 'Room' })
  room?: Types.ObjectId;

  @Prop({ default: '' })
  location: string;

  @Prop({ required: true, enum: ['low', 'medium', 'high', 'urgent'], default: 'medium', index: true })
  priority: string;

  @Prop({ required: true, enum: ['requested', 'assigned', 'in-progress', 'completed', 'cancelled'], default: 'requested', index: true })
  status: string;

  @Prop({ type: Types.ObjectId, ref: 'Staff' })
  assignedStaff?: Types.ObjectId;

  @Prop(moneyPath({ default: 0 }))
  cost: number;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  reportedBy?: Types.ObjectId;

  @Prop()
  completedAt?: Date;

  @Prop({ default: '' })
  notes: string;
}
export const MaintenanceSchema = SchemaFactory.createForClass(MaintenanceRequest);
MaintenanceSchema.index({ branch: 1, status: 1 });

class MaintenanceDto {
  @IsOptional() @IsString() branch?: string;
  @IsString() @IsNotEmpty() title: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsEnum(['electrical', 'plumbing', 'furniture', 'internet', 'cleaning', 'structural', 'appliance', 'other']) category?: string;
  @IsOptional() @IsString() room?: string;
  @IsOptional() @IsString() location?: string;
  @IsOptional() @IsEnum(['low', 'medium', 'high', 'urgent']) priority?: string;
  @IsOptional() @IsString() notes?: string;
}
class MaintenanceUpdateDto {
  @IsOptional() @IsEnum(['low', 'medium', 'high', 'urgent']) priority?: string;
  @IsOptional() @IsEnum(['requested', 'assigned', 'in-progress', 'completed', 'cancelled']) status?: string;
  @IsOptional() @IsString() assignedStaff?: string;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) cost?: number;
  @IsOptional() @IsString() location?: string;
  @IsOptional() @IsString() notes?: string;
}

export class MaintenanceService {
  constructor(
    @InjectModel(MaintenanceRequest.name) private readonly model: Model<MaintenanceRequest>,
    private readonly scope: BranchScopeService,
    private readonly audit: AuditService,
  ) {}

  async list(query: Record<string, unknown>, user: any) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = {
      ...searchFilter(query.search as string, ['title', 'description', 'location']),
      ...this.scope.filter(user, query.branch as string | undefined),
    };
    if (query.status) filter.status = query.status;
    if (query.category) filter.category = query.category;
    if (query.priority) filter.priority = query.priority;
    if (query.assignedStaff) filter.assignedStaff = new Types.ObjectId(String(query.assignedStaff));
    const sort = getSort(query as any, ['createdAt', 'priority', 'status'], { createdAt: -1 });
    const [items, total] = await Promise.all([
      this.model.find(filter).sort(sort).skip(skip).limit(limit).populate('assignedStaff', 'name employeeId').populate('room', 'roomNumber').lean(),
      this.model.countDocuments(filter),
    ]);
    return paged(items, total, page, limit);
  }

  async create(dto: MaintenanceDto, user: any) {
    const branch = this.scope.resolveWriteBranch(user, dto.branch);
    const doc = await this.model.create({
      ...dto,
      branch: new Types.ObjectId(branch),
      room: dto.room ? new Types.ObjectId(dto.room) : undefined,
      reportedBy: new Types.ObjectId(user.id),
    });
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'MAINTENANCE_REQUESTED', module: 'maintenance', targetId: String(doc._id), branch });
    return doc.toJSON();
  }

  async update(id: string, dto: MaintenanceUpdateDto, user: any) {
    const doc = await this.model.findById(id);
    if (!doc) throw new NotFoundException('Maintenance request পাওয়া যায়নি');
    this.scope.assert(user, doc.branch);
    if (dto.assignedStaff !== undefined) (doc as any).assignedStaff = dto.assignedStaff ? new Types.ObjectId(dto.assignedStaff) : undefined;
    if (dto.priority) doc.priority = dto.priority;
    if (dto.location !== undefined) doc.location = dto.location;
    if (dto.cost !== undefined) doc.cost = dto.cost as any;
    if (dto.notes !== undefined) doc.notes = dto.notes;
    if (dto.status) {
      doc.status = dto.status;
      if (dto.status === 'completed') doc.completedAt = new Date();
    }
    await doc.save();
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'MAINTENANCE_UPDATED', module: 'maintenance', targetId: id, branch: String(doc.branch), after: dto });
    return doc.toJSON();
  }
}

@Controller('maintenance')
export class MaintenanceController {
  constructor(private readonly service: MaintenanceService) {}

  @Get() @Permissions('maintenance.read')
  list(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.list(query, user);
  }

  @Post() @Permissions('maintenance.manage')
  create(@Body() dto: MaintenanceDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Patch(':id') @Permissions('maintenance.manage')
  update(@Param('id') id: string, @Body() dto: MaintenanceUpdateDto, @CurrentUser() user: any) {
    return this.service.update(id, dto, user);
  }
}

@Module({
  imports: [MongooseModule.forFeature([{ name: MaintenanceRequest.name, schema: MaintenanceSchema }])],
  controllers: [MaintenanceController],
  providers: [MaintenanceService],
  exports: [MaintenanceService, MongooseModule],
})
export class MaintenanceModule {}
