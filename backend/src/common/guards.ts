import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { IS_PUBLIC_KEY, PERMISSIONS_KEY } from './decorators';
import { UsersService } from '../modules/users/users.module';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly users: UsersService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [ctx.getHandler(), ctx.getClass()]);
    const req = ctx.switchToHttp().getRequest();
    const auth: string | undefined = req.headers?.authorization;

    if (auth?.startsWith('Bearer ')) {
      try {
        const payload = await this.jwt.verifyAsync(auth.slice(7), {
          secret: this.config.get<string>('JWT_ACCESS_SECRET'),
        });
        if (payload?.typ !== 'access') throw new Error('wrong token type');
        const authCtx = await this.users.findAuthContext(payload.sub);
        if (authCtx) {
          req.user = authCtx;
        } else if (!isPublic) {
          throw new UnauthorizedException('একাউন্ট নিষ্ক্রিয় অথবা সেশন মেয়াদোত্তীর্ণ');
        }
      } catch (err) {
        if (err instanceof UnauthorizedException) throw err;
        if (!isPublic) throw new UnauthorizedException('সেশন মেয়াদোত্তীর্ণ অথবা অবৈধ টোকেন');
      }
    }

    if (!req.user && !isPublic) throw new UnauthorizedException('লগইন প্রয়োজন');
    return true;
  }
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [ctx.getHandler(), ctx.getClass()]);
    if (!required || required.length === 0) return true;
    const req = ctx.switchToHttp().getRequest();
    const user = req.user;
    if (!user) throw new UnauthorizedException('লগইন প্রয়োজন');
    const perms: string[] = user.permissions || [];
    if (perms.includes('*')) return true;
    const ok = required.every((p) => perms.includes(p));
    if (!ok) throw new ForbiddenException('এই কাজটি করার অনুমতি আপনার নেই');
    return true;
  }
}
