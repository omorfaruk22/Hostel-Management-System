import { Module, Controller, Get, Post, Patch, Body, Param, Query, NotFoundException, BadRequestException } from '@nestjs/common';
import { MongooseModule, InjectModel, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Model, Types } from 'mongoose';
import { IsOptional, IsString, IsNotEmpty } from 'class-validator';
import { baseSchemaOptions } from '../../common/utils/money';
import { getPagination, paged, searchFilter, getSort } from '../../common/pagination';
import { Permissions, CurrentUser } from '../../common/decorators';
import { BranchScopeService } from '../../common/branch-scope.service';
import { AuditService } from '../../common/audit.service';

export type VisitorDocument = HydratedDocument<Visitor>;

@Schema({ ...baseSchemaOptions, collection: 'visitors' })
export class Visitor {
  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true, index: true })
  branch: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, trim: true, index: true })
  phone: string;

  @Prop({ default: '' })
  identityNumber: string;

  @Prop({ required: true })
  purpose: string;

  @Prop({ type: Types.ObjectId, ref: 'Student', required: true, index: true })
  student: Types.ObjectId;

  @Prop({ default: () => new Date(), index: true })
  checkInAt: Date;

  @Prop()
  checkOutAt?: Date;

  @Prop({ required: true, enum: ['checkedIn', 'checkedOut'], default: 'checkedIn', index: true })
  status: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  approvedBy?: Types.ObjectId;
}
export const VisitorSchema = SchemaFactory.createForClass(Visitor);

class VisitorDto {
  @IsOptional() @IsString() branch?: string;
  @IsString() @IsNotEmpty() name: string;
  @IsString() @IsNotEmpty() phone: string;
  @IsOptional() @IsString() identityNumber?: string;
  @IsString() @IsNotEmpty() purpose: string;
  @IsString() @IsNotEmpty() student: string;
}

export class VisitorsService {
  constructor(
    @InjectModel(Visitor.name) private readonly model: Model<Visitor>,
    private readonly scope: BranchScopeService,
    private readonly audit: AuditService,
  ) {}

  async list(query: Record<string, unknown>, user: any) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = {
      ...searchFilter(query.search as string, ['name', 'phone', 'identityNumber', 'purpose']),
      ...this.scope.filter(user, query.branch as string | undefined),
    };
    if (query.status) filter.status = query.status;
    if (query.student) filter.student = new Types.ObjectId(String(query.student));
    if (query.date) {
      const day = String(query.date);
      filter.checkInAt = { $gte: new Date(`${day}T00:00:00.000+06:00`), $lte: new Date(`${day}T23:59:59.999+06:00`) };
    }
    const sort = getSort(query as any, ['checkInAt', 'createdAt'], { checkInAt: -1 });
    const [items, total] = await Promise.all([
      this.model.find(filter).sort(sort).skip(skip).limit(limit).populate('student', 'name studentId').lean(),
      this.model.countDocuments(filter),
    ]);
    return paged(items, total, page, limit);
  }

  async checkIn(dto: VisitorDto, user: any) {
    const branch = this.scope.resolveWriteBranch(user, dto.branch);
    const doc = await this.model.create({
      branch: new Types.ObjectId(branch),
      name: dto.name,
      phone: dto.phone,
      identityNumber: dto.identityNumber || '',
      purpose: dto.purpose,
      student: new Types.ObjectId(dto.student),
      checkInAt: new Date(),
      status: 'checkedIn',
      approvedBy: new Types.ObjectId(user.id),
    });
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'VISITOR_CHECKED_IN', module: 'visitors', targetId: String(doc._id), branch, after: { name: doc.name, phone: doc.phone } });
    return doc.toJSON();
  }

  async checkOut(id: string, user: any) {
    const doc = await this.model.findById(id);
    if (!doc) throw new NotFoundException('Visitor পাওয়া যায়নি');
    this.scope.assert(user, doc.branch);
    if (doc.status === 'checkedOut') throw new BadRequestException('Visitor ইতিমধ্যে check-out করেছেন');
    doc.status = 'checkedOut';
    doc.checkOutAt = new Date();
    await doc.save();
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'VISITOR_CHECKED_OUT', module: 'visitors', targetId: id, branch: String(doc.branch) });
    return doc.toJSON();
  }
}

@Controller('visitors')
export class VisitorsController {
  constructor(private readonly service: VisitorsService) {}

  @Get() @Permissions('visitors.read')
  list(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.list(query, user);
  }

  @Post('check-in') @Permissions('visitors.manage')
  checkIn(@Body() dto: VisitorDto, @CurrentUser() user: any) {
    return this.service.checkIn(dto, user);
  }

  @Patch(':id/check-out') @Permissions('visitors.manage')
  checkOut(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.checkOut(id, user);
  }
}

@Module({
  imports: [MongooseModule.forFeature([{ name: Visitor.name, schema: VisitorSchema }])],
  controllers: [VisitorsController],
  providers: [VisitorsService],
  exports: [VisitorsService, MongooseModule],
})
export class VisitorsModule {}
