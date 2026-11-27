import { Module, Controller, Get, Post, Patch, Param, Body, Query, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { MongooseModule, InjectModel, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Model, Types } from 'mongoose';
import { IsDateString, IsEnum, IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { baseSchemaOptions } from '../../common/utils/money';
import { getPagination, paged, getSort } from '../../common/pagination';
import { Permissions, CurrentUser } from '../../common/decorators';
import { BranchScopeService } from '../../common/branch-scope.service';
import { AuditService } from '../../common/audit.service';
import { Notification, NotificationSchema } from '../notifications/notification.schema';
import { Student, StudentSchema } from '../students/students.module';
import { Staff, StaffSchema } from '../staff/staff.module';

export type LeaveDocument = HydratedDocument<LeaveRequest>;

@Schema({ ...baseSchemaOptions, collection: 'leaveRequests' })
export class LeaveRequest {
  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true, index: true })
  branch: Types.ObjectId;

  @Prop({ required: true, enum: ['student', 'staff'], index: true })
  personType: string;

  @Prop({ type: Types.ObjectId, required: true, index: true })
  person: Types.ObjectId;

  @Prop({ required: true })
  startDate: string; // YYYY-MM-DD

  @Prop({ required: true })
  endDate: string; // YYYY-MM-DD

  @Prop({ required: true })
  reason: string;

  @Prop({ required: true, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true })
  status: string;

  @Prop({ default: '' })
  reviewNote: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  reviewedBy?: Types.ObjectId;

  @Prop()
  reviewedAt?: Date;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  createdBy?: Types.ObjectId;
}
export const LeaveSchema = SchemaFactory.createForClass(LeaveRequest);
LeaveSchema.index({ branch: 1, status: 1 });

class CreateLeaveDto {
  @IsOptional() @IsEnum(['student', 'staff']) personType?: string;
  @IsOptional() @IsString() person?: string;
  @IsDateString() startDate: string;
  @IsDateString() endDate: string;
  @IsString() @IsNotEmpty() reason: string;
  @IsOptional() @IsString() branch?: string;
}
class ReviewLeaveDto {
  @IsIn(['approved', 'rejected']) status: 'approved' | 'rejected';
  @IsOptional() @IsString() reviewNote?: string;
}

export class LeaveService {
  constructor(
    @InjectModel(LeaveRequest.name) private readonly model: Model<LeaveRequest>,
    @InjectModel(Notification.name) private readonly notifications: Model<Notification>,
    @InjectModel(Student.name) private readonly students: Model<Student>,
    @InjectModel(Staff.name) private readonly staffModel: Model<Staff>,
    private readonly scope: BranchScopeService,
    private readonly audit: AuditService,
  ) {}

  private resolvePerson(user: any, dto: CreateLeaveDto) {
    if (user.roleSlug === 'student') {
      if (!user.linkedStudent) throw new ForbiddenException('আপনার account-এর সাথে কোনো student profile যুক্ত নেই');
      return { personType: 'student', person: new Types.ObjectId(user.linkedStudent) };
    }
    if (user.roleSlug === 'staff') {
      if (!user.linkedStaff) throw new ForbiddenException('আপনার account-এর সাথে কোনো staff profile যুক্ত নেই');
      return { personType: 'staff', person: new Types.ObjectId(user.linkedStaff) };
    }
    if (!dto.personType || !dto.person) throw new BadRequestException('personType ও person উল্লেখ করুন');
    return { personType: dto.personType, person: new Types.ObjectId(dto.person) };
  }

  async create(dto: CreateLeaveDto, user: any) {
    if (new Date(dto.endDate) < new Date(dto.startDate)) throw new BadRequestException('শেষ তারিখ শুরুর তারিখের আগে হতে পারে না');
    const { personType, person } = this.resolvePerson(user, dto);
    let branch: string | undefined = dto.branch ? this.scope.resolveWriteBranch(user, dto.branch) : undefined;
    if (!branch) {
      if (user.roleSlug === 'student' && user.linkedStudent) {
        const st = await this.students.findById(user.linkedStudent).select('branch').lean();
        branch = st ? String(st.branch) : undefined;
      } else if (user.roleSlug === 'staff' && user.linkedStaff) {
        const st = await this.staffModel.findById(user.linkedStaff).select('branch').lean();
        branch = st ? String(st.branch) : undefined;
      } else if ((user.branches || []).length === 1) {
        branch = String(user.branches[0]);
      }
    }
    if (!branch) throw new BadRequestException('branch উল্লেখ করুন');
    const doc = await this.model.create({
      branch: new Types.ObjectId(branch),
      personType,
      person,
      startDate: dto.startDate,
      endDate: dto.endDate,
      reason: dto.reason,
      status: 'pending',
      createdBy: new Types.ObjectId(user.id),
    });
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'LEAVE_REQUESTED', module: 'leave', targetId: String(doc._id), branch });
    return doc.toJSON();
  }

  async list(query: Record<string, unknown>, user: any) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = {};
    if (user.roleSlug === 'student' || user.roleSlug === 'staff') {
      // Students/staff see only their own requests; the branch filter is implicit.
      const linked = user.roleSlug === 'student' ? user.linkedStudent : user.linkedStaff;
      if (!linked) return paged([], 0, page, limit);
      filter.person = new Types.ObjectId(String(linked));
    } else {
      Object.assign(filter, this.scope.filter(user, query.branch as string | undefined));
      if (query.person) filter.person = new Types.ObjectId(String(query.person));
      if (query.personType) filter.personType = query.personType;
    }
    if (query.status) filter.status = query.status;
    const sort = getSort(query as any, ['createdAt', 'startDate'], { createdAt: -1 });
    const [items, total] = await Promise.all([
      this.model.find(filter).sort(sort).skip(skip).limit(limit).lean(),
      this.model.countDocuments(filter),
    ]);
    return paged(items, total, page, limit);
  }

  async review(id: string, dto: ReviewLeaveDto, user: any) {
    const doc = await this.model.findById(id);
    if (!doc) throw new NotFoundException('Leave request পাওয়া যায়নি');
    this.scope.assert(user, doc.branch);
    if (doc.status !== 'pending') throw new BadRequestException('এই request আগেই review হয়েছে');
    doc.status = dto.status;
    doc.reviewNote = dto.reviewNote || '';
    doc.reviewedBy = new Types.ObjectId(user.id);
    doc.reviewedAt = new Date();
    await doc.save();
    // Notify the requester (best effort)
    if (doc.createdBy) {
      await this.notifications.create({
        recipient: doc.createdBy,
        title: dto.status === 'approved' ? 'ছুটি অনুমোদিত হয়েছে' : 'ছুটির আবেদন প্রত্যাখ্যাত হয়েছে',
        body: `${doc.startDate} থেকে ${doc.endDate} — ${dto.reviewNote || ''}`.trim(),
        type: 'leave',
        link: doc.personType === 'staff' ? '/staff/leave-requests' : '/student/leave-requests',
        branch: doc.branch,
      }).catch(() => undefined);
    }
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: `LEAVE_${dto.status.toUpperCase()}`, module: 'leave', targetId: id, branch: String(doc.branch) });
    return doc.toJSON();
  }
}

@Controller('leave-requests')
export class LeaveController {
  constructor(private readonly service: LeaveService) {}

  @Get()
  list(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.list(query, user);
  }

  @Post()
  create(@Body() dto: CreateLeaveDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Patch(':id/review') @Permissions('leave.approve')
  review(@Param('id') id: string, @Body() dto: ReviewLeaveDto, @CurrentUser() user: any) {
    return this.service.review(id, dto, user);
  }
}

@Module({
  imports: [MongooseModule.forFeature([
    { name: LeaveRequest.name, schema: LeaveSchema },
    { name: Notification.name, schema: NotificationSchema },
    { name: Student.name, schema: StudentSchema },
    { name: Staff.name, schema: StaffSchema },
  ])],
  controllers: [LeaveController],
  providers: [LeaveService],
  exports: [LeaveService, MongooseModule],
})
export class LeaveModule {}
