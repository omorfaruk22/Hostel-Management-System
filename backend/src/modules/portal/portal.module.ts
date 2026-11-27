import { Module, Controller, Get, Param, NotFoundException, ForbiddenException } from '@nestjs/common';
import { MongooseModule, InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { CurrentUser } from '../../common/decorators';
import { BranchScopeService } from '../../common/branch-scope.service';
import { Student, StudentSchema } from '../students/students.module';
import { Guardian, GuardianSchema } from '../guardians/guardians.module';
import { Staff, StaffSchema } from '../staff/staff.module';
import { Invoice, InvoiceSchema } from '../invoices/invoices.module';
import { Payment, PaymentSchema } from '../payments/payments.module';
import { Attendance, AttendanceSchema } from '../attendance/attendance.module';
import { LeaveRequest, LeaveSchema } from '../leave/leave.module';
import { Outpass, OutpassSchema } from '../outpass/outpass.module';
import { Complaint, ComplaintSchema } from '../complaints/complaints.module';
import { Notice, NoticeSchema } from '../notices/notices.module';
import { Allocation, AllocationSchema } from '../allocations/allocation.schema';

const toFloat = (v: any) => (v === null || v === undefined ? 0 : Number(v.toString()));

export class PortalService {
  constructor(
    @InjectModel(Student.name) private readonly students: Model<Student>,
    @InjectModel(Guardian.name) private readonly guardians: Model<Guardian>,
    @InjectModel(Staff.name) private readonly staffModel: Model<Staff>,
    @InjectModel(Invoice.name) private readonly invoices: Model<Invoice>,
    @InjectModel(Payment.name) private readonly payments: Model<Payment>,
    @InjectModel(Attendance.name) private readonly attendance: Model<Attendance>,
    @InjectModel(LeaveRequest.name) private readonly leaves: Model<LeaveRequest>,
    @InjectModel(Outpass.name) private readonly outpasses: Model<Outpass>,
    @InjectModel(Complaint.name) private readonly complaints: Model<Complaint>,
    @InjectModel(Notice.name) private readonly notices: Model<Notice>,
    @InjectModel(Allocation.name) private readonly allocations: Model<Allocation>,
    private readonly scope: BranchScopeService,
  ) {}

  private async studentFor(user: any) {
    if (user?.roleSlug !== 'student' || !user.linkedStudent) throw new ForbiddenException('শুধুমাত্র student portal ব্যবহারকারীদের জন্য');
    const student = await this.students.findById(user.linkedStudent)
      .populate('branch', 'name code type phone email address')
      .populate('currentRoom', 'roomNumber category floor monthlyRent')
      .populate('currentBed', 'bedNumber')
      .lean();
    if (!student) throw new NotFoundException('Student profile পাওয়া যায়নি');
    return student;
  }

  private async guardianFor(user: any) {
    if (user?.roleSlug !== 'guardian' || !user.linkedGuardian) throw new ForbiddenException('শুধুমাত্র guardian portal ব্যবহারকারীদের জন্য');
    const guardian = await this.guardians.findById(user.linkedGuardian).lean();
    if (!guardian) throw new NotFoundException('Guardian profile পাওয়া যায়নি');
    return guardian;
  }

  private async staffFor(user: any) {
    if (user?.roleSlug !== 'staff' || !user.linkedStaff) throw new ForbiddenException('শুধুমাত্র staff portal ব্যবহারকারীদের জন্য');
    const staff = await this.staffModel.findById(user.linkedStaff).populate('branch', 'name code').lean();
    if (!staff) throw new NotFoundException('Staff profile পাওয়া যায়নি');
    return staff;
  }

  async me(user: any) {
    const role = user?.roleSlug;
    if (role === 'student') return { role, studentId: user.linkedStudent ?? null };
    if (role === 'guardian') return { role, guardianId: user.linkedGuardian ?? null };
    if (role === 'staff') return { role, staffId: user.linkedStaff ?? null };
    return { role };
  }

  /* ---------- Student portal ---------- */
  async studentOverview(user: any) {
    const student: any = await this.studentFor(user);
    const studentId = new Types.ObjectId(String(student._id));
    const monthPrefix = new Date().toISOString().slice(0, 7);
    const [dueAgg, attendanceAgg, pendingLeaves, openComplaints, invoices, payments, notices] = await Promise.all([
      this.invoices.aggregate([{ $match: { student: studentId, status: { $in: ['unpaid', 'partial'] } } }, { $group: { _id: null, due: { $sum: { $toDouble: '$dueAmount' } }, count: { $sum: 1 } } }]),
      this.attendance.aggregate([{ $match: { personType: 'student', person: studentId, date: { $regex: `^${monthPrefix}-` } } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      this.leaves.countDocuments({ personType: 'student', person: studentId, status: 'pending' }),
      this.complaints.countDocuments({ student: studentId, status: { $in: ['open', 'in-progress'] } }),
      this.invoices.find({ student: studentId }).sort({ issuedAt: -1 }).limit(5).lean(),
      this.payments.find({ student: studentId }).sort({ paidAt: -1 }).limit(5).lean(),
      this.notices.find({ status: 'published', audience: { $in: ['all', 'students', 'branch'] }, $or: [{ branch: student.branch?._id ?? student.branch }, { branch: { $exists: false } }] }).sort({ publishedAt: -1 }).limit(5).lean(),
    ]);
    const attendance = Object.fromEntries(attendanceAgg.map((r: any) => [r._id, r.count]));
    return {
      student,
      dues: { total: dueAgg[0]?.due ?? 0, invoiceCount: dueAgg[0]?.count ?? 0 },
      attendanceThisMonth: attendance,
      pendingLeaves,
      openComplaints,
      recentInvoices: invoices,
      recentPayments: payments,
      latestNotices: notices,
    };
  }

  studentInvoices(user: any) {
    return this.studentFor(user).then((s: any) =>
      this.invoices.find({ student: s._id }).sort({ issuedAt: -1 }).limit(50).lean(),
    );
  }

  studentPayments(user: any) {
    return this.studentFor(user).then((s: any) =>
      this.payments.find({ student: s._id }).sort({ paidAt: -1 }).limit(50).lean(),
    );
  }

  studentAttendance(user: any) {
    return this.studentFor(user).then((s: any) =>
      this.attendance.find({ personType: 'student', person: s._id }).sort({ date: -1 }).limit(60).lean(),
    );
  }

  studentMyAllocations(user: any) {
    return this.studentFor(user).then((s: any) =>
      this.allocations.find({ student: s._id }).sort({ checkInDate: -1 }).populate('room', 'roomNumber category').populate('bed', 'bedNumber').lean(),
    );
  }

  /* ---------- Guardian portal ---------- */
  async guardianOverview(user: any) {
    const guardian: any = await this.guardianFor(user);
    const childIds = (guardian.students || []).map((id: any) => new Types.ObjectId(String(id)));
    const [children, dues] = await Promise.all([
      this.students.find({ _id: { $in: childIds } }).select('name studentId gender status currentRoom currentBed branch').populate('currentRoom', 'roomNumber').populate('branch', 'name code').lean(),
      this.invoices.aggregate([{ $match: { student: { $in: childIds }, status: { $in: ['unpaid', 'partial'] } } }, { $group: { _id: '$student', due: { $sum: { $toDouble: '$dueAmount' } }, count: { $sum: 1 } } }]),
    ]);
    const dueMap = new Map(dues.map((d: any) => [String(d._id), d]));
    const childrenWithDues = children.map((c: any) => ({ ...c, outstandingDue: dueMap.get(String(c._id))?.due ?? 0, dueInvoices: dueMap.get(String(c._id))?.count ?? 0 }));
    return {
      guardian: { _id: guardian._id, name: guardian.name, relation: guardian.relation, phone: guardian.phone, email: guardian.email },
      children: childrenWithDues,
      totalOutstanding: childrenWithDues.reduce((acc: number, c: any) => acc + Number(c.outstandingDue || 0), 0),
    };
  }

  async guardianChildSummary(user: any, studentId: string) {
    const guardian: any = await this.guardianFor(user);
    const linked = (guardian.students || []).map(String);
    if (!linked.includes(studentId)) throw new ForbiddenException('এই student আপনার সাথে লিঙ্কড নয়');
    const student: any = await this.students.findById(studentId)
      .populate('branch', 'name code').populate('currentRoom', 'roomNumber category').populate('currentBed', 'bedNumber').lean();
    if (!student) throw new NotFoundException('Student পাওয়া যায়নি');
    const sid = new Types.ObjectId(studentId);
    const [invoices, payments, attendanceAgg] = await Promise.all([
      this.invoices.find({ student: sid }).sort({ issuedAt: -1 }).limit(12).lean(),
      this.payments.find({ student: sid }).sort({ paidAt: -1 }).limit(12).lean(),
      this.attendance.aggregate([{ $match: { personType: 'student', person: sid } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    ]);
    return { student, invoices, payments, attendance: Object.fromEntries(attendanceAgg.map((r: any) => [r._id, r.count])) };
  }

  guardianNotices() {
    return this.notices.find({ status: 'published', audience: { $in: ['all', 'guardians'] } }).sort({ publishedAt: -1 }).limit(20).lean();
  }

  /* ---------- Staff portal ---------- */
  async staffOverview(user: any) {
    const staff: any = await this.staffFor(user);
    const staffId = new Types.ObjectId(String(staff._id));
    const monthPrefix = new Date().toISOString().slice(0, 7);
    const [attendanceAgg, pendingLeaves, notices] = await Promise.all([
      this.attendance.aggregate([{ $match: { personType: 'staff', person: staffId, date: { $regex: `^${monthPrefix}-` } } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      this.leaves.countDocuments({ personType: 'staff', person: staffId, status: 'pending' }),
      this.notices.find({ status: 'published', audience: { $in: ['all', 'staff', 'branch'] }, $or: [{ branch: staff.branch?._id ?? staff.branch }, { branch: { $exists: false } }] }).sort({ publishedAt: -1 }).limit(5).lean(),
    ]);
    return {
      staff,
      attendanceThisMonth: Object.fromEntries(attendanceAgg.map((r: any) => [r._id, r.count])),
      pendingLeaves,
      latestNotices: notices,
    };
  }

  staffAttendance(user: any) {
    return this.staffFor(user).then((s: any) =>
      this.attendance.find({ personType: 'staff', person: s._id }).sort({ date: -1 }).limit(60).lean(),
    );
  }

  staffNotices() {
    return this.notices.find({ status: 'published', audience: { $in: ['all', 'staff'] } }).sort({ publishedAt: -1 }).limit(20).lean();
  }
}

@Controller('portal')
export class PortalController {
  constructor(private readonly service: PortalService) {}

  @Get('me')
  me(@CurrentUser() user: any) {
    return this.service.me(user);
  }

  /* Student */
  @Get('student/overview') studentOverview(@CurrentUser() user: any) { return this.service.studentOverview(user); }
  @Get('student/invoices') studentInvoices(@CurrentUser() user: any) { return this.service.studentInvoices(user); }
  @Get('student/payments') studentPayments(@CurrentUser() user: any) { return this.service.studentPayments(user); }
  @Get('student/attendance') studentAttendance(@CurrentUser() user: any) { return this.service.studentAttendance(user); }
  @Get('student/allocations') studentAllocations(@CurrentUser() user: any) { return this.service.studentMyAllocations(user); }

  /* Guardian */
  @Get('guardian/overview') guardianOverview(@CurrentUser() user: any) { return this.service.guardianOverview(user); }
  @Get('guardian/child/:studentId') guardianChild(@CurrentUser() user: any, @Param('studentId') studentId: string) { return this.service.guardianChildSummary(user, studentId); }
  @Get('guardian/notices') guardianNotices() { return this.service.guardianNotices(); }

  /* Staff */
  @Get('staff/overview') staffOverview(@CurrentUser() user: any) { return this.service.staffOverview(user); }
  @Get('staff/attendance') staffAttendance(@CurrentUser() user: any) { return this.service.staffAttendance(user); }
  @Get('staff/notices') staffNotices() { return this.service.staffNotices(); }
}

@Module({
  imports: [MongooseModule.forFeature([
    { name: Student.name, schema: StudentSchema },
    { name: Guardian.name, schema: GuardianSchema },
    { name: Staff.name, schema: StaffSchema },
    { name: Invoice.name, schema: InvoiceSchema },
    { name: Payment.name, schema: PaymentSchema },
    { name: Attendance.name, schema: AttendanceSchema },
    { name: LeaveRequest.name, schema: LeaveSchema },
    { name: Outpass.name, schema: OutpassSchema },
    { name: Complaint.name, schema: ComplaintSchema },
    { name: Notice.name, schema: NoticeSchema },
    { name: Allocation.name, schema: AllocationSchema },
  ])],
  controllers: [PortalController],
  providers: [PortalService],
})
export class PortalModule {}
