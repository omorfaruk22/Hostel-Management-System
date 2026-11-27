import { Module, Controller, Get, Param, Query, BadRequestException } from '@nestjs/common';
import { MongooseModule, InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Permissions, CurrentUser } from '../../common/decorators';
import { BranchScopeService } from '../../common/branch-scope.service';
import { Bed, Room, BedSchema, RoomSchema } from '../infrastructure/schemas';
import { Student, StudentSchema } from '../students/students.module';
import { Invoice, InvoiceSchema } from '../invoices/invoices.module';
import { Payment, PaymentSchema } from '../payments/payments.module';
import { Transaction, Expense, TransactionSchema, ExpenseSchema } from '../accounting/accounting.module';
import { Attendance, AttendanceSchema } from '../attendance/attendance.module';
import { Admission, AdmissionSchema } from '../admissions/admissions.module';
import { LeaveRequest, LeaveSchema } from '../leave/leave.module';
import { Complaint, ComplaintSchema } from '../complaints/complaints.module';
import { Payroll, PayrollSchema } from '../payroll/payroll.module';
import { Product, ProductSchema } from '../inventory/inventory.module';
import { Branch, BranchSchema } from '../branches/branches.module';
import { Staff, StaffSchema } from '../staff/staff.module';

const REPORT_TYPES = ['occupancy', 'dues', 'payments', 'income-expense', 'profit-loss', 'attendance', 'admissions', 'students', 'inventory', 'expenses', 'branch-comparison', 'leave', 'complaints', 'payroll'] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

export class ReportsService {
  constructor(
    @InjectModel(Bed.name) private readonly beds: Model<Bed>,
    @InjectModel(Room.name) private readonly rooms: Model<Room>,
    @InjectModel(Student.name) private readonly students: Model<Student>,
    @InjectModel(Invoice.name) private readonly invoices: Model<Invoice>,
    @InjectModel(Payment.name) private readonly payments: Model<Payment>,
    @InjectModel(Transaction.name) private readonly transactions: Model<Transaction>,
    @InjectModel(Expense.name) private readonly expenses: Model<Expense>,
    @InjectModel(Attendance.name) private readonly attendance: Model<Attendance>,
    @InjectModel(Admission.name) private readonly admissions: Model<Admission>,
    @InjectModel(LeaveRequest.name) private readonly leaves: Model<LeaveRequest>,
    @InjectModel(Complaint.name) private readonly complaints: Model<Complaint>,
    @InjectModel(Payroll.name) private readonly payroll: Model<Payroll>,
    @InjectModel(Product.name) private readonly products: Model<Product>,
    @InjectModel(Branch.name) private readonly branches: Model<Branch>,
    @InjectModel(Staff.name) private readonly staff: Model<Staff>,
    private readonly scope: BranchScopeService,
  ) {}

  private branchMatch(user: any, branch?: string) {
    return this.scope.filter(user, branch, 'branch') as any;
  }

  private dateRange(query: Record<string, unknown>) {
    const from = query.from ? new Date(String(query.from)) : new Date(Date.now() - 30 * 86400000);
    const to = query.to ? new Date(String(query.to) + 'T23:59:59.999Z') : new Date();
    return { from, to };
  }

  async run(type: ReportType, query: Record<string, unknown>, user: any) {
    const branch = query.branch as string | undefined;
    const scopeFilter = this.branchMatch(user, branch);
    const { from, to } = this.dateRange(query);
    const month = query.month ? String(query.month) : undefined;

    switch (type) {
      case 'occupancy': {
        const [bedStats, roomStats, perBranch] = await Promise.all([
          this.beds.aggregate([{ $match: scopeFilter }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
          this.rooms.aggregate([{ $match: scopeFilter }, { $group: { _id: '$category', count: { $sum: 1 } } }]),
          this.beds.aggregate([
            { $match: scopeFilter },
            { $group: { _id: '$branch', total: { $sum: 1 }, occupied: { $sum: { $cond: [{ $eq: ['$status', 'occupied'] }, 1, 0] } } } },
            { $lookup: { from: 'branches', localField: '_id', foreignField: '_id', as: 'branch' } },
            { $unwind: { path: '$branch', preserveNullAndEmptyArrays: true } },
            { $project: { _id: 1, total: 1, occupied: 1, branchName: '$branch.name', branchCode: '$branch.code' } },
            { $sort: { branchName: 1 } },
          ]),
        ]);
        const bedsBy = Object.fromEntries(bedStats.map((r: any) => [r._id, r.count]));
        const totalBeds = Object.values(bedsBy).reduce((a: number, b: any) => a + Number(b), 0) as number;
        const occupied = Number(bedsBy.occupied || 0);
        return { totalBeds, occupied, available: Number(bedsBy.available || 0), maintenance: Number(bedsBy.maintenance || 0), occupancyRate: totalBeds ? Math.round((occupied / totalBeds) * 1000) / 10 : 0, roomsByCategory: roomStats, perBranch };
      }

      case 'dues': {
        const match = { ...scopeFilter, status: { $in: ['unpaid', 'partial'] } };
        const [summary, top] = await Promise.all([
          this.invoices.aggregate([{ $match: match }, { $group: { _id: null, totalDue: { $sum: { $toDouble: '$dueAmount' } }, count: { $sum: 1 } } }]),
          this.invoices.aggregate([
            { $match: match },
            { $group: { _id: '$student', due: { $sum: { $toDouble: '$dueAmount' } } } },
            { $sort: { due: -1 } }, { $limit: 25 },
            { $lookup: { from: 'students', localField: '_id', foreignField: '_id', as: 'student' } },
            { $unwind: '$student' },
            { $project: { due: 1, name: '$student.name', studentId: '$student.studentId', phone: '$student.phone' } },
          ]),
        ]);
        return { totalDue: summary[0]?.totalDue ?? 0, invoiceCount: summary[0]?.count ?? 0, topDues: top };
      }

      case 'payments': {
        const match = { ...scopeFilter, paidAt: { $gte: from, $lte: to } };
        const [byMethod, totals] = await Promise.all([
          this.payments.aggregate([{ $match: { ...match, status: 'verified' } }, { $group: { _id: '$method', total: { $sum: { $toDouble: '$amount' } }, count: { $sum: 1 } } }, { $sort: { total: -1 } }]),
          this.payments.aggregate([{ $match: match }, { $group: { _id: '$status', total: { $sum: { $toDouble: '$amount' } }, count: { $sum: 1 } } }]),
        ]);
        return { from, to, byMethod, byStatus: totals };
      }

      case 'income-expense': {
        const match = { ...scopeFilter, date: { $gte: from, $lte: to } };
        const monthly = await this.transactions.aggregate([
          { $match: match },
          { $group: { _id: { month: { $dateToString: { format: '%Y-%m', date: '$date' } }, type: '$type' }, sum: { $sum: { $toDouble: '$amount' } } } },
          { $sort: { '_id.month': 1 } },
        ]);
        const map = new Map<string, any>();
        for (const row of monthly as any[]) {
          const m = row._id.month;
          if (!map.has(m)) map.set(m, { month: m, income: 0, expense: 0 });
          map.get(m)[row._id.type] = row.sum;
        }
        return { from, to, monthly: [...map.values()] };
      }

      case 'profit-loss': {
        const match = { ...scopeFilter, date: { $gte: from, $lte: to } };
        const rows = await this.transactions.aggregate([{ $match: match }, { $group: { _id: '$type', sum: { $sum: { $toDouble: '$amount' } } } }]);
        const t = Object.fromEntries(rows.map((r: any) => [r._id, r.sum]));
        return { from, to, income: t.income || 0, expense: t.expense || 0, net: (t.income || 0) - (t.expense || 0) };
      }

      case 'attendance': {
        const monthStr = month || new Date().toISOString().slice(0, 7);
        const match = { ...scopeFilter, date: { $regex: `^${monthStr}-` } };
        const rows = await this.attendance.aggregate([{ $match: match }, { $group: { _id: '$status', count: { $sum: 1 } } }]);
        return { month: monthStr, byStatus: Object.fromEntries(rows.map((r: any) => [r._id, r.count])) };
      }

      case 'admissions': {
        const match = { ...scopeFilter, appliedAt: { $gte: from, $lte: to } };
        const rows = await this.admissions.aggregate([
          { $match: match },
          { $group: { _id: { month: { $dateToString: { format: '%Y-%m', date: '$appliedAt' } }, status: '$status' }, count: { $sum: 1 } } },
          { $sort: { '_id.month': 1 } },
        ]);
        return { from, to, rows };
      }

      case 'students': {
        const [byStatus, byGender, perBranch] = await Promise.all([
          this.students.aggregate([{ $match: scopeFilter }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
          this.students.aggregate([{ $match: scopeFilter }, { $group: { _id: '$gender', count: { $sum: 1 } } }]),
          this.students.aggregate([
            { $match: scopeFilter },
            { $group: { _id: '$branch', count: { $sum: 1 }, active: { $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] } } } },
            { $lookup: { from: 'branches', localField: '_id', foreignField: '_id', as: 'branch' } },
            { $unwind: { path: '$branch', preserveNullAndEmptyArrays: true } },
            { $project: { count: 1, active: 1, branchName: '$branch.name', branchCode: '$branch.code' } },
            { $sort: { branchName: 1 } },
          ]),
        ]);
        return { byStatus: Object.fromEntries(byStatus.map((r: any) => [r._id, r.count])), byGender: Object.fromEntries(byGender.map((r: any) => [r._id, r.count])), perBranch };
      }

      case 'inventory': {
        const items = await this.products.find({ ...scopeFilter, status: 'active' }).lean();
        const lowStock = items.filter((p: any) => Number(p.quantity) <= Number(p.reorderLevel));
        const stockValue = items.reduce((acc, p: any) => acc + Number(p.quantity) * toFloat(p.purchasePrice), 0);
        return { productCount: items.length, lowStockCount: lowStock.length, lowStock: lowStock.map((p: any) => ({ name: p.name, category: p.category, quantity: p.quantity, reorderLevel: p.reorderLevel, unit: p.unit, branch: String(p.branch) })), stockValue };
      }

      case 'expenses': {
        const match = { ...scopeFilter, date: { $gte: from, $lte: to } };
        const rows = await this.expenses.aggregate([{ $match: match }, { $group: { _id: '$category', total: { $sum: { $toDouble: '$amount' } }, count: { $sum: 1 } } }, { $sort: { total: -1 } }]);
        const total = rows.reduce((acc: number, r: any) => acc + r.total, 0);
        return { from, to, total, byCategory: rows };
      }

      case 'branch-comparison': {
        const [studentCounts, bedCounts, incomeRows, expenseRows, dueRows] = await Promise.all([
          this.students.aggregate([{ $match: { status: 'active' } }, { $group: { _id: '$branch', count: { $sum: 1 } } }]),
          this.beds.aggregate([{ $group: { _id: '$branch', total: { $sum: 1 }, occupied: { $sum: { $cond: [{ $eq: ['$status', 'occupied'] }, 1, 0] } } } }]),
          this.transactions.aggregate([{ $match: { type: 'income', date: { $gte: from, $lte: to } } }, { $group: { _id: '$branch', sum: { $sum: { $toDouble: '$amount' } } } }]),
          this.transactions.aggregate([{ $match: { type: 'expense', date: { $gte: from, $lte: to } } }, { $group: { _id: '$branch', sum: { $sum: { $toDouble: '$amount' } } } }]),
          this.invoices.aggregate([{ $match: { status: { $in: ['unpaid', 'partial'] } } }, { $group: { _id: '$branch', due: { $sum: { $toDouble: '$dueAmount' } } } }]),
        ]);
        const branchDocs = await this.branches.find(user?.isSuper ? {} : { _id: { $in: (user?.branches || []).map((b: string) => new Types.ObjectId(b)) } }).select('name code type status capacity').lean();
        const pick = (rows: any[]) => new Map(rows.map((r) => [String(r._id), r]));
        const sMap = pick(studentCounts), bMap = pick(bedCounts), iMap = pick(incomeRows), eMap = pick(expenseRows), dMap = pick(dueRows);
        return { from, to, branches: branchDocs.map((b: any) => ({ id: String(b._id), name: b.name, code: b.code, type: b.type, status: b.status, students: sMap.get(String(b._id))?.count ?? 0, beds: bMap.get(String(b._id))?.total ?? 0, occupied: bMap.get(String(b._id))?.occupied ?? 0, occupancyRate: (bMap.get(String(b._id))?.total ?? 0) ? Math.round(((bMap.get(String(b._id))?.occupied ?? 0) / bMap.get(String(b._id)).total) * 1000) / 10 : 0, income: iMap.get(String(b._id))?.sum ?? 0, expense: eMap.get(String(b._id))?.sum ?? 0, outstandingDues: dMap.get(String(b._id))?.due ?? 0 })) };
      }

      case 'leave': {
        const match = { ...scopeFilter, createdAt: { $gte: from, $lte: to } };
        const rows = await this.leaves.aggregate([{ $match: match }, { $group: { _id: '$status', count: { $sum: 1 } } }]);
        return { from, to, byStatus: Object.fromEntries(rows.map((r: any) => [r._id, r.count])) };
      }

      case 'complaints': {
        const match = { ...scopeFilter, createdAt: { $gte: from, $lte: to } };
        const [byStatus, byCategory] = await Promise.all([
          this.complaints.aggregate([{ $match: match }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
          this.complaints.aggregate([{ $match: match }, { $group: { _id: '$category', count: { $sum: 1 } } }]),
        ]);
        return { from, to, byStatus: Object.fromEntries(byStatus.map((r: any) => [r._id, r.count])), byCategory: Object.fromEntries(byCategory.map((r: any) => [r._id, r.count])) };
      }

      case 'payroll': {
        const match: any = { ...scopeFilter };
        if (month) match.month = month;
        const rows = await this.payroll.aggregate([{ $match: match }, { $group: { _id: '$month', gross: { $sum: { $toDouble: '$gross' } }, net: { $sum: { $toDouble: '$net' } }, count: { $sum: 1 } } }, { $sort: { _id: -1 } }, { $limit: 24 }]);
        return { rows };
      }

      default:
        throw new BadRequestException(`Unknown report type: ${type}`);
    }
  }
}

function toFloat(v: any) {
  if (v === null || v === undefined) return 0;
  return Number(v.toString());
}

@Controller('reports')
export class ReportsController {
  constructor(private readonly service: ReportsService) {}

  @Get('types') @Permissions('reports.read')
  types() {
    return REPORT_TYPES;
  }

  @Get(':type') @Permissions('reports.read')
  run(@Param('type') type: string, @Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    if (!REPORT_TYPES.includes(type as ReportType)) throw new BadRequestException(`Unknown report type. Valid: ${REPORT_TYPES.join(', ')}`);
    return this.service.run(type as ReportType, query, user);
  }
}

@Module({
  imports: [MongooseModule.forFeature([
    { name: Bed.name, schema: BedSchema },
    { name: Room.name, schema: RoomSchema },
    { name: Student.name, schema: StudentSchema },
    { name: Invoice.name, schema: InvoiceSchema },
    { name: Payment.name, schema: PaymentSchema },
    { name: Transaction.name, schema: TransactionSchema },
    { name: Expense.name, schema: ExpenseSchema },
    { name: Attendance.name, schema: AttendanceSchema },
    { name: Admission.name, schema: AdmissionSchema },
    { name: LeaveRequest.name, schema: LeaveSchema },
    { name: Complaint.name, schema: ComplaintSchema },
    { name: Payroll.name, schema: PayrollSchema },
    { name: Product.name, schema: ProductSchema },
    { name: Branch.name, schema: BranchSchema },
    { name: Staff.name, schema: StaffSchema },
  ])],
  controllers: [ReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}
