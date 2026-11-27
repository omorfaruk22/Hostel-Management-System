import { Module, Controller, Get, Post, Patch, Param, Body, Query, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { MongooseModule, InjectModel, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Model, Types } from 'mongoose';
import { IsDateString, IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { baseSchemaOptions } from '../../common/utils/money';
import { getPagination, paged, getSort } from '../../common/pagination';
import { Permissions, CurrentUser } from '../../common/decorators';
import { BranchScopeService } from '../../common/branch-scope.service';
import { AuditService } from '../../common/audit.service';
import { Notification, NotificationSchema } from '../notifications/notification.schema';
import { Student, StudentSchema } from '../students/students.module';

export type OutpassDocument = HydratedDocument<Outpass>;

@Schema({ ...baseSchemaOptions, collection: 'outpasses' })
export class Outpass {
  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true, index: true })
  branch: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Student', required: true, index: true })
  student: Types.ObjectId;

  @Prop({ required: true })
  destination: string;

  @Prop({ required: true })
  reason: string;

  @Prop({ required: true })
  departureAt: Date;

  @Prop({ required: true })
  expectedReturnAt: Date;

  @Prop()
  actualReturnAt?: Date;

  @Prop({ required: true, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true })
  status: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  approvedBy?: Types.ObjectId;

  @Prop({ default: '' })
  reviewNote: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  createdBy?: Types.ObjectId;
}
export const OutpassSchema = SchemaFactory.createForClass(Outpass);
OutpassSchema.index({ branch: 1, status: 1 });

class CreateOutpassDto {
  @IsString() @IsNotEmpty() destination: string;
  @IsString() @IsNotEmpty() reason: string;
  @IsDateString() departureAt: string;
  @IsDateString() expectedReturnAt: string;
  @IsOptional() @IsString() student?: string; // staff may create for a student
  @IsOptional() @IsString() branch?: string;
}
class ReviewOutpassDto {
  @IsIn(['approved', 'rejected']) status: 'approved' | 'rejected';
  @IsOptional() @IsString() reviewNote?: string;
}
class RecordReturnDto {
  @IsOptional() @IsDateString() actualReturnAt?: string;
  @IsOptional() @IsString() note?: string;
}

export class OutpassService {
  constructor(
    @InjectModel(Outpass.name) private readonly model: Model<Outpass>,
    @InjectModel(Notification.name) private readonly notifications: Model<Notification>,
    @InjectModel(Student.name) private readonly students: Model<Student>,
    private readonly scope: BranchScopeService,
    private readonly audit: AuditService,
  ) {}

  private async resolveStudent(user: any, dto: CreateOutpassDto) {
    if (user.roleSlug === 'student') {
      if (!user.linkedStudent) throw new ForbiddenException('student profile যুক্ত নেই');
      return user.linkedStudent;
    }
    if (!dto.student) throw new BadRequestException('student উল্লেখ করুন');
    const st = await this.students.findById(dto.student).select('branch').lean();
    if (!st) throw new NotFoundException('Student পাওয়া যায়নি');
    this.scope.assert(user, st.branch);
    return dto.student;
  }

  async create(dto: CreateOutpassDto, user: any) {
    if (new Date(dto.expectedReturnAt) <= new Date(dto.departureAt)) throw new BadRequestException('ফেরার সময় যাত্রার পর হতে হবে');
    const studentId = await this.resolveStudent(user, dto);
    const st = await this.students.findById(studentId).select('branch').lean();
    if (!st) throw new NotFoundException('Student পাওয়া যায়নি');
    const doc = await this.model.create({
      branch: st.branch,
      student: new Types.ObjectId(studentId),
      destination: dto.destination,
      reason: dto.reason,
      departureAt: new Date(dto.departureAt),
      expectedReturnAt: new Date(dto.expectedReturnAt),
      status: 'pending',
      createdBy: new Types.ObjectId(user.id),
    });
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'OUTPASS_REQUESTED', module: 'outpass', targetId: String(doc._id), branch: String(st.branch) });
    return doc.toJSON();
  }

  async list(query: Record<string, unknown>, user: any) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = {};
    if (user.roleSlug === 'student') {
      if (!user.linkedStudent) return paged([], 0, page, limit);
      filter.student = new Types.ObjectId(String(user.linkedStudent));
    } else {
      Object.assign(filter, this.scope.filter(user, query.branch as string | undefined));
      if (query.student) filter.student = new Types.ObjectId(String(query.student));
    }
    if (query.status) filter.status = query.status;
    const sort = getSort(query as any, ['createdAt', 'departureAt', 'expectedReturnAt'], { createdAt: -1 });
    const [items, total] = await Promise.all([
      this.model.find(filter).sort(sort).skip(skip).limit(limit).populate('student', 'name studentId phone').lean(),
      this.model.countDocuments(filter),
    ]);
    const now = Date.now();
    const withLate = items.map((o: any) => ({
      ...o,
      isLate: o.status === 'approved' && !o.actualReturnAt && new Date(o.expectedReturnAt).getTime() < now,
    }));
    return paged(withLate, total, page, limit);
  }

  async review(id: string, dto: ReviewOutpassDto, user: any) {
    const doc = await this.model.findById(id);
    if (!doc) throw new NotFoundException('Outpass পাওয়া যায়নি');
    this.scope.assert(user, doc.branch);
    if (doc.status !== 'pending') throw new BadRequestException('এই outpass আগেই review হয়েছে');
    doc.status = dto.status;
    doc.reviewNote = dto.reviewNote || '';
    doc.approvedBy = new Types.ObjectId(user.id);
    await doc.save();
    if (doc.createdBy) {
      await this.notifications.create({
        recipient: doc.createdBy,
        title: dto.status === 'approved' ? 'Outpass অনুমোদিত হয়েছে' : 'Outpass প্রত্যাখ্যাত হয়েছে',
        body: `${doc.destination} — ${dto.reviewNote || ''}`.trim(),
        type: 'outpass',
        link: '/student/outpasses',
        branch: doc.branch,
      }).catch(() => undefined);
    }
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: `OUTPASS_${dto.status.toUpperCase()}`, module: 'outpass', targetId: id, branch: String(doc.branch) });
    return doc.toJSON();
  }

  async recordReturn(id: string, dto: RecordReturnDto, user: any) {
    const doc = await this.model.findById(id);
    if (!doc) throw new NotFoundException('Outpass পাওয়া যায়নি');
    this.scope.assert(user, doc.branch);
    if (doc.status !== 'approved') throw new BadRequestException('শুধুমাত্র approved outpass-এর return রেকর্ড করা যায়');
    doc.actualReturnAt = dto.actualReturnAt ? new Date(dto.actualReturnAt) : new Date();
    if (dto.note) doc.reviewNote = [doc.reviewNote, dto.note].filter(Boolean).join(' | ');
    await doc.save();
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'OUTPASS_RETURNED', module: 'outpass', targetId: id, branch: String(doc.branch) });
    return doc.toJSON();
  }
}

@Controller('outpasses')
export class OutpassController {
  constructor(private readonly service: OutpassService) {}

  @Get()
  list(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.list(query, user);
  }

  @Post()
  create(@Body() dto: CreateOutpassDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Patch(':id/review') @Permissions('outpass.approve')
  review(@Param('id') id: string, @Body() dto: ReviewOutpassDto, @CurrentUser() user: any) {
    return this.service.review(id, dto, user);
  }

  @Patch(':id/return') @Permissions('outpass.approve')
  recordReturn(@Param('id') id: string, @Body() dto: RecordReturnDto, @CurrentUser() user: any) {
    return this.service.recordReturn(id, dto, user);
  }
}

@Module({
  imports: [MongooseModule.forFeature([
    { name: Outpass.name, schema: OutpassSchema },
    { name: Notification.name, schema: NotificationSchema },
    { name: Student.name, schema: StudentSchema },
  ])],
  controllers: [OutpassController],
  providers: [OutpassService],
  exports: [OutpassService, MongooseModule],
})
export class OutpassModule {}
