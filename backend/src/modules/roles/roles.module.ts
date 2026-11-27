import { Global, Module } from '@nestjs/common';
import { MongooseModule, Prop, Schema, SchemaFactory, InjectModel } from '@nestjs/mongoose';
import { HydratedDocument, Model } from 'mongoose';
import { JwtModule } from '@nestjs/jwt';
import { baseSchemaOptions } from '../../common/utils/money';
import { ALL_PERMISSIONS, DEFAULT_ROLE_PERMISSIONS } from '../../common/permissions';
import { Permissions } from '../../common/decorators';
import { Controller, Get, Post, Patch, Delete, Body, Param, BadRequestException, NotFoundException } from '@nestjs/common';
import { IsArray, IsBoolean, IsOptional, IsString, MinLength } from 'class-validator';

export type RoleDocument = HydratedDocument<Role>;

@Schema({ ...baseSchemaOptions, collection: 'roles' })
export class Role {
  @Prop({ required: true, unique: true, trim: true })
  name: string;

  @Prop({ required: true, unique: true, trim: true, lowercase: true, index: true })
  slug: string;

  @Prop({ default: '' })
  description: string;

  @Prop({ type: [String], default: [] })
  permissions: string[];

  @Prop({ default: false })
  isSystem: boolean;

  @Prop({ default: true })
  branchScoped: boolean;
}
export const RoleSchema = SchemaFactory.createForClass(Role);

export class CreateRoleDto {
  @IsString() @MinLength(2) name: string;
  @IsString() @MinLength(2) slug: string;
  @IsOptional() @IsString() description?: string;
  @IsArray() @IsString({ each: true }) permissions: string[];
  @IsOptional() @IsBoolean() branchScoped?: boolean;
}
export class UpdateRoleDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) permissions?: string[];
  @IsOptional() @IsBoolean() branchScoped?: boolean;
}

export class RolesService {
  private cache = new Map<string, { at: number; perms: string[] }>();
  private readonly ttlMs = 30_000;

  constructor(@InjectModel(Role.name) private readonly rolesModel: Model<Role>) {}

  async permissionsOf(slug: string): Promise<string[]> {
    const hit = this.cache.get(slug);
    if (hit && Date.now() - hit.at < this.ttlMs) return hit.perms;
    const role = await this.rolesModel.findOne({ slug }).lean();
    const perms = role?.permissions || [];
    this.cache.set(slug, { at: Date.now(), perms });
    return perms;
  }

  invalidate(slug?: string) {
    if (slug) this.cache.delete(slug);
    else this.cache.clear();
  }

  list() {
    return this.rolesModel.find().sort({ isSystem: -1, name: 1 }).lean();
  }

  async create(dto: CreateRoleDto) {
    const slug = dto.slug.toLowerCase().trim();
    if (DEFAULT_ROLE_PERMISSIONS[slug]) throw new BadRequestException('এই slug সিস্টেম role-এর সাথে সংঘর্ষ করছে');
    const invalid = dto.permissions.filter((p) => p !== '*' && !ALL_PERMISSIONS.includes(p));
    if (invalid.length) throw new BadRequestException(`অজানা permission: ${invalid.join(', ')}`);
    return this.rolesModel.create({ ...dto, slug, isSystem: false });
  }

  async update(id: string, dto: UpdateRoleDto) {
    if (dto.permissions) {
      const invalid = dto.permissions.filter((p) => p !== '*' && !ALL_PERMISSIONS.includes(p));
      if (invalid.length) throw new BadRequestException(`অজানা permission: ${invalid.join(', ')}`);
    }
    const role = await this.rolesModel.findByIdAndUpdate(id, dto, { new: true, runValidators: true }).lean();
    if (!role) throw new NotFoundException('Role পাওয়া যায়নি');
    this.invalidate(role.slug);
    return role;
  }

  async remove(id: string) {
    const role = await this.rolesModel.findById(id);
    if (!role) throw new NotFoundException('Role পাওয়া যায়নি');
    if (role.isSystem) throw new BadRequestException('সিস্টেম role মুছা যাবে না');
    await role.deleteOne();
    this.invalidate(role.slug);
    return { deleted: true };
  }
}

@Controller('roles')
export class RolesController {
  constructor(private readonly service: RolesService) {}

  @Get() @Permissions('roles.read')
  list() { return this.service.list(); }

  @Get('permissions') @Permissions('roles.read')
  listPermissions() { return ALL_PERMISSIONS; }

  @Post() @Permissions('roles.manage')
  create(@Body() dto: CreateRoleDto) { return this.service.create(dto); }

  @Patch(':id') @Permissions('roles.manage')
  update(@Param('id') id: string, @Body() dto: UpdateRoleDto) { return this.service.update(id, dto); }

  @Delete(':id') @Permissions('roles.manage')
  remove(@Param('id') id: string) { return this.service.remove(id); }
}

@Global()
@Module({
  imports: [JwtModule.register({}), MongooseModule.forFeature([{ name: Role.name, schema: RoleSchema }])],
  controllers: [RolesController],
  providers: [RolesService],
  exports: [RolesService, MongooseModule],
})
export class RolesModule {}
