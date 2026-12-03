import { Module, Controller, Get } from '@nestjs/common';
import { MongooseModule, InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Branch, BranchSchema } from '../branches/branches.module';
import { FeeStructure, FeeStructureSchema } from '../fees/fees.module';
import { MealPlan, MealPlanSchema } from '../meals/meals.module';
import { Room, RoomSchema } from '../infrastructure/schemas';
import { Public } from '../../common/decorators';

const num = (v: any) => (v === null || v === undefined ? 0 : Number(v.toString()));

/**
 * Public, unauthenticated cost transparency information for the marketing site.
 * Aggregates fee structures, meal plans and room rents — no personal data.
 */
@Controller('public')
export class PublicInfoController {
  constructor(
    @InjectModel(Branch.name) private readonly branches: Model<Branch>,
    @InjectModel(FeeStructure.name) private readonly fees: Model<FeeStructure>,
    @InjectModel(MealPlan.name) private readonly mealPlans: Model<MealPlan>,
    @InjectModel(Room.name) private readonly rooms: Model<Room>,
  ) {}

  @Public()
  @Get('cost-guide')
  async costGuide() {
    const [branchDocs, monthlyFees, oneTimeFees, activeMealPlans, rentByBranch] = await Promise.all([
      this.branches.find({ status: 'active' }).select('name code type city district').sort({ name: 1 }).lean(),
      this.fees.find({ status: 'active', frequency: 'monthly' }).populate('branch', 'name code').sort({ amount: 1 }).lean(),
      this.fees.find({ status: 'active', frequency: 'one_time' }).populate('branch', 'name code').sort({ amount: 1 }).lean(),
      this.mealPlans.find({ status: 'active' }).populate('branch', 'name code').sort({ price: 1 }).lean(),
      this.rooms.aggregate([
        { $match: { status: { $ne: 'inactive' }, monthlyRent: { $gt: 0 } } },
        { $group: { _id: '$branch', min: { $min: '$monthlyRent' }, max: { $max: '$monthlyRent' }, rooms: { $sum: 1 } } },
      ]),
    ]);

    const branchRef = (ref: any) => (ref && typeof ref === 'object' ? ref.name ?? null : null);
    const branchIdOf = (ref: any) => (ref && typeof ref === 'object' && ref._id ? String(ref._id) : null);
    const feeItem = (f: any) => ({
      name: f.name,
      category: f.category,
      amount: num(f.amount),
      description: f.description ?? '',
      branchName: branchRef(f.branch),
      branchId: branchIdOf(f.branch),
      dueDay: f.dueDay ?? null,
      graceDays: f.graceDays ?? null,
      recurring: !!f.recurring,
    });

    const rentMap = new Map<string, { min: number; max: number }>((rentByBranch ?? []).map((r: any) => [String(r._id), { min: Math.round(num(r.min)), max: Math.round(num(r.max)) }]));
    const rentValues = [...rentMap.values()];
    const roomRent = rentValues.length ? { min: Math.min(...rentValues.map((r) => r.min)), max: Math.max(...rentValues.map((r) => r.max)) } : null;
    // Which branches have no monthly fee configured? (a global fee with no branch prices every branch)
    const monthlyBranches = await this.fees.find({ status: 'active', frequency: 'monthly' }).select('branch').lean();
    const globalMonthly = monthlyBranches.some((f: any) => !f.branch);
    const pricedIds = new Set(monthlyBranches.filter((f: any) => f.branch).map((f: any) => String(f.branch)));
    const unpricedBranches = globalMonthly
      ? []
      : branchDocs.filter((b: any) => !pricedIds.has(String(b._id))).map((b: any) => ({ _id: b._id, name: b.name, code: b.code, type: b.type, city: b.city }));

    // Per-branch detail cards (global fees apply to every branch)
    const globalMonthlyFees = monthlyFees.filter((f: any) => !f.branch);
    const globalOneTimeFees = oneTimeFees.filter((f: any) => !f.branch);
    const monthlyByBranch = new Map<string, any[]>();
    for (const f of monthlyFees) { const id = branchIdOf(f.branch); if (id) { const arr = monthlyByBranch.get(id) ?? []; arr.push(f); monthlyByBranch.set(id, arr); } }
    const oneTimeByBranch = new Map<string, any[]>();
    for (const f of oneTimeFees) { const id = branchIdOf(f.branch); if (id) { const arr = oneTimeByBranch.get(id) ?? []; arr.push(f); oneTimeByBranch.set(id, arr); } }

    const branchesEnriched = branchDocs.map((b: any) => {
      const id = String(b._id);
      const mFees = globalMonthly ? globalMonthlyFees : (monthlyByBranch.get(id) ?? []);
      const oFees = [...(oneTimeByBranch.get(id) ?? []), ...globalOneTimeFees];
      const priced = mFees.length > 0;
      return {
        _id: b._id,
        name: b.name,
        code: b.code,
        type: b.type,
        city: b.city,
        district: b.district,
        monthly: mFees.map(feeItem),
        oneTime: oFees.map(feeItem),
        monthlyFrom: priced ? Math.min(...mFees.map((f: any) => num(f.amount))) : null,
        roomRent: rentMap.get(id) ?? null,
        priced,
      };
    });


    const monthly = monthlyFees.map(feeItem);
    const oneTime = oneTimeFees.map(feeItem);
    const mealPlans = activeMealPlans.map((m: any) => ({
      name: m.name,
      mealsPerDay: Array.isArray(m.meals) ? m.meals.length : 0,
      meals: m.meals ?? [],
      pricePerDay: num(m.price),
      estimatedMonthly: Math.round(num(m.price) * 30),
      branchName: branchRef(m.branch),
    }));

    const rentFees = monthly.filter((f) => f.category === 'monthly_rent');
    const monthlyFrom = rentFees.length ? Math.min(...rentFees.map((f) => f.amount))
      : monthly.length ? Math.min(...monthly.map((f) => f.amount))
      : roomRent?.min ?? null;

    return {
      currency: 'BDT',
      generatedAt: new Date().toISOString(),
      branches: branchesEnriched,
      monthly,
      oneTime,
      mealPlans,
      roomRent,
      dueDay: monthly.find((f) => f.dueDay)?.dueDay ?? 10,
      graceDays: monthly.find((f) => f.graceDays != null)?.graceDays ?? 5,
      monthlyFrom,
      includesNote: monthly.length ? 'Monthly fee shown includes meals & rent where noted' : '',
      unpricedBranches,
    };
  }
}

@Module({
  imports: [MongooseModule.forFeature([
    { name: Branch.name, schema: BranchSchema },
    { name: FeeStructure.name, schema: FeeStructureSchema },
    { name: MealPlan.name, schema: MealPlanSchema },
    { name: Room.name, schema: RoomSchema },
  ])],
  controllers: [PublicInfoController],
})
export class PublicInfoModule {}
