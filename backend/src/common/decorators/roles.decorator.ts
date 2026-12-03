import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
import { UserRole } from '@prisma/client';

export const ROLES_KEY = 'roles';

/**
 * Restricts a controller or route handler to users with one of the specified roles.
 * Must be paired with JwtAuthGuard and RolesGuard (or use @Auth(...roles)).
 *
 * Example:
 *   @Roles(UserRole.admin)
 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
