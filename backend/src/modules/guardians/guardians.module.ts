import { Module, Controller, Get, Post, Patch, Delete, Body, Param, Query, NotFoundException, ConflictException } from '@nestjs/common';
import { MongooseModule, InjectModel, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Model, Types } from 'mongoose';
import { IsArray, IsEmail, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { baseSchemaOptions } from '../../common/utils/money';
import { getPagination, paged, searchFilter, getSort } from '../../common/pagination';
import { Permissions, CurrentUser } from '../../common/decorators';
import { BranchScopeService } from '../../common/branch-scope.service';
import { AuditService } from '../../common/audit.service';
import { Student, StudentSchema } from '../students/students.module';

export type GuardianDocument = HydratedDocument<Guardian>;

@Schema({ ...baseSchemaOptions, collection: 'guardians' })
export class Guardian {
  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, trim: true })
  relation: string; // father / mother / spouse / brother / other

  @Prop({ required: true, trim: true, index: true })
  phone: string;

  @Prop({ lowercase: true, trim: true })
  email?: string;

  @Prop({ default: '' })
  address: string;

  @Prop({ default: '' })
  emergencyPhone: string;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  user?: Types.ObjectId;

  @Prop({ type: [{ type: Types.ObjectId, ref: 'Student' }], default: [] })
  students: Types.ObjectId[];

  @Prop({ default: '' })
  notes: string;
}
export const GuardianSchema = SchemaFactory.createForClass(Guardian);

class GuardianDto {
  @IsString() @IsNotEmpty() name: string;
  @IsString() @IsNotEmpty() relation: string;
  @IsString() phone: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() emergencyPhone?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) students?: string[];
  @IsOptional() @IsString() notes?: string;
}

export class GuardiansService {
  constructor(
    @InjectModel(Guardian.name) private readonly model: Model<Guardian>,
    @InjectModel(Student.name) private readonly studentsModel: Model<Student>,
    private readonly scope: BranchScopeService,
    private readonly audit: AuditService,
  ) {}

  async list(query: Record<string, unknown>, user: any) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = {
      ...searchFilter(query.search as string, ['name', 'phone', 'email']),
    };
    // Branch scoping for guardians is derived from linked students.
    if (query.branch && !user?.isSuper && !(user.branches || []).includes(String(query.branch))) {
      throw new NotFoundException('Branch access নেই');
    }
    if (query.branch) {
      const studentsInBranch = await this.studentsModel.find({ branch: new Types.ObjectId(String(query.branch)) }).select('_id').lean();
      filter.students = { $in: studentsInBranch.map((s) => s._id) };
    } else if (!user?.isSuper) {
      const studentsInScope = await this.studentsModel.find({ branch: { $in: (user.branches || []).map((b: string) => new Types.ObjectId(b)) } }).select('_id').lean();
      filter.students = { $in: studentsInScope.map((s) => s._id) };
    }
    const sort = getSort(query as any, ['createdAt', 'name']);
    const [items, total] = await Promise.all([
      this.model.find(filter).sort(sort).skip(skip).limit(limit).populate('students', 'name studentId branch').lean(),
      this.model.countDocuments(filter),
    ]);
    return paged(items, total, page, limit);
  }

  async get(id: string) {
    const doc = await this.model.findById(id).populate('students', 'name studentId branch gender status').lean();
    if (!doc) throw new NotFoundException('Guardian পাওয়া যায়নি');
    return doc;
  }

  async create(dto: GuardianDto, user: any) {
    const doc = await this.model.create({
      ...dto,
      students: (dto.students || []).map((s) => new Types.ObjectId(s)),
    });
    // Back-link students → guardian
    if (dto.students?.length) {
      await this.studentsModel.updateMany({ _id: { $in: dto.students.map((s) => new Types.ObjectId(s)) } }, { $set: { guardian: doc._id } });
    }
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'GUARDIAN_CREATED', module: 'guardians', targetId: String(doc._id), after: { name: doc.name, phone: doc.phone } });
    return doc.toJSON();
  }

  async update(id: string, dto: Partial<GuardianDto>, user: any) {
    const doc = await this.model.findById(id);
    if (!doc) throw new NotFoundException('Guardian পাওয়া যায়নি');
    Object.assign(doc, {
      ...dto,
      students: dto.students ? dto.students.map((s) => new Types.ObjectId(s)) : doc.students,
    });
    await doc.save();
    if (dto.students) {
      await this.studentsModel.updateMany({ _id: { $in: dto.students.map((s) => new Types.ObjectId(s)) } }, { $set: { guardian: doc._id } });
    }
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'GUARDIAN_UPDATED', module: 'guardians', targetId: id });
    return doc.toJSON();
  }

  async remove(id: string, user: any) {
    const used = await this.studentsModel.countDocuments({ guardian: new Types.ObjectId(id) });
    if (used > 0) throw new ConflictException(`${used}টি student এই guardian-এর সাথে লিংক করা আছে`);
    const doc = await this.model.findByIdAndDelete(id);
    if (!doc) throw new NotFoundException('Guardian পাওয়া যায়নি');
    return { deleted: true };
  }
}

@Controller('guardians')
export class GuardiansController {
  constructor(private readonly service: GuardiansService) {}

  @Get() @Permissions('guardians.read')
  list(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.list(query, user);
  }

  @Get(':id') @Permissions('guardians.read')
  get(@Param('id') id: string) {
    return this.service.get(id);
  }

  @Post() @Permissions('guardians.create')
  create(@Body() dto: GuardianDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Patch(':id') @Permissions('guardians.update')
  update(@Param('id') id: string, @Body() dto: Partial<GuardianDto>, @CurrentUser() user: any) {
    return this.service.update(id, dto, user);
  }

  @Delete(':id') @Permissions('guardians.delete')
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.remove(id, user);
  }
}

@Module({
  imports: [MongooseModule.forFeature([
    { name: Guardian.name, schema: GuardianSchema },
    { name: Student.name, schema: StudentSchema },
  ])],
  controllers: [GuardiansController],
  providers: [GuardiansService],
  exports: [GuardiansService, MongooseModule],
})
export class GuardiansModule {}
