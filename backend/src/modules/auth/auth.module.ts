import { Global, Module } from '@nestjs/common';
import { MongooseModule, Prop, Schema, SchemaFactory, InjectModel } from '@nestjs/mongoose';
import { HydratedDocument, Model, Types } from 'mongoose';
import {
  Controller, Post, Get, Body, HttpCode, Req, Res, UnauthorizedException, BadRequestException,
} from '@nestjs/common';
import { IsEmail, IsString, MinLength, Matches } from 'class-validator';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import { Response, Request } from 'express';
import { createHash, randomBytes, randomUUID } from 'crypto';
import * as bcrypt from 'bcryptjs';
import { baseSchemaOptions } from '../../common/utils/money';
import { Public, Permissions, CurrentUser } from '../../common/decorators';
import { UsersService } from '../users/users.module';
import { AuditService } from '../../common/audit.service';
import { MailerService } from '../../common/mailer.service';

/* ---------- Schemas ---------- */
export type RefreshTokenDocument = HydratedDocument<RefreshToken>;
@Schema({ ...baseSchemaOptions, collection: 'refreshTokens' })
export class RefreshToken {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  user: Types.ObjectId;

  @Prop({ required: true, unique: true, index: true })
  jti: string;

  @Prop({ required: true, unique: true })
  tokenHash: string;

  @Prop({ required: true })
  expiresAt: Date;

  @Prop()
  revokedAt?: Date;

  @Prop()
  replacedBy?: string;

  @Prop()
  ip?: string;

  @Prop()
  userAgent?: string;
}
export const RefreshTokenSchema = SchemaFactory.createForClass(RefreshToken);
RefreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // TTL cleanup

export type ResetTokenDocument = HydratedDocument<ResetToken>;
@Schema({ ...baseSchemaOptions, collection: 'resetTokens' })
export class ResetToken {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  user: Types.ObjectId;

  @Prop({ required: true, unique: true })
  tokenHash: string;

  @Prop({ required: true })
  expiresAt: Date;

  @Prop()
  usedAt?: Date;
}
export const ResetTokenSchema = SchemaFactory.createForClass(ResetToken);
ResetTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

/* ---------- DTOs ---------- */
export class LoginDto {
  @IsEmail() email: string;
  @IsString() @MinLength(1) password: string;
}
export class RefreshDto {
  @IsString() refreshToken?: string;
}
export class ForgotPasswordDto {
  @IsEmail() email: string;
}
export class ResetPasswordDto {
  @IsString() token: string;
  @IsString() @MinLength(8)
  @Matches(/(?=.*[A-Z])(?=.*\d)/, { message: 'পাসওয়ার্ডে অন্তত একটি বড় হাতের অক্ষর ও একটি সংখ্যা থাকতে হবে' })
  password: string;
}

export class AuthService {
  constructor(
    @InjectModel(RefreshToken.name) private readonly refreshModel: Model<RefreshToken>,
    @InjectModel(ResetToken.name) private readonly resetModel: Model<ResetToken>,
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
    private readonly mailer: MailerService,
  ) {}

  private hash(value: string) {
    return createHash('sha256').update(value).digest('hex');
  }

  private async signPair(userId: string, meta: { ip?: string; userAgent?: string }) {
    const access = await this.jwt.signAsync(
      { sub: userId, typ: 'access' },
      { secret: this.config.get('JWT_ACCESS_SECRET'), expiresIn: this.config.get('JWT_ACCESS_EXPIRES') || '15m' },
    );
    const jti = randomUUID();
    const refresh = await this.jwt.signAsync(
      { sub: userId, typ: 'refresh', jti },
      { secret: this.config.get('JWT_REFRESH_SECRET'), expiresIn: this.config.get('JWT_REFRESH_EXPIRES') || '7d' },
    );
    await this.refreshModel.create({
      user: new Types.ObjectId(userId),
      jti,
      tokenHash: this.hash(refresh),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      ip: meta.ip,
      userAgent: meta.userAgent,
    });
    return { access, refresh };
  }

  private setRefreshCookie(res: Response, token: string) {
    const isProd = this.config.get('NODE_ENV') === 'production';
    res.cookie('refresh_token', token, {
      httpOnly: true,
      secure: isProd,
      sameSite: (this.config.get('COOKIE_SAME_SITE') as any) || 'lax',
      path: '/api/v1/auth',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }

  async login(dto: LoginDto, res: Response, meta: { ip?: string; userAgent?: string }) {
    const { user, reason } = await this.users.validateCredentials(dto.email, dto.password);
    if (!user) {
      await this.audit.log({ actorLabel: dto.email.toLowerCase(), action: 'LOGIN_FAILED', module: 'auth', ip: meta.ip, userAgent: meta.userAgent, after: { reason } });
      if (reason === 'locked') throw new UnauthorizedException('পরপর একাধিকবার ভুল পাসওয়ার্ডের কারণে একাউন্ট ১৫ মিনিটের জন্য লক করা হয়েছে');
      if (reason === 'inactive') throw new UnauthorizedException('আপনার একাউন্টটি নিষ্ক্রিয়');
      throw new UnauthorizedException('ইমেইল অথবা পাসওয়ার্ড ভুল হয়েছে');
    }
    const { access, refresh } = await this.signPair(String(user._id), meta);
    this.setRefreshCookie(res, refresh);
    await this.audit.log({ actorId: String(user._id), actorLabel: user.email, action: 'LOGIN', module: 'auth', ip: meta.ip, userAgent: meta.userAgent });
    return {
      accessToken: access,
      refreshToken: refresh, // SPA convenience; production can rely on the httpOnly cookie
      user: this.users.publicUser(user),
    };
  }

  /** Refresh-token rotation with reuse detection. */
  async refresh(token: string | undefined, res: Response, meta: { ip?: string; userAgent?: string }) {
    if (!token) throw new UnauthorizedException('Refresh token নেই');
    let payload: any;
    try {
      payload = await this.jwt.verifyAsync(token, { secret: this.config.get('JWT_REFRESH_SECRET') });
    } catch {
      throw new UnauthorizedException('Refresh token অবৈধ');
    }
    if (payload?.typ !== 'refresh') throw new UnauthorizedException('Refresh token অবৈধ');

    const stored = await this.refreshModel.findOne({ jti: payload.jti });
    if (!stored) throw new UnauthorizedException('সেশন পাওয়া যায়নি, আবার লগইন করুন');

    if (stored.revokedAt) {
      // Reuse of a rotated token → compromise suspected: kill ALL sessions of this user.
      await this.refreshModel.updateMany({ user: stored.user, revokedAt: { $exists: false } }, { $set: { revokedAt: new Date() } });
      throw new UnauthorizedException('এই সেশনের টোকেন আবার ব্যবহারের চেষ্টা হয়েছে। নিরাপত্তার স্বার্থে সব সেশন বন্ধ করা হয়েছে।');
    }
    if (stored.tokenHash !== this.hash(token)) throw new UnauthorizedException('Refresh token অমিল');
    if (stored.expiresAt.getTime() < Date.now()) throw new UnauthorizedException('Refresh token মেয়াদোত্তীর্ণ');

    const ctx = await this.users.findAuthContext(String(stored.user));
    if (!ctx) throw new UnauthorizedException('একাউন্ট নিষ্ক্রিয়');

    const next = await this.signPair(String(stored.user), meta);
    stored.revokedAt = new Date();
    try {
      const decoded: any = this.jwt.decode(next.refresh);
      stored.replacedBy = decoded?.jti;
    } catch { /* non-fatal */ }
    await stored.save();

    this.setRefreshCookie(res, next.refresh);
    return { accessToken: next.access, refreshToken: next.refresh };
  }

  async logout(userId: string | undefined, res: Response) {
    if (userId) {
      await this.refreshModel.updateMany({ user: new Types.ObjectId(userId), revokedAt: { $exists: false } }, { $set: { revokedAt: new Date() } });
    }
    res.clearCookie('refresh_token', { path: '/api/v1/auth' });
    return { loggedOut: true };
  }

  async forgotPassword(dto: ForgotPasswordDto, meta: { ip?: string }) {
    const email = dto.email.toLowerCase().trim();
    const user = await this.users.findByEmailWithSecret(email);
    // Always answer the same way to avoid account enumeration.
    const generic = { message: 'যদি এই ইমেইলে একাউন্ট থাকে, পাসওয়ার্ড রিসেট লিংক পাঠানো হবে' };
    if (!user) return generic;
    const raw = randomBytes(32).toString('hex');
    await this.resetModel.create({ user: user._id, tokenHash: this.hash(raw), expiresAt: new Date(Date.now() + 60 * 60 * 1000) });
    // Send the reset link via SMTP when configured; otherwise keep the dev fallback.
    const isDev = this.config.get('NODE_ENV') !== 'production';
    const clientUrl = String(this.config.get('CLIENT_URL') ?? 'http://localhost:3000').replace(/\/$/, '');
    const resetUrl = `${clientUrl}/reset-password?token=${raw}`;
    const sent = await this.mailer.sendPasswordReset(email, resetUrl);
    if (!sent && isDev) {
      console.log(`[mail] password reset link for ${email}: ${resetUrl}`);
    }
    await this.audit.log({ actorId: String(user._id), actorLabel: email, action: 'PASSWORD_RESET_REQUESTED', module: 'auth', ip: meta.ip });
    return isDev ? { ...generic, devResetToken: raw } : generic;
  }

  async resetPassword(dto: ResetPasswordDto, meta: { ip?: string }) {
    const tokenHash = this.hash(dto.token);
    const record = await this.resetModel.findOne({ tokenHash, usedAt: { $exists: false } });
    if (!record || record.expiresAt.getTime() < Date.now()) {
      throw new BadRequestException('রিসেট লিংক অবৈধ অথবা মেয়াদোত্তীর্ণ');
    }
    const passwordHash = await bcrypt.hash(dto.password, 10);
    await this.users.updatePassword(String(record.user), passwordHash);
    record.usedAt = new Date();
    await record.save();
    // Revoke all active sessions after a password reset.
    await this.refreshModel.updateMany({ user: record.user, revokedAt: { $exists: false } }, { $set: { revokedAt: new Date() } });
    this.users.invalidateAuthContext(String(record.user));
    await this.audit.log({ actorId: String(record.user), actorLabel: 'user', action: 'PASSWORD_RESET_COMPLETED', module: 'auth', ip: meta.ip });
    return { message: 'পাসওয়ার্ড রিসেট সফল হয়েছে। নতুন পাসওয়ার্ড দিয়ে লগইন করুন।' };
  }
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('login') @HttpCode(200)
  login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return this.auth.login(dto, res, { ip: req.ip, userAgent: String(req.headers['user-agent'] || '') });
  }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('refresh') @HttpCode(200)
  refresh(@Body() body: RefreshDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const cookieToken = (req as any).cookies?.refresh_token;
    return this.auth.refresh(body?.refreshToken || cookieToken, res, { ip: req.ip, userAgent: String(req.headers['user-agent'] || '') });
  }

  @Post('logout') @HttpCode(200)
  logout(@CurrentUser() user: any, @Res({ passthrough: true }) res: Response) {
    return this.auth.logout(user?.id, res);
  }

  @Get('me')
  me(@CurrentUser() user: any) {
    return user;
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('forgot-password') @HttpCode(200)
  forgot(@Body() dto: ForgotPasswordDto, @Req() req: Request) {
    return this.auth.forgotPassword(dto, { ip: req.ip });
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('reset-password') @HttpCode(200)
  reset(@Body() dto: ResetPasswordDto, @Req() req: Request) {
    return this.auth.resetPassword(dto, { ip: req.ip });
  }
}

@Global()
@Module({
  imports: [MongooseModule.forFeature([
    { name: RefreshToken.name, schema: RefreshTokenSchema },
    { name: ResetToken.name, schema: ResetTokenSchema },
  ])],
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthService, MongooseModule],
})
export class AuthModule {}
