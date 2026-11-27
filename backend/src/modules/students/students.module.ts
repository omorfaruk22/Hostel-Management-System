import { Module, Controller, Get, Post, Patch, Delete, Body, Param, Query, NotFoundException, BadRequestException } from '@nestjs/common';
import { MongooseModule, InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { IsArray, IsDateString, IsEmail, IsEnum, IsNotEmpty, IsOptional, IsString, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { baseSchemaOptions } from '../../common/utils/money';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { getPagination, paged, searchFilter, getSort } from '../../common/pagination';
import { Permissions, CurrentUser } from '../../common/decorators';
import { BranchScopeService } from '../../common/branch-scope.service';
import { AuditService } from '../../common/audit.service';
import { CounterService } from '../../common/counter.service';

class EmergencyContactDto {
  @IsString() name: string;
  @IsString() relation: string;
  @IsString() phone: string;
}
class EducationDto {
  @IsOptional() @IsString() institution?: string;
  @IsOptional() @IsString() classOrYear?: string;
  @IsOptional() @IsString() group?: string;
}
class DocumentDto {
  @IsString() name: string;
  @IsString() url: string;
  @IsOptional() @IsString() type?: string;
}

export type StudentDocument = HydratedDocument<Student>;

@Schema({ ...baseSchemaOptions, collection: 'students' })
export class Student {
  @Prop({ required: true, unique: true, index: true })
  studentId: string; // e.g. STU-00001

  @Prop({ type: Types.ObjectId, ref: 'Branch', required: true, index: true })
  branch: Types.ObjectId;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop()
  photo?: string;

  @Prop({ required: true, enum: ['male', 'female'], index: true })
  gender: string;

  @Prop()
  dateOfBirth?: Date;

  @Prop({ required: true, trim: true, index: true })
  phone: string;

  @Prop({ lowercase: true, trim: true })
  email?: string;

  @Prop({ required: true })
  presentAddress: string;

  @Prop({ default: '' })
  permanentAddress: string;

  @Prop({ type: Object })
  education?: EducationDto;

  @Prop({ type: Object })
  emergencyContact?: EmergencyContactDto;

  @Prop({ default: () => new Date() })
  admissionDate: Date;

  @Prop({ type: Types.ObjectId, ref: 'Room' })
  currentRoom?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Bed' })
  currentBed?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Guardian' })
  guardian?: Types.ObjectId;

  @Prop({ default: 'active', enum: ['active', 'checkedOut', 'archived'], index: true })
  status: string;

  @Prop({ type: [Object], default: [] })
  documents: DocumentDto[];

  @Prop({ default: '' })
  notes: string;
}
export const StudentSchema = SchemaFactory.createForClass(Student);
StudentSchema.index({ branch: 1, status: 1 });
StudentSchema.index({ name: 'text', phone: 'text', studentId: 'text' });

class CreateStudentDto {
  @IsOptional() @IsString() branch?: string;
  @IsString() @IsNotEmpty() name: string;
  @IsOptional() @IsString() photo?: string;
  @IsEnum(['male', 'female']) gender: string;
  @IsOptional() @IsDateString() dateOfBirth?: string;
  @IsString() phone: string;
  @IsOptional() @IsEmail() email?: string;
  @IsString() presentAddress: string;
  @IsOptional() @IsString() permanentAddress?: string;
  @IsOptional() @ValidateNested() @Type(() => EducationDto) education?: EducationDto;
  @IsOptional() @ValidateNested() @Type(() => EmergencyContactDto) emergencyContact?: EmergencyContactDto;
  @IsOptional() @IsDateString() admissionDate?: string;
  @IsOptional() @IsString() guardian?: string;
  @IsOptional() @IsString() notes?: string;
}
class UpdateStudentDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() photo?: string;
  @IsOptional() @IsEnum(['male', 'female']) gender?: string;
  @IsOptional() @IsDateString() dateOfBirth?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() presentAddress?: string;
  @IsOptional() @IsString() permanentAddress?: string;
  @IsOptional() @ValidateNested() @Type(() => EducationDto) education?: EducationDto;
  @IsOptional() @ValidateNested() @Type(() => EmergencyContactDto) emergencyContact?: EmergencyContactDto;
  @IsOptional() @IsString() guardian?: string;
  @IsOptional() @IsString() notes?: string;
}

export class StudentsService {
  constructor(
    @InjectModel(Student.name) private readonly model: Model<Student>,
    private readonly scope: BranchScopeService,
    private readonly audit: AuditService,
    private readonly counters: CounterService,
  ) {}

  async list(query: Record<string, unknown>, user: any) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = {
      ...this.scope.filter(user, query.branch as string | undefined),
    };
    const q = (query.search as string || '').trim();
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: rx }, { phone: rx }, { studentId: rx }, { email: rx }];
    }
    if (query.status) filter.status = query.status;
    if (query.gender) filter.gender = query.gender;
    if (query.room) filter.currentRoom = new Types.ObjectId(String(query.room));
    if (query.unassigned === 'true') filter.currentBed = { $exists: false };
    const sort = getSort(query as any, ['createdAt', 'name', 'studentId', 'admissionDate']);
    const [items, total] = await Promise.all([
      this.model.find(filter).sort(sort).skip(skip).limit(limit)
        .populate('branch', 'name code').populate('currentRoom', 'roomNumber category').populate('currentBed', 'bedNumber').populate('guardian', 'name phone')
        .lean(),
      this.model.countDocuments(filter),
    ]);
    return paged(items, total, page, limit);
  }

  async get(id: string, user: any) {
    const doc = await this.model.findById(id)
      .populate('branch', 'name code type').populate('currentRoom', 'roomNumber category monthlyRent').populate('currentBed', 'bedNumber')
      .populate('guardian').lean();
    if (!doc) throw new NotFoundException('Student পাওয়া যায়নি');
    this.scope.assert(user, (doc as any).branch?._id ?? doc.branch);
    return doc;
  }

  async create(dto: CreateStudentDto, user: any) {
    const branch = this.scope.resolveWriteBranch(user, dto.branch);
    if (dto.guardian && !Types.ObjectId.isValid(String(dto.guardian))) {
      throw new BadRequestException('guardian আইডি সঠিক নয়');
    }
    const seq = await this.counters.next('student');
    const studentId = `STU-${String(seq).padStart(5, '0')}`;
    const doc = await this.model.create({
      ...dto,
      branch: new Types.ObjectId(branch),
      studentId,
      dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : undefined,
      admissionDate: dto.admissionDate ? new Date(dto.admissionDate) : new Date(),
      guardian: dto.guardian ? new Types.ObjectId(dto.guardian) : undefined,
    });
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'STUDENT_CREATED', module: 'students', targetId: String(doc._id), branch, after: { studentId, name: doc.name } });
    return doc.toJSON();
  }

  async update(id: string, dto: UpdateStudentDto, user: any) {
    const doc = await this.model.findById(id);
    if (!doc) throw new NotFoundException('Student পাওয়া যায়নি');
    this.scope.assert(user, doc.branch);
    Object.assign(doc, {
      ...dto,
      dateOfBirth: dto.dateOfBirth !== undefined ? (dto.dateOfBirth ? new Date(dto.dateOfBirth) : null) : doc.dateOfBirth,
      guardian: dto.guardian !== undefined ? (dto.guardian ? new Types.ObjectId(dto.guardian) : null) : doc.guardian,
    });
    await doc.save();
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'STUDENT_UPDATED', module: 'students', targetId: id, branch: String(doc.branch) });
    return doc.toJSON();
  }

  /** Soft archive — historical records (invoices/allocations) are preserved. */
  async archive(id: string, user: any) {
    const doc = await this.model.findByIdAndUpdate(id, { status: 'archived' }, { new: true }).lean();
    if (!doc) throw new NotFoundException('Student পাওয়া যায়নি');
    this.scope.assert(user, doc.branch);
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'STUDENT_ARCHIVED', module: 'students', targetId: id, branch: String(doc.branch) });
    return doc;
  }

  async addDocument(id: string, dto: DocumentDto, user: any) {
    const doc = await this.model.findById(id);
    if (!doc) throw new NotFoundException('Student পাওয়া যায়নি');
    this.scope.assert(user, doc.branch);
    doc.documents.push(dto as any);
    await doc.save();
    return doc.toJSON();
  }
}

@Controller('students')
export class StudentsController {
  constructor(private readonly service: StudentsService) {}

  @Get() @Permissions('students.read')
  list(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.list(query, user);
  }

  @Get(':id') @Permissions('students.read')
  get(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.get(id, user);
  }

  @Post() @Permissions('students.create')
  create(@Body() dto: CreateStudentDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Patch(':id') @Permissions('students.update')
  update(@Param('id') id: string, @Body() dto: UpdateStudentDto, @CurrentUser() user: any) {
    return this.service.update(id, dto, user);
  }

  @Patch(':id/archive') @Permissions('students.delete')
  archive(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.archive(id, user);
  }

  @Post(':id/documents') @Permissions('documents.manage')
  addDocument(@Param('id') id: string, @Body() dto: DocumentDto, @CurrentUser() user: any) {
    return this.service.addDocument(id, dto, user);
  }
}

@Module({
  imports: [MongooseModule.forFeature([{ name: Student.name, schema: StudentSchema }])],
  controllers: [StudentsController],
  providers: [StudentsService],
  exports: [StudentsService, MongooseModule],
})
export class StudentsModule {}
