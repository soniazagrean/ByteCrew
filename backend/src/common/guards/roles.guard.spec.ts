import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '@prisma/client';
import { AuthUser } from '../decorators/current-user.decorator';
import { RolesGuard } from './roles.guard';

describe('RolesGuard', () => {
  let reflector: { getAllAndOverride: jest.Mock };
  let guard: RolesGuard;

  beforeEach(() => {
    reflector = {
      getAllAndOverride: jest.fn(),
    };
    guard = new RolesGuard(reflector as unknown as Reflector);
  });

  function mockContext(user?: AuthUser): ExecutionContext {
    return {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    } as unknown as ExecutionContext;
  }

  it('allows access when no @Roles metadata is defined', () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);

    expect(guard.canActivate(mockContext())).toBe(true);
  });

  it('allows access when @Roles metadata is an empty array', () => {
    reflector.getAllAndOverride.mockReturnValue([]);

    expect(guard.canActivate(mockContext())).toBe(true);
  });

  it('throws UnauthorizedException (401) when @Roles is set but request.user is missing', () => {
    reflector.getAllAndOverride.mockReturnValue([UserRole.admin]);

    expect(() => guard.canActivate(mockContext(undefined))).toThrow(UnauthorizedException);
  });

  it('throws ForbiddenException (403) when user role does not match required roles', () => {
    reflector.getAllAndOverride.mockReturnValue([UserRole.admin]);
    const student: AuthUser = {
      id: 'user-1',
      email: 'student@stud.ubbcluj.ro',
      role: UserRole.student,
    };

    expect(() => guard.canActivate(mockContext(student))).toThrow(ForbiddenException);
  });

  it('allows access when user role matches required role', () => {
    reflector.getAllAndOverride.mockReturnValue([UserRole.admin]);
    const admin: AuthUser = {
      id: 'admin-1',
      email: 'admin@stud.ubbcluj.ro',
      role: UserRole.admin,
    };

    expect(guard.canActivate(mockContext(admin))).toBe(true);
  });

  it('allows access when user role is one of multiple allowed roles', () => {
    reflector.getAllAndOverride.mockReturnValue([UserRole.student, UserRole.admin]);
    const student: AuthUser = {
      id: 'user-1',
      email: 'student@stud.ubbcluj.ro',
      role: UserRole.student,
    };

    expect(guard.canActivate(mockContext(student))).toBe(true);
  });
});