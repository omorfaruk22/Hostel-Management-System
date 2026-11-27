import { Module, Controller, Get, Post, Body, Query, NotFoundException, BadRequestException } from '@nestjs/common';
import { MongooseModule, InjectModel, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Model, Types } from 'mongoose';
import { IsArray, IsEnum, IsNotEmpty, IsOptional, IsString, Matches, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { baseSchemaOptions } from '../../common/utils/money';
import { getPagination, paged, getSort } from '../../common/pagination';
import { Permissions, CurrentUser } from '../../common/decorators';
import { BranchScopeService } from '../../common/branch-scope.service';
import { AuditService } from '../../common/audit.service';
import { Student, StudentSchema } from '../students/students.module';
import { Staff, StaffSchema } from '../staff/staff.module';

export type AttendanceDocument = HydratedDocument<Attendance>;
const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

@Schema({ ...baseSchemaOptions, collection: 'attendance' })
export class Attendance {
  @Prop({ type: Types.ObjectId, ref: 'Branch', index: true })
  branch?: Types.ObjectId;

  @Prop({ required: true, enum: ['student', 'staff'], index: true })
  personType: string;

  @Prop({ type: Types.ObjectId, required: true, index: true })
  person: Types.ObjectId;

  @Prop({ required: true, match: DATE_RE, index: true })
  date: string; // YYYY-MM-DD (local calendar day)

  @Prop({ required: true, enum: ['present', 'absent', 'late', 'leave'], default: 'present', index: true })
  status: string;

  @Prop({ default: '' })
  note: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  markedBy?: Types.ObjectId;
}
export const AttendanceSchema = SchemaFactory.createForClass(Attendance);
AttendanceSchema.index({ personType: 1, person: 1, date: 1 }, { unique: true });
AttendanceSchema.index({ branch: 1, date: 1, personType: 1 });

class AttendanceRecordDto {
  @IsString() @IsNotEmpty() person: string;
  @IsEnum(['present', 'absent', 'late', 'leave']) status: string;
  @IsOptional() @IsString() note?: string;
}
class BulkAttendanceDto {
  @IsString() @IsNotEmpty() branch: string;
  @IsEnum(['student', 'staff']) personType: string;
  @IsString() @Matches(DATE_RE, { message: 'date অবশ্যই YYYY-MM-DD ফরম্যাটে দিন' }) date: string;
  @IsArray() @ValidateNested({ each: true }) @Type(() => AttendanceRecordDto) records: AttendanceRecordDto[];
}

export class AttendanceService {
  constructor(
    @InjectModel(Attendance.name) private readonly model: Model<Attendance>,
    @InjectModel(Student.name) private readonly students: Model<Student>,
    @InjectModel(Staff.name) private readonly staff: Model<Staff>,
    private readonly scope: BranchScopeService,
    private readonly audit: AuditService,
  ) {}

  async bulkMark(dto: BulkAttendanceDto, user: any) {
    this.scope.assert(user, dto.branch);
    if (!dto.records?.length) throw new BadRequestException('কমপক্ষে একটি রেকর্ড দিন');
    const branchId = new Types.ObjectId(dto.branch);
    const ops = dto.records.map((r) => ({
      updateOne: {
        filter: { personType: dto.personType, person: new Types.ObjectId(r.person), date: dto.date },
        update: { $set: { status: r.status, note: r.note || '', branch: branchId, markedBy: new Types.ObjectId(user.id) } },
        upsert: true,
      },
    }));
    const result = await this.model.bulkWrite(ops as any[], { ordered: false });
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'ATTENDANCE_MARKED', module: 'attendance', branch: dto.branch, after: { date: dto.date, personType: dto.personType, count: dto.records.length } });
    return { date: dto.date, personType: dto.personType, matched: result.matchedCount, upserted: result.upsertedCount, modified: result.modifiedCount };
  }

  async list(query: Record<string, unknown>, user: any) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = { ...this.scope.filter(user, query.branch as string | undefined) };
    if (query.date) filter.date = String(query.date);
    if (query.month && !query.date) {
      const month = String(query.month);
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new BadRequestException('month অবশ্যই YYYY-MM');
      filter.date = { $regex: `^${month}-` } as any;
    }
    if (query.personType) filter.personType = query.personType;
    if (query.person) filter.person = new Types.ObjectId(String(query.person));
    if (query.status) filter.status = query.status;
    const sort = getSort(query as any, ['date', 'createdAt'], { date: -1 });
    const [items, total] = await Promise.all([
      this.model.find(filter).sort(sort).skip(skip).limit(limit).lean(),
      this.model.countDocuments(filter),
    ]);
    // Resolve names in bulk (avoids populate on refPath complexity)
    const studentIds = items.filter((i: any) => i.personType === 'student').map((i: any) => i.person);
    const staffIds = items.filter((i: any) => i.personType === 'staff').map((i: any) => i.person);
    const [studentDocs, staffDocs] = await Promise.all([
      studentIds.length ? this.students.find({ _id: { $in: studentIds } }).select('name studentId').lean() : [],
      staffIds.length ? this.staff.find({ _id: { $in: staffIds } }).select('name employeeId').lean() : [],
    ]);
    const nameMap = new Map<string, any>();
    for (const s of studentDocs as any[]) nameMap.set(String(s._id), { name: s.name, code: s.studentId });
    for (const s of staffDocs as any[]) nameMap.set(String(s._id), { name: s.name, code: s.employeeId });
    const withNames = items.map((i: any) => ({ ...i, personName: nameMap.get(String(i.person))?.name ?? 'অজানা', personCode: nameMap.get(String(i.person))?.code }));
    return paged(withNames, total, page, limit);
  }

  async monthlyReport(query: Record<string, unknown>, user: any) {
    const month = String(query.month || new Date().toISOString().slice(0, 7));
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new BadRequestException('month অবশ্যই YYYY-MM');
    const filter: Record<string, unknown> = { ...this.scope.filter(user, query.branch as string | undefined), date: { $regex: `^${month}-` } };
    if (query.personType) filter.personType = query.personType;
    const rows = await this.model.aggregate([
      { $match: filter },
      { $group: { _id: { personType: '$personType', person: '$person' }, present: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } }, absent: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } }, late: { $sum: { $cond: [{ $eq: ['$status', 'late'] }, 1, 0] } }, leave: { $sum: { $cond: [{ $eq: ['$status', 'leave'] }, 1, 0] } }, total: { $sum: 1 } } },
      { $sort: { present: -1 } },
    ]);
    const studentIds = rows.filter((r: any) => r._id.personType === 'student').map((r: any) => r._id.person);
    const staffIds = rows.filter((r: any) => r._id.personType === 'staff').map((r: any) => r._id.person);
    const [studentDocs, staffDocs] = await Promise.all([
      studentIds.length ? this.students.find({ _id: { $in: studentIds } }).select('name studentId').lean() : [],
      staffIds.length ? this.staff.find({ _id: { $in: staffIds } }).select('name employeeId').lean() : [],
    ]);
    const nameMap = new Map<string, any>();
    for (const s of studentDocs as any[]) nameMap.set(String(s._id), { name: s.name, code: s.studentId });
    for (const s of staffDocs as any[]) nameMap.set(String(s._id), { name: s.name, code: s.employeeId });
    return rows.map((r: any) => ({ personType: r._id.personType, person: r._id.person, name: nameMap.get(String(r._id.person))?.name ?? 'অজানা', code: nameMap.get(String(r._id.person))?.code, present: r.present, absent: r.absent, late: r.late, leave: r.leave, total: r.total }));
  }
}

@Controller('attendance')
export class AttendanceController {
  constructor(private readonly service: AttendanceService) {}

  @Get() @Permissions('attendance.read')
  list(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.list(query, user);
  }

  @Get('report') @Permissions('attendance.read')
  report(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.monthlyReport(query, user);
  }

  @Post('bulk') @Permissions('attendance.manage')
  bulk(@Body() dto: BulkAttendanceDto, @CurrentUser() user: any) {
    return this.service.bulkMark(dto, user);
  }
}

@Module({
  imports: [MongooseModule.forFeature([
    { name: Attendance.name, schema: AttendanceSchema },
    { name: Student.name, schema: StudentSchema },
    { name: Staff.name, schema: StaffSchema },
  ])],
  controllers: [AttendanceController],
  providers: [AttendanceService],
  exports: [AttendanceService, MongooseModule],
})
export class AttendanceModule {}
