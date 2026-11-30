import { createParamDecorator, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { UserRole } from '@prisma/client';

/** The logged-in user, read from the access token by JwtAuthGuard. */
export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
}

/**
 * Injects the logged-in user into a route handler:
 *
 *   @UseGuards(JwtAuthGuard)
 *   @Get('mine')
 *   findMine(@CurrentUser() user: AuthUser) { ... user.id ... }
 *
 * Only works on routes protected by JwtAuthGuard.
 */
export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext): AuthUser => {
  const request = context.switchToHttp().getRequest<{ user?: AuthUser }>();
  if (!request.user) {
    // The route is missing @UseGuards(JwtAuthGuard); fail closed instead of running without a user.
    throw new UnauthorizedException();
  }
  return request.user;
});
