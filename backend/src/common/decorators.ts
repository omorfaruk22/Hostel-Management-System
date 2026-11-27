import { SetMetadata, createParamDecorator, ExecutionContext } from '@nestjs/common';

/** Marks an endpoint as public (skips JWT auth). */
export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/** Requires the authenticated user to carry ALL listed permissions (or '*'). */
export const PERMISSIONS_KEY = 'requiredPermissions';
export const Permissions = (...permissions: string[]) => SetMetadata(PERMISSIONS_KEY, permissions);

/** Injects the authenticated user context attached by JwtAuthGuard. */
export const CurrentUser = createParamDecorator((data: string | undefined, ctx: ExecutionContext) => {
  const request = ctx.switchToHttp().getRequest();
  const user = request?.user;
  return data ? user?.[data] : user;
});
