import {
  Global, Module, Controller, Get, Post, Patch, Body, Param, Query, NotFoundException,
  BadRequestException, ForbiddenException,
} from '@nestjs/common';
import { MongooseModule, InjectModel, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Model, Types } from 'mongoose';
import { IsArray, IsEmail, IsOptional, IsString, MinLength, Matches } from 'class-validator';
import * as bcrypt from 'bcryptjs';
import { baseSchemaOptions } from '../../common/utils/money';
import { getPagination, paged, searchFilter, getSort } from '../../common/pagination';
import { Permissions, CurrentUser } from '../../common/decorators';
import { RolesService } from '../roles/roles.module';
import { AuditService } from '../../common/audit.service';

export type UserDocument = HydratedDocument<User>;

@Schema({ ...baseSchemaOptions, collection: 'users' })
export class User {
  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true, index: true })
  email: string;

  @Prop({ trim: true, index: true, sparse: true })
  phone?: string;

  @Prop({ required: true, select: false })
  passwordHash: string;

  @Prop({ required: true, index: true })
  roleSlug: string; // matches roles.slug, e.g. owner | admin | branch-manager | ...

  @Prop({ type: [{ type: Types.ObjectId, ref: 'Branch' }], default: [] })
  assignedBranches: Types.ObjectId[];

  @Prop({ type: Types.ObjectId, ref: 'Student' })
  linkedStudent?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Guardian' })
  linkedGuardian?: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: 'Staff' })
  linkedStaff?: Types.ObjectId;

  @Prop({ default: 'active', enum: ['active', 'inactive'], index: true })
  status: string;

  @Prop({ default: 0 })
  failedLoginAttempts: number;

  @Prop()
  lockUntil?: Date;

  @Prop()
  lastLoginAt?: Date;

  @Prop({ default: false })
  mustChangePassword: boolean;
}

const UserSchema = SchemaFactory.createForClass(User);
export { UserSchema };

export class CreateUserDto {
  @IsString() @MinLength(2) name: string;
  @IsEmail() email: string;
  @IsOptional() @IsString() phone?: string;
  @IsString() @MinLength(8)
  @Matches(/(?=.*[A-Z])(?=.*\d)/, { message: 'পাসওয়ার্ডে অন্তত একটি বড় হাতের অক্ষর ও একটি সংখ্যা থাকতে হবে' })
  password: string;
  @IsString() roleSlug: string;
  @IsOptional() @IsArray() @IsString({ each: true }) assignedBranches?: string[];
  @IsOptional() @IsString() linkedStudent?: string;
  @IsOptional() @IsString() linkedGuardian?: string;
  @IsOptional() @IsString() linkedStaff?: string;
}

export class UpdateUserDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsString() roleSlug?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) assignedBranches?: string[];
  @IsOptional() @IsString() linkedStudent?: string;
  @IsOptional() @IsString() linkedGuardian?: string;
  @IsOptional() @IsString() linkedStaff?: string;
  @IsOptional() @IsString() status?: 'active' | 'inactive';
}

export interface AuthContext {
  id: string;
  name: string;
  email: string;
  roleSlug: string;
  permissions: string[];
  branches: string[]; // assigned branch ids as strings
  linkedStudent?: string;
  linkedGuardian?: string;
  linkedStaff?: string;
  isSuper: boolean; // owner/admin
}

export class UsersService {
  private ctxCache = new Map<string, { at: number; ctx: AuthContext }>();
  private readonly ttlMs = 30_000;

  constructor(
    @InjectModel(User.name) private readonly model: Model<User>,
    private readonly roles: RolesService,
    private readonly audit: AuditService,
  ) {}

  invalidateAuthContext(id: string) {
    this.ctxCache.delete(id);
  }

  async findAuthContext(id: string): Promise<AuthContext | null> {
    const hit = this.ctxCache.get(id);
    if (hit && Date.now() - hit.at < this.ttlMs) return hit.ctx;
    const user = await this.model.findById(id).lean();
    if (!user || user.status !== 'active') return null;
    if (user.lockUntil && new Date(user.lockUntil).getTime() > Date.now()) return null;
    const permissions = await this.roles.permissionsOf(user.roleSlug);
    const isSuper = permissions.includes('*');
    const ctx: AuthContext = {
      id: String(user._id),
      name: user.name,
      email: user.email,
      roleSlug: user.roleSlug,
      permissions,
      branches: (user.assignedBranches || []).map(String),
      linkedStudent: user.linkedStudent ? String(user.linkedStudent) : undefined,
      linkedGuardian: user.linkedGuardian ? String(user.linkedGuardian) : undefined,
      linkedStaff: user.linkedStaff ? String(user.linkedStaff) : undefined,
      isSuper,
    };
    this.ctxCache.set(id, { at: Date.now(), ctx });
    return ctx;
  }

  async validateCredentials(email: string, password: string) {
    const user = await this.model.findOne({ email: email.toLowerCase().trim() }).select('+passwordHash');
    if (!user) return { user: null, reason: 'invalid' as const };
    if (user.status !== 'active') return { user: null, reason: 'inactive' as const };
    if (user.lockUntil && new Date(user.lockUntil).getTime() > Date.now()) return { user: null, reason: 'locked' as const };
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
      if (user.failedLoginAttempts >= 5) {
        user.lockUntil = new Date(Date.now() + 15 * 60 * 1000);
        user.failedLoginAttempts = 0;
      }
      await user.save();
      return { user: null, reason: 'invalid' as const };
    }
    user.failedLoginAttempts = 0;
    user.lockUntil = undefined;
    user.lastLoginAt = new Date();
    await user.save();
    return { user, reason: 'ok' as const };
  }

  async assignBranchToUser(userId: string, branchId: string) {
    await this.model.updateOne({ _id: userId }, { $addToSet: { assignedBranches: new Types.ObjectId(branchId) } });
    this.invalidateAuthContext(userId);
  }

  hashPassword(plain: string) {
    return bcrypt.hash(plain, 10);
  }

  findByEmailWithSecret(email: string) {
    return this.model.findOne({ email: email.toLowerCase().trim() }).lean();
  }

  updatePassword(userId: string, passwordHash: string) {
    return this.model.updateOne({ _id: userId }, { $set: { passwordHash, mustChangePassword: false } }).exec();
  }

  async create(dto: CreateUserDto, actor?: { id: string; email: string }) {
    const exists = await this.model.exists({ email: dto.email.toLowerCase().trim() });
    if (exists) throw new BadRequestException('এই ইমেইল দিয়ে আগেই একাউন্ট আছে');
    const rolePerms = await this.roles.permissionsOf(dto.roleSlug);
    if (rolePerms.length === 0) throw new BadRequestException(`অজানা role: ${dto.roleSlug}`);
    // Non owner/admin accounts must be scoped to at least one branch, with valid ids.
    const branchIds = (dto.assignedBranches || []).map((b) => String(b).trim()).filter(Boolean);
    if (!['owner', 'admin'].includes(dto.roleSlug) && branchIds.length === 0) {
      throw new BadRequestException('এই ভূমিকার জন্য অন্তত একটি শাখা নির্বাচন করুন');
    }
    for (const b of branchIds) {
      if (!Types.ObjectId.isValid(b)) throw new BadRequestException('শাখার আইডি সঠিক নয়');
    }
    for (const [key, value] of Object.entries({ linkedStudent: dto.linkedStudent, linkedGuardian: dto.linkedGuardian, linkedStaff: dto.linkedStaff })) {
      if (value && !Types.ObjectId.isValid(String(value))) {
        throw new BadRequestException(`${key}-এর আইডি সঠিক নয়`);
      }
    }
    const passwordHash = await this.hashPassword(dto.password);
    const created = await this.model.create({
      name: dto.name,
      email: dto.email.toLowerCase().trim(),
      phone: dto.phone,
      passwordHash,
      roleSlug: dto.roleSlug,
      assignedBranches: branchIds.map((b) => new Types.ObjectId(b)),
      linkedStudent: dto.linkedStudent ? new Types.ObjectId(dto.linkedStudent) : undefined,
      linkedGuardian: dto.linkedGuardian ? new Types.ObjectId(dto.linkedGuardian) : undefined,
      linkedStaff: dto.linkedStaff ? new Types.ObjectId(dto.linkedStaff) : undefined,
    });
    await this.audit.log({ actorId: actor?.id, actorLabel: actor?.email || 'system', action: 'USER_CREATED', module: 'users', targetId: String(created._id), after: { email: created.email, roleSlug: created.roleSlug } });
    return this.publicUser(created);
  }

  publicUser(u: any) {
    const obj = u?.toObject ? u.toObject() : u;
    delete obj.passwordHash;
    delete obj.failedLoginAttempts;
    delete obj.lockUntil;
    delete obj.__v;
    return obj;
  }

  async list(query: Record<string, unknown>, scope: { isSuper: boolean; branches: string[] }) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = {
      ...searchFilter(query.search as string, ['name', 'email', 'phone']),
    };
    if (query.roleSlug) filter.roleSlug = query.roleSlug;
    if (query.status) filter.status = query.status;
    if (query.branch) {
      const b = String(query.branch);
      if (!scope.isSuper && !scope.branches.includes(b)) throw new ForbiddenException('এই branch-এ access নেই');
      filter.assignedBranches = new Types.ObjectId(b);
    } else if (!scope.isSuper) {
      filter.$or = [{ assignedBranches: { $in: scope.branches.map((b) => new Types.ObjectId(b)) } }, { roleSlug: { $in: ['owner', 'admin'] } }];
    }
    const sort = getSort(query as any, ['createdAt', 'name', 'email']);
    const [items, total] = await Promise.all([
      this.model.find(filter).sort(sort).skip(skip).limit(limit).populate('assignedBranches', 'name code').lean(),
      this.model.countDocuments(filter),
    ]);
    return paged(items.map((i) => this.publicUser(i)), total, page, limit);
  }

  async getById(id: string) {
    const user = await this.model.findById(id).populate('assignedBranches', 'name code type').lean();
    if (!user) throw new NotFoundException('User পাওয়া যায়নি');
    return this.publicUser(user);
  }

  async update(id: string, dto: UpdateUserDto, actor?: { id: string; email: string }) {
    const update: Record<string, unknown> = { ...dto };
    if (dto.assignedBranches) update.assignedBranches = dto.assignedBranches.map((b) => new Types.ObjectId(b));
    if (dto.linkedStudent !== undefined) update.linkedStudent = dto.linkedStudent ? new Types.ObjectId(dto.linkedStudent) : null;
    if (dto.linkedGuardian !== undefined) update.linkedGuardian = dto.linkedGuardian ? new Types.ObjectId(dto.linkedGuardian) : null;
    if (dto.linkedStaff !== undefined) update.linkedStaff = dto.linkedStaff ? new Types.ObjectId(dto.linkedStaff) : null;
    const user = await this.model.findByIdAndUpdate(id, update, { new: true, runValidators: true });
    if (!user) throw new NotFoundException('User পাওয়া যায়নি');
    this.invalidateAuthContext(id);
    await this.audit.log({ actorId: actor?.id, actorLabel: actor?.email || 'system', action: 'USER_UPDATED', module: 'users', targetId: id, after: { roleSlug: dto.roleSlug, status: dto.status } });
    return this.publicUser(user);
  }

  async resetPassword(id: string, newPassword: string, actor?: { id: string; email: string }) {
    if (!/.{8,}/.test(newPassword) || !/(?=.*[A-Z])(?=.*\d)/.test(newPassword)) {
      throw new BadRequestException('পাসওয়ার্ড কমপক্ষে ৮ অক্ষর, একটি বড় হাতের অক্ষর ও একটি সংখ্যা থাকতে হবে');
    }
    const passwordHash = await this.hashPassword(newPassword);
    const user = await this.model.findByIdAndUpdate(id, { passwordHash, mustChangePassword: true, failedLoginAttempts: 0, lockUntil: undefined }, { new: true });
    if (!user) throw new NotFoundException('User পাওয়া যায়নি');
    this.invalidateAuthContext(id);
    await this.audit.log({ actorId: actor?.id, actorLabel: actor?.email || 'system', action: 'PASSWORD_RESET', module: 'users', targetId: id });
    return { updated: true };
  }

  async changePassword(id: string, oldPassword: string, newPassword: string) {
    const user = await this.model.findById(id).select('+passwordHash');
    if (!user) throw new NotFoundException('User পাওয়া যায়নি');
    const ok = await bcrypt.compare(oldPassword, user.passwordHash);
    if (!ok) throw new BadRequestException('বর্তমান পাসওয়ার্ড ভুল');
    user.passwordHash = await this.hashPassword(newPassword);
    user.mustChangePassword = false;
    await user.save();
    this.invalidateAuthContext(id);
    return { updated: true };
  }
}

@Controller('users')
export class UsersController {
  constructor(private readonly service: UsersService) {}

  @Get() @Permissions('users.read')
  list(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.list(query, { isSuper: !!user?.isSuper, branches: user?.branches || [] });
  }

  @Get('me')
  me(@CurrentUser() user: any) {
    return this.service.getById(user.id);
  }

  @Get(':id') @Permissions('users.read')
  get(@Param('id') id: string) {
    return this.service.getById(id);
  }

  @Post() @Permissions('users.manage')
  create(@Body() dto: CreateUserDto, @CurrentUser() user: any) {
    return this.service.create(dto, { id: user.id, email: user.email });
  }

  @Patch(':id') @Permissions('users.manage')
  update(@Param('id') id: string, @Body() dto: UpdateUserDto, @CurrentUser() user: any) {
    return this.service.update(id, dto, { id: user.id, email: user.email });
  }

  @Post(':id/reset-password') @Permissions('users.manage')
  resetPassword(@Param('id') id: string, @Body('password') password: string, @CurrentUser() user: any) {
    return this.service.resetPassword(id, password, { id: user.id, email: user.email });
  }

  @Post('change-password')
  changePassword(@CurrentUser() user: any, @Body() body: { oldPassword: string; newPassword: string }) {
    return this.service.changePassword(user.id, body.oldPassword, body.newPassword);
  }
}

@Global()
@Module({
  imports: [MongooseModule.forFeature([{ name: User.name, schema: UserSchema }])],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService, MongooseModule],
})
export class UsersModule {}
