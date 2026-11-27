import { Module, Controller, Get, Query } from '@nestjs/common';
import { MongooseModule, InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Permissions, CurrentUser } from '../../common/decorators';
import { BranchScopeService } from '../../common/branch-scope.service';
import { Branch, BranchSchema } from '../branches/branches.module';
import { Student, StudentSchema } from '../students/students.module';
import { Staff, StaffSchema } from '../staff/staff.module';
import { Building, Room, Bed, BuildingSchema, RoomSchema, BedSchema } from '../infrastructure/schemas';
import { Invoice, InvoiceSchema } from '../invoices/invoices.module';
import { Payment, PaymentSchema } from '../payments/payments.module';
import { Transaction, TransactionSchema } from '../accounting/accounting.module';
import { Attendance, AttendanceSchema } from '../attendance/attendance.module';
import { LeaveRequest, LeaveSchema } from '../leave/leave.module';
import { Complaint, ComplaintSchema } from '../complaints/complaints.module';
import { AuditLog, AuditLogSchema } from '../../common/audit.schema';

export class DashboardService {
  constructor(
    @InjectModel(Branch.name) private readonly branches: Model<Branch>,
    @InjectModel(Student.name) private readonly students: Model<Student>,
    @InjectModel(Staff.name) private readonly staff: Model<Staff>,
    @InjectModel(Building.name) private readonly buildings: Model<Building>,
    @InjectModel(Room.name) private readonly rooms: Model<Room>,
    @InjectModel(Bed.name) private readonly beds: Model<Bed>,
    @InjectModel(Invoice.name) private readonly invoices: Model<Invoice>,
    @InjectModel(Payment.name) private readonly payments: Model<Payment>,
    @InjectModel(Transaction.name) private readonly transactions: Model<Transaction>,
    @InjectModel(Attendance.name) private readonly attendance: Model<Attendance>,
    @InjectModel(LeaveRequest.name) private readonly leaves: Model<LeaveRequest>,
    @InjectModel(Complaint.name) private readonly complaints: Model<Complaint>,
    @InjectModel(AuditLog.name) private readonly auditLogs: Model<AuditLog>,
    private readonly scope: BranchScopeService,
  ) {}

  async summary(query: Record<string, unknown>, user: any) {
    const branch = query.branch as string | undefined;
    const scoped = this.scope.filter(user, branch) as any;
    const branchFilter = Object.keys(scoped).length ? scoped : {};
    const today = new Date();
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const todayStr = today.toISOString().slice(0, 10);
    const dateFilter = (field: string) => ({ [field]: { $gte: monthStart } });

    const activeBranchFilter = user?.isSuper ? { status: 'active' } : { ...branchFilter, status: 'active' };

    const [
      totalBranches, totalStudents, totalStaff, totalBuildings, totalRooms,
      bedAgg, outstandingAgg, pendingPayments, recentAdmissions, attendanceToday,
      pendingLeaveRequests, pendingComplaints, monthlyIncomeAgg, monthlyExpenseAgg, recentActivities,
    ] = await Promise.all([
      branch ? this.branches.countDocuments({ _id: new Types.ObjectId(branch), status: 'active' }) : this.branches.countDocuments(activeBranchFilter),
      this.students.countDocuments({ ...branchFilter, status: 'active' }),
      this.staff.countDocuments({ ...branchFilter, status: 'active' }),
      this.buildings.countDocuments(branchFilter),
      this.rooms.countDocuments(branchFilter),
      this.beds.aggregate([{ $match: branchFilter }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      this.invoices.aggregate([{ $match: { ...branchFilter, status: { $in: ['unpaid', 'partial'] } } }, { $group: { _id: null, due: { $sum: { $toDouble: '$dueAmount' } }, count: { $sum: 1 } } }]),
      this.payments.countDocuments({ ...branchFilter, status: 'pending' }),
      this.students.find(branchFilter).sort({ createdAt: -1 }).limit(5).select('name studentId admissionDate status branch').populate('branch', 'name code').lean(),
      this.attendance.aggregate([{ $match: { ...branchFilter, date: todayStr } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      this.leaves.countDocuments({ ...branchFilter, status: 'pending' }),
      this.complaints.countDocuments({ ...branchFilter, status: { $in: ['open', 'in-progress'] } }),
      this.transactions.aggregate([{ $match: { ...branchFilter, type: 'income', date: { $gte: monthStart } } }, { $group: { _id: null, sum: { $sum: { $toDouble: '$amount' } } } }]),
      this.transactions.aggregate([{ $match: { ...branchFilter, type: 'expense', date: { $gte: monthStart } } }, { $group: { _id: null, sum: { $sum: { $toDouble: '$amount' } } } }]),
      this.auditLogs.find(branch ? { branch: new Types.ObjectId(branch) } : {}).sort({ createdAt: -1 }).limit(10).select('action module actorLabel createdAt branch').populate('branch', 'name code').lean(),
    ]);

    const bedsBy = Object.fromEntries(bedAgg.map((r: any) => [r._id, r.count]));
    const totalBeds = Object.values(bedsBy).reduce((a: number, b: any) => a + Number(b), 0) as number;
    const occupied = Number(bedsBy.occupied || 0);
    const available = Number(bedsBy.available || 0);
    const occupancyRate = totalBeds ? Math.round((occupied / totalBeds) * 1000) / 10 : 0;
    const attendanceSummary = Object.fromEntries(attendanceToday.map((r: any) => [r._id, r.count]));

    return {
      totals: { branches: totalBranches, students: totalStudents, staff: totalStaff, buildings: totalBuildings, rooms: totalRooms, beds: totalBeds, occupiedBeds: occupied, availableBeds: available, occupancyRate },
      finance: {
        monthlyIncome: monthlyIncomeAgg[0]?.sum ?? 0,
        monthlyExpenses: monthlyExpenseAgg[0]?.sum ?? 0,
        outstandingDues: outstandingAgg[0]?.due ?? 0,
        unpaidInvoices: outstandingAgg[0]?.count ?? 0,
        pendingPayments,
      },
      attendance: { date: todayStr, ...attendanceSummary },
      pendingLeaveRequests,
      pendingComplaints,
      recentAdmissions,
      recentActivities,
    };
  }
}

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly service: DashboardService) {}

  @Get('summary') @Permissions('dashboard.read')
  summary(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.summary(query, user);
  }
}

@Module({
  imports: [MongooseModule.forFeature([
    { name: Branch.name, schema: BranchSchema },
    { name: Student.name, schema: StudentSchema },
    { name: Staff.name, schema: StaffSchema },
    { name: Building.name, schema: BuildingSchema },
    { name: Room.name, schema: RoomSchema },
    { name: Bed.name, schema: BedSchema },
    { name: Invoice.name, schema: InvoiceSchema },
    { name: Payment.name, schema: PaymentSchema },
    { name: Transaction.name, schema: TransactionSchema },
    { name: Attendance.name, schema: AttendanceSchema },
    { name: LeaveRequest.name, schema: LeaveSchema },
    { name: Complaint.name, schema: ComplaintSchema },
    { name: AuditLog.name, schema: AuditLogSchema },
  ])],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
