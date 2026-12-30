import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { TokensService } from './tokens.service';
import { AuthTokensService } from './auth-tokens.service';
import { EmailService } from '../integrations/email/email.service';

/**
 * Global, so any module can protect routes with @UseGuards(JwtAuthGuard)
 * without importing AuthModule (the guard needs TokensService).
 */
@Global()
@Module({
  imports: [JwtModule.register({})],
  controllers: [AuthController],
  providers: [AuthService, TokensService, AuthTokensService, EmailService],
  exports: [TokensService, AuthService, AuthTokensService],
})
export class AuthModule {}
