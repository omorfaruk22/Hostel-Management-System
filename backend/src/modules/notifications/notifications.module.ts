import { Module, Controller, Get, Post, Patch, Delete, Param, Query, NotFoundException, Body } from '@nestjs/common';
import { MongooseModule, InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { Notification, NotificationSchema } from './notification.schema';
import { getPagination, paged, getSort } from '../../common/pagination';
import { Permissions, CurrentUser, Public } from '../../common/decorators';

export class NotificationsService {
  constructor(@InjectModel(Notification.name) private readonly model: Model<Notification>) {}

  /** Creates an in-app notification for a user. Safe to fire-and-forget. */
  async notify(recipient: string | Types.ObjectId, data: { title: string; body: string; type?: string; link?: string; branch?: string | Types.ObjectId }) {
    try {
      await this.model.create({
        recipient: new Types.ObjectId(String(recipient)),
        title: data.title,
        body: data.body,
        type: data.type || 'info',
        link: data.link || '',
        branch: data.branch ? new Types.ObjectId(String(data.branch)) : undefined,
      });
      return { created: true };
    } catch {
      return { created: false };
    }
  }

  async mine(query: Record<string, unknown>, user: any) {
    const { page, limit, skip } = getPagination(query as any);
    const filter: Record<string, unknown> = { recipient: new Types.ObjectId(user.id) };
    if (query.unread === 'true') filter.read = false;
    if (query.type) filter.type = query.type;
    const [items, total, unread] = await Promise.all([
      this.model.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      this.model.countDocuments(filter),
      this.model.countDocuments({ recipient: new Types.ObjectId(user.id), read: false }),
    ]);
    return { ...paged(items, total, page, limit), unread };
  }

  unreadCount(user: any) {
    return this.model.countDocuments({ recipient: new Types.ObjectId(user.id), read: false });
  }

  async markRead(id: string, user: any) {
    const doc = await this.model.findOneAndUpdate({ _id: id, recipient: new Types.ObjectId(user.id) }, { read: true }, { new: true }).lean();
    if (!doc) throw new NotFoundException('Notification পাওয়া যায়নি');
    return doc;
  }

  async markAllRead(user: any) {
    const res = await this.model.updateMany({ recipient: new Types.ObjectId(user.id), read: false }, { read: true });
    return { updated: res.modifiedCount };
  }

  async remove(id: string, user: any) {
    await this.model.deleteOne({ _id: id, recipient: new Types.ObjectId(user.id) });
    return { deleted: true };
  }
}

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Get('mine')
  mine(@Query() query: Record<string, unknown>, @CurrentUser() user: any) {
    return this.service.mine(query, user);
  }

  @Get('unread-count')
  unreadCount(@CurrentUser() user: any) {
    return this.service.unreadCount(user).then((count) => ({ count }));
  }

  @Patch(':id/read')
  markRead(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.markRead(id, user);
  }

  @Post('read-all')
  markAllRead(@CurrentUser() user: any) {
    return this.service.markAllRead(user);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.service.remove(id, user);
  }
}

@Module({
  imports: [MongooseModule.forFeature([{ name: Notification.name, schema: NotificationSchema }])],
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService, MongooseModule],
})
export class NotificationsModule {}
