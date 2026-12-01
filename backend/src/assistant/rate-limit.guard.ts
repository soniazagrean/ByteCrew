import { CanActivate, ExecutionContext, HttpException, HttpStatus, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Response } from 'express';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { AssistantRateLimiter } from './rate-limiter.service';

@Injectable()
export class AssistantRateLimitGuard implements CanActivate {
  constructor(private readonly rateLimiter: AssistantRateLimiter) {}

  canActivate(context: ExecutionContext): boolean {
    const http = context.switchToHttp();
    const user = http.getRequest<{ user?: AuthUser }>().user;
    if (!user) {
      throw new UnauthorizedException();
    }
    const decision = this.rateLimiter.consume(user.id);
    if (decision.allowed) {
      return true;
    }

    http.getResponse<Response>().setHeader('Retry-After', String(decision.retryAfterSeconds));
    const message =
      decision.reason === 'minute'
        ? 'You are sending messages too quickly. Please wait a moment and try again.'
        : 'You have reached the daily assistant limit. Please come back tomorrow.';
    throw new HttpException(
      { message, retryAfterSeconds: decision.retryAfterSeconds },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
