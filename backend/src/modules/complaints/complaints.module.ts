import { Module, Controller, Get, Post, Patch, Param, Body, Query, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { MongooseModule, InjectModel, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Model, Types } from 'mongoose';
import { IsArray, IsEnum, IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { baseSchemaOptions } from '../../common/utils/money';
import { getPagination, paged, searchFilter, getSort } from '../../common/pagination';
import { Permissions, CurrentUser } from '../../common/decorators';
import { BranchScopeService } from '../../common/branch-scope.service';
import { AuditService } from '../../common/audit.service';
import { Notification, NotificationSchema } from '../notifications/notification.schema';
import { Student, StudentSchema } from '../students/students.module';

export type ComplaintDocument = HydratedDocument<Complaint>;
export const COMPLAINT_CATEGORIES = ['room', 'electricity', 'water', 'internet', 'food', 'security', 'other'] as const;

@Schema({ ...baseSchemaOptions, collection: 'complaints' })
export class Complaint {
  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true, index: true })
  branch: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Student', index: true })
  student?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'User', index: true })
  createdBy?: Types.ObjectId;

  @Prop({ required: true, enum: COMPLAINT_CATEGORIES, index: true })
  category: string;

  @Prop({ required: true, enum: ['low', 'medium', 'high', 'urgent'], default: 'medium', index: true })
  priority: string;

  @Prop({ required: true, trim: true })
  title: string;

  @Prop({ required: true })
  description: string;

  @Prop({ required: true, enum: ['open', 'in-progress', 'resolved', 'closed'], default: 'open', index: true })
  status: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  assignedTo?: Types.ObjectId;

  @Prop({ default: '' })
  resolutionNote: string;

  @Prop({ type: [String], default: [] })
  attachments: string[];

  @Prop({ type: [Object], default: [] })
  history: { status: string; note: string; by?: string; at: Date }[];
}
export const ComplaintSchema = SchemaFactory.createForClass(Complaint);
ComplaintSchema.index({ branch: 1, status: 1 });

class CreateComplaintDto {
  @IsOptional() @IsString() branch?: string;
  @IsOptional() @IsString() student?: string;
  @IsEnum(COMPLAINT_CATEGORIES) category: string;
  @IsOptional() @IsEnum(['low', 'medium', 'high', 'urgent']) priority?: string;
  @IsString() @IsNotEmpty() title: string;
  @IsString() @IsNotEmpty() description: string;
  @IsOptional() @IsArray() @IsString({ each: true }) attachments?: string[];
}
class UpdateComplaintDto {
  @IsOptional() @IsEnum(['low', 'medium', 'high', 'urgent']) priority?: string;
  @IsOptional() @IsEnum(['open', 'in-progress', 'resolved', 'closed']) status?: string;
  @IsOptional() @IsString() assignedTo?: string;
  @IsOptional() @IsString() resolutionNote?: string;
}

export class ComplaintsService {
  constructor(
    @InjectModel(Complaint.name) private readonly model: Model<Complaint>,
    @InjectModel(Notification.name) private readonly notifications: Model<Notification>,
    @InjectModel(Student.name) private readonly students: Model<Student>,
    private readonly scope: BranchScopeService,
    private readonly audit: AuditService,
  ) {}

  private async resolveContext(user: any, dto?: CreateComplaintDto) {
    if (user.roleSlug === 'student') {
      if (!user.linkedStudent) throw new ForbiddenException('student profile যুক্ত নেই');
      const st = await this.students.findById(user.linkedStudent).select('branch').lean();
      if (!st) throw new NotFoundException('Student পাওয়া যায়নি');
      return { student: String(user.linkedStudent), branch: String(st.branch) };
    }
    if (dto) {
      const branchId = dto.branch ? this.scope.resolveWriteBranch(user, dto.branch) : (dto.student ? String((await this.students.findById(dto.student).select('branch').lean())?.branch) : undefined);
      if (!branchId) throw new BadRequestException('branch উল্লেখ করুন (অথবা student উল্লেখ করুন)');
      return { student: dto.student, branch: branchId };
    }
    return { student: undefined, branch: undefined };
  }

  async create(dto: CreateComplaintDto, user: any) {
    const { student, branch } = await this.resolveContext(user, dto);
    const doc = await this.model.create({
      branch: new Types.ObjectId(branch!),
      student: student ? new Types.ObjectId(student) : undefined,
      createdBy: new Types.ObjectId(user.id),
      category: dto.category,
      priority: dto.priority || 'medium',
      title: dto.title,
      description: dto.description,
      attachments: dto.attachments || [],
      status: 'open',
      history: [{ status: 'open', note: 'Complaint registered', by: user.email, at: new Date() }],
    });
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'COMPLAINT_CREATED', module: 'complaints', targetId: String(doc._id), branch });
    return doc.toJSON();
  }

  async list(query: Record<string, unknown>, user: any) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = {
      ...searchFilter(query.search as string, ['title', 'description']),
    };
    if (user.roleSlug === 'student') {
      filter.student = user.linkedStudent ? new Types.ObjectId(String(user.linkedStudent)) : new Types.ObjectId('000000000000000000000000');
    } else {
      Object.assign(filter, this.scope.filter(user, query.branch as string | undefined));
    }
    if (query.status) filter.status = query.status;
    if (query.category) filter.category = query.category;
    if (query.priority) filter.priority = query.priority;
    if (query.assignedTo) filter.assignedTo = new Types.ObjectId(String(query.assignedTo));
    const sort = getSort(query as any, ['createdAt', 'priority', 'status'], { createdAt: -1 });
    const [items, total] = await Promise.all([
      this.model.find(filter).sort(sort).skip(skip).limit(limit).populate('student', 'name studentId').populate('assignedTo', 'name email').lean(),
      this.model.countDocuments(filter),
    ]);
    return paged(items, total, page, limit);
  }

  async update(id: string, dto: UpdateComplaintDto, user: any) {
    if (user.roleSlug === 'student') throw new ForbiddenException('Students অভিযোগ সরাসরি আপডেট করতে পারবেন না');
    const doc = await this.model.findById(id);
    if (!doc) throw new NotFoundException('Complaint পাওয়া যায়নি');
    this.scope.assert(user, doc.branch);

    const historyEntry = (status: string, note?: string) => ({ status, note: note || '', by: user.email, at: new Date() });
    if (dto.priority) doc.priority = dto.priority;
    if (dto.assignedTo !== undefined) doc.assignedTo = dto.assignedTo ? new Types.ObjectId(dto.assignedTo) : undefined;
    if (dto.resolutionNote !== undefined) doc.resolutionNote = dto.resolutionNote;
    if (dto.status && dto.status !== doc.status) {
      doc.status = dto.status;
      doc.history.push(historyEntry(dto.status, dto.resolutionNote));
    } else if (dto.resolutionNote) {
      doc.history.push(historyEntry(doc.status, dto.resolutionNote));
    }
    await doc.save();

    // Notify complaint author when something changes
    if (doc.createdBy && String(doc.createdBy) !== user.id && (dto.status || dto.resolutionNote)) {
      await this.notifications.create({
        recipient: doc.createdBy,
        title: 'আপনার অভিযোগের আপডেট',
        body: `"${doc.title}" — বর্তমান অবস্থা: ${doc.status}${dto.resolutionNote ? ' — ' + dto.resolutionNote : ''}`,
        type: 'complaint',
        link: '/student/complaints',
        branch: doc.branch,
      }).catch(() => undefined);
    }
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'COMPLAINT_UPDATED', module: 'complaints', targetId: id, branch: String(doc.branch), after: dto });
    return doc.toJSON();
  }
}

@Controller('complaints')
export class ComplaintsController {
  constructor(private readonly service: ComplaintsService) {}

  @Get()
  list(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.list(query, user);
  }

  @Post() @Permissions('complaints.create')
  create(@Body() dto: CreateComplaintDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Patch(':id') @Permissions('complaints.update')
  update(@Param('id') id: string, @Body() dto: UpdateComplaintDto, @CurrentUser() user: any) {
    return this.service.update(id, dto, user);
  }
}

@Module({
  imports: [MongooseModule.forFeature([
    { name: Complaint.name, schema: ComplaintSchema },
    { name: Notification.name, schema: NotificationSchema },
    { name: Student.name, schema: StudentSchema },
  ])],
  controllers: [ComplaintsController],
  providers: [ComplaintsService],
  exports: [ComplaintsService, MongooseModule],
})
export class ComplaintsModule {}
