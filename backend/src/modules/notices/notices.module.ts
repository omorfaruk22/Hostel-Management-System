import { Module, Controller, Get, Post, Patch, Delete, Body, Param, Query, NotFoundException, BadRequestException } from '@nestjs/common';
import { MongooseModule, InjectModel, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Model, Types } from 'mongoose';
import { IsBoolean, IsDateString, IsEnum, IsNotEmpty, IsOptional, IsString, MinLength } from 'class-validator';
import { baseSchemaOptions } from '../../common/utils/money';
import { getPagination, paged, searchFilter, getSort } from '../../common/pagination';
import { Permissions, CurrentUser } from '../../common/decorators';
import { BranchScopeService } from '../../common/branch-scope.service';
import { AuditService } from '../../common/audit.service';

export type NoticeDocument = HydratedDocument<Notice>;
const AUDIENCES = ['all', 'students', 'guardians', 'staff', 'branch'] as const;

@Schema({ ...baseSchemaOptions, collection: 'notices' })
export class Notice {
  @Prop({ type: Types.ObjectId, ref: 'Branch', index: true })
  branch?: Types.ObjectId; // null = global notice

  @Prop({ required: true, trim: true, index: true })
  title: string;

  @Prop({ required: true })
  body: string;

  @Prop({ required: true, enum: ['bn', 'en', 'both'], default: 'both' })
  language: string;

  @Prop({ required: true, enum: AUDIENCES, default: 'all', index: true })
  audience: string;

  @Prop({ required: true, enum: ['draft', 'published'], default: 'published', index: true })
  status: string;

  @Prop({ default: false })
  pinned: boolean;

  @Prop({ default: () => new Date(), index: true })
  publishedAt: Date;

  @Prop()
  expiresAt?: Date;

  @Prop({ type: Types.ObjectId, ref: 'User' })
  createdBy?: Types.ObjectId;
}
export const NoticeSchema = SchemaFactory.createForClass(Notice);
NoticeSchema.index({ audience: 1, status: 1, publishedAt: -1 });

class NoticeDto {
  @IsOptional() @IsString() branch?: string; // omit = global (admin/owner only)
  @IsString() @MinLength(2) title: string;
  @IsString() @IsNotEmpty() body: string;
  @IsEnum(['bn', 'en', 'both']) language: string;
  @IsEnum(AUDIENCES) audience: string;
  @IsOptional() @IsEnum(['draft', 'published']) status?: string;
  @IsOptional() @IsBoolean() pinned?: boolean;
  @IsOptional() @IsDateString() expiresAt?: string;
}

export class NoticesService {
  constructor(
    @InjectModel(Notice.name) private readonly model: Model<Notice>,
    private readonly scope: BranchScopeService,
    private readonly audit: AuditService,
  ) {}

  /** Audience scoping shared by admin list & portal feeds. */
  private audienceFor(user: any): string[] {
    switch (user?.roleSlug) {
      case 'student': return ['all', 'students', 'branch'];
      case 'guardian': return ['all', 'guardians', 'branch'];
      case 'staff': return ['all', 'staff', 'branch'];
      default: return [...AUDIENCES];
    }
  }

  async list(query: Record<string, unknown>, user: any, forPortal = false) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = {
      ...searchFilter(query.search as string, ['title', 'body']),
    };
    // Branch scope: super sees everything; others see global + their branches.
    if (user?.isSuper) {
      if (query.branch === 'global') filter.branch = { $exists: false };
      else if (query.branch) filter.branch = new Types.ObjectId(String(query.branch));
    } else {
      const assigned = (user?.branches || []).map((b: string) => new Types.ObjectId(b));
      if (query.branch) {
        this.scope.assert(user, String(query.branch));
        filter.branch = new Types.ObjectId(String(query.branch));
      } else {
        filter.$or = [{ branch: { $exists: false } }, { branch: { $in: assigned } }];
      }
    }
    if (query.audience) filter.audience = query.audience;
    else if (forPortal) filter.audience = { $in: this.audienceFor(user) };
    if (query.status) filter.status = query.status;
    else if (forPortal) filter.status = 'published';
    const now = new Date();
    if (forPortal) filter.$and = [...(filter.$and as any[] || []), { $or: [{ expiresAt: { $exists: false } }, { expiresAt: null }, { expiresAt: { $gt: now } }] }];
    const sort = getSort(query as any, ['publishedAt', 'createdAt', 'pinned'], { pinned: -1, publishedAt: -1 });
    const [items, total] = await Promise.all([
      this.model.find(filter).sort(sort).skip(skip).limit(limit).populate('branch', 'name code').lean(),
      this.model.countDocuments(filter),
    ]);
    return paged(items, total, page, limit);
  }

  async create(dto: NoticeDto, user: any) {
    let branch: Types.ObjectId | undefined;
    if (dto.branch) {
      this.scope.assert(user, dto.branch);
      branch = new Types.ObjectId(dto.branch);
    } else if (!user?.isSuper) {
      // Scoped staff may create only branch notices for their own branches
      const assigned = user?.branches || [];
      if (assigned.length === 1) branch = new Types.ObjectId(assigned[0]);
      else throw new BadRequestException('Global notice তৈরি করতে Owner/Admin হতে হবে — অথবা একটি branch বেছে নিন');
    }
    const doc = await this.model.create({
      ...dto,
      branch,
      expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : undefined,
      publishedAt: new Date(),
      createdBy: new Types.ObjectId(user.id),
    });
    await this.audit.log({ actorId: user.id, actorLabel: user.email, action: 'NOTICE_PUBLISHED', module: 'notices', targetId: String(doc._id), branch: dto.branch || 'global', after: { title: doc.title, audience: doc.audience } });
    return doc.toJSON();
  }

  async update(id: string, dto: Partial<NoticeDto>, user: any) {
    const doc = await this.model.findById(id);
    if (!doc) throw new NotFoundException('Notice পাওয়া যায়নি');
    if (doc.branch) this.scope.assert(user, doc.branch);
    else if (!user?.isSuper) throw new NotFoundException('Global notice সম্পাদনা করা যাবে না');
    Object.assign(doc, { ...dto, expiresAt: dto.expiresAt !== undefined ? (dto.expiresAt ? new Date(dto.expiresAt) : null) : doc.expiresAt });
    await doc.save();
    return doc.toJSON();
  }

  async remove(id: string, user: any) {
    const doc = await this.model.findById(id);
    if (!doc) throw new NotFoundException('Notice পাওয়া যায়নি');
    if (doc.branch) this.scope.assert(user, doc.branch);
    else if (!user?.isSuper) throw new NotFoundException('Global notice মুছা যাবে না');
    await doc.deleteOne();
    return { deleted: true };
  }
}

@Controller('notices')
export class NoticesController {
  constructor(private readonly service: NoticesService) {}

  @Get() @Permissions('notices.read')
  list(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.list(query, user);
  }

  @Get('feed')
  feed(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.list(query, user, true);
  }

  @Post() @Permissions('notices.manage')
  create(@Body() dto: NoticeDto, @CurrentUser() user: any) {
    return this.service.create(dto, user);
  }

  @Patch(':id') @Permissions('notices.manage')
  update(@Param('id') id: string, @Body() dto: Partial<NoticeDto>, @CurrentUser() user: any) {
    return this.service.update(id, dto, user);
  }

  @Delete(':id') @Permissions('notices.manage')
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.remove(id, user);
  }
}

@Module({
  imports: [MongooseModule.forFeature([{ name: Notice.name, schema: NoticeSchema }])],
  controllers: [NoticesController],
  providers: [NoticesService],
  exports: [NoticesService, MongooseModule],
})
export class NoticesModule {}
