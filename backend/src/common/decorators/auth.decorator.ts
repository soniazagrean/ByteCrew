import { applyDecorators, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiForbiddenResponse, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { RolesGuard } from '../guards/roles.guard';
import { Roles } from './roles.decorator';

/**
 * Combines JWT authentication + optional role-based authorization + Swagger docs.
 *
 * Usage:
 *   @Auth()                 -> any authenticated user (student or admin)
 *   @Auth(UserRole.admin)   -> only admins
 */
export function Auth(...roles: UserRole[]) {
  if (roles.length === 0) {
    return applyDecorators(
      UseGuards(JwtAuthGuard),
      ApiBearerAuth(),
      ApiUnauthorizedResponse({ description: 'Missing or invalid access token.' }),
    );
  }

  return applyDecorators(
    Roles(...roles),
    UseGuards(JwtAuthGuard, RolesGuard),
    ApiBearerAuth(),
    ApiUnauthorizedResponse({ description: 'Missing or invalid access token.' }),
    ApiForbiddenResponse({ description: 'Insufficient role permissions.' }),
  );
}