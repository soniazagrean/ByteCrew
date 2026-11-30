import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import type { Request } from 'express';
import { Observable, catchError, from, map, mergeMap, throwError } from 'rxjs';
import { discardReelUploads } from './reel-upload.storage';

@Injectable()
export class TempUploadCleanupInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<Request>();

    return next.handle().pipe(
      mergeMap((value) => from(discardReelUploads(request)).pipe(map(() => value))),
      catchError((error: unknown) => from(discardReelUploads(request)).pipe(mergeMap(() => throwError(() => error)))),
    );
  }
}
