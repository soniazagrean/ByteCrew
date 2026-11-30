import { Global, Module, UnauthorizedException } from '@nestjs/common';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { TokensService } from '../tokens.service';

const TOKEN_PREFIX = 'test-access-token.';

export const bearerFor = (userId: string): string => `Bearer ${TOKEN_PREFIX}${userId}`;

const fakeTokens: Pick<TokensService, 'verifyAccessToken'> = {
  async verifyAccessToken(token: string): Promise<AuthUser> {
    if (!token.startsWith(TOKEN_PREFIX)) {
      throw new UnauthorizedException('Invalid or expired access token.');
    }
    return { id: token.slice(TOKEN_PREFIX.length), email: 'student@stud.ubbcluj.ro', role: 'student' };
  },
};

@Global()
@Module({
  providers: [{ provide: TokensService, useValue: fakeTokens }],
  exports: [TokensService],
})
export class FakeAuthModule {}
