import { Module, Controller, Get, Post, Patch, Body, Param, Query, NotFoundException } from '@nestjs/common';
import { MongooseModule, InjectModel, Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Model } from 'mongoose';
import { IsBoolean, IsEmail, IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { Throttle } from '@nestjs/throttler';
import { Settings, SettingsSchema } from './settings.schema';
import { baseSchemaOptions } from '../../common/utils/money';
import { Permissions, Public, CurrentUser } from '../../common/decorators';
import { getPagination, paged, searchFilter, getSort } from '../../common/pagination';
import { AuditService } from '../../common/audit.service';

export type ContactMessageDocument = HydratedDocument<ContactMessage>;
@Schema({ ...baseSchemaOptions, collection: 'contactMessages' })
export class ContactMessage {
  @Prop({ required: true, trim: true }) name: string;
  @Prop({ lowercase: true, trim: true }) email?: string;
  @Prop({ trim: true }) phone?: string;
  @Prop({ required: true, trim: true }) subject: string;
  @Prop({ required: true }) message: string;
  @Prop({ default: 'new', enum: ['new', 'read', 'resolved'], index: true }) status: string;
}
export const ContactMessageSchema = SchemaFactory.createForClass(ContactMessage);

class UpdateSettingsDto {
  @IsOptional() @IsString() orgName?: string;
  @IsOptional() @IsString() logo?: string;
  @IsOptional() @IsString() contactEmail?: string;
  @IsOptional() @IsString() contactPhone?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @IsString() website?: string;
  @IsOptional() @IsString() currency?: string;
  @IsOptional() @IsString() timezone?: string;
  @IsOptional() @IsEnum(['bn', 'en']) language?: string;
  @IsOptional() @IsString() invoicePrefix?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(28) invoiceDueDays?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) lateFeeFlat?: number;
  @IsOptional() @Type(() => Number) @Min(0) @Max(100) lateFeePercent?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) graceDays?: number;
  @IsOptional() @IsBoolean() notifyEmail?: boolean;
  @IsOptional() @IsBoolean() notifySms?: boolean;
  @IsOptional() @Type(() => Number) @IsInt() @Min(6) passwordMinLength?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(5) sessionTimeoutMinutes?: number;
  @IsOptional() @IsString() backupNotes?: string;
}
class ContactDto {
  @IsString() name: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() phone?: string;
  @IsString() subject: string;
  @IsString() message: string;
}

export class SettingsService {
  constructor(
    @InjectModel(Settings.name) private readonly model: Model<Settings>,
    @InjectModel(ContactMessage.name) private readonly contactModel: Model<ContactMessage>,
    private readonly audit: AuditService,
  ) {}

  async get(): Promise<any> {
    const doc = await this.model.findOneAndUpdate(
      { key: 'org' },
      { $setOnInsert: { key: 'org' } },
      { new: true, upsert: true },
    ).lean();
    return doc;
  }

  async invoiceDefaults() {
    const s = await this.get();
    return { invoicePrefix: s.invoicePrefix || 'INV', invoiceDueDays: s.invoiceDueDays ?? 7, lateFeeFlat: s.lateFeeFlat ?? 50, lateFeePercent: s.lateFeePercent ?? 0, graceDays: s.graceDays ?? 5 };
  }

  async update(dto: UpdateSettingsDto, actor: any) {
    const before = await this.get();
    const doc = await this.model.findOneAndUpdate({ key: 'org' }, { $set: dto }, { new: true, runValidators: true }).lean();
    await this.audit.log({ actorId: actor?.id, actorLabel: actor?.email, action: 'SETTINGS_UPDATED', module: 'settings', before: { orgName: before.orgName, language: before.language }, after: dto });
    return doc;
  }

  async publicInfo() {
    const s = await this.get();
    return { orgName: s.orgName, logo: s.logo, currency: s.currency, language: s.language, contactEmail: s.contactEmail, contactPhone: s.contactPhone, address: s.address, website: s.website, timezone: s.timezone };
  }

  async contact(dto: ContactDto) {
    const doc = await this.contactModel.create(dto);
    return { received: true, id: String(doc._id) };
  }

  contactMessages(query: Record<string, unknown>) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = {
      ...searchFilter(query.search as string, ['name', 'subject', 'message']),
    };
    if (query.status) filter.status = query.status;
    const sort = getSort(query as any, ['createdAt']);
    return Promise.all([
      this.contactModel.find(filter).sort(sort).skip(skip).limit(limit).lean(),
      this.contactModel.countDocuments(filter),
    ]).then(([items, total]) => paged(items, total, page, limit));
  }

  async setContactStatus(id: string, status: string, actor: any) {
    const doc = await this.contactModel.findByIdAndUpdate(id, { status }, { new: true }).lean();
    if (!doc) throw new NotFoundException('বার্তা পাওয়া যায়নি');
    return doc;
  }
}

@Controller('settings')
export class SettingsController {
  constructor(private readonly service: SettingsService) {}

  @Public()
  @Get('public')
  publicInfo() {
    return this.service.publicInfo();
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('contact')
  contact(@Body() dto: ContactDto) {
    return this.service.contact(dto);
  }

  @Get() @Permissions('settings.read')
  get() {
    return this.service.get();
  }

  @Patch() @Permissions('settings.manage')
  update(@Body() dto: UpdateSettingsDto, @CurrentUser() user: any) {
    return this.service.update(dto, user);
  }

  @Get('contact-messages') @Permissions('settings.manage')
  contactMessages(@Query() query: Record<string, unknown>) {
    return this.service.contactMessages(query);
  }

  @Patch('contact-messages/:id') @Permissions('settings.manage')
  setContactStatus(@Param('id') id: string, @Body('status') status: string) {
    return this.service.setContactStatus(id, status, null);
  }
}

@Module({
  imports: [MongooseModule.forFeature([
    { name: Settings.name, schema: SettingsSchema },
    { name: ContactMessage.name, schema: ContactMessageSchema },
  ])],
  controllers: [SettingsController],
  providers: [SettingsService],
  exports: [SettingsService, MongooseModule],
})
export class SettingsModule {}
