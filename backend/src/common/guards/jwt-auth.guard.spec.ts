import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { TokensService } from '../../auth/tokens.service';
import { JwtAuthGuard } from './jwt-auth.guard';

const createMockContext = (
    authHeader?: string,
): { context: ExecutionContext; request: Record<string, unknown> } => {
    const request: Record<string, unknown> = {
        headers: authHeader !== undefined ? { authorization: authHeader } : {},
    };

    const context = {
        switchToHttp: () => ({
            getRequest: () => request,
        }),
    } as unknown as ExecutionContext;

    return { context, request };
};

describe('JwtAuthGuard', () => {
    let guard: JwtAuthGuard;
    let tokensService: jest.Mocked<Pick<TokensService, 'verifyAccessToken'>>;

    beforeEach(() => {
        tokensService = {
            verifyAccessToken: jest.fn(),
        };
        guard = new JwtAuthGuard(tokensService as unknown as TokensService);
    });

    it('allows access and attaches the user payload when the Bearer token is valid', async () => {
        const payload = { sub: 'user-1', email: 'student@ubbcluj.ro', role: 'USER' };
        tokensService.verifyAccessToken.mockResolvedValue(payload as never);

        const { context, request } = createMockContext('Bearer valid.jwt.token');
        const result = await guard.canActivate(context);

        expect(result).toBe(true);
        expect(tokensService.verifyAccessToken).toHaveBeenCalledWith('valid.jwt.token');
        expect(request.user).toEqual(payload);
    });

    it('throws UnauthorizedException when the Authorization header is missing', async () => {
        const { context } = createMockContext();

        await expect(guard.canActivate(context)).rejects.toThrow(
            UnauthorizedException,
        );
        expect(tokensService.verifyAccessToken).not.toHaveBeenCalled();
    });

    it('throws UnauthorizedException when the Authorization header is not a Bearer token', async () => {
        const { context } = createMockContext('Basic dXNlcjpwYXNz');

        await expect(guard.canActivate(context)).rejects.toThrow(
            UnauthorizedException,
        );
        expect(tokensService.verifyAccessToken).not.toHaveBeenCalled();
    });

    it('throws UnauthorizedException when the Bearer token is empty', async () => {
        const { context } = createMockContext('Bearer ');

        await expect(guard.canActivate(context)).rejects.toThrow(
            UnauthorizedException,
        );
        expect(tokensService.verifyAccessToken).not.toHaveBeenCalled();
    });

    it('throws UnauthorizedException when token verification fails or is expired', async () => {
        tokensService.verifyAccessToken.mockRejectedValue(
            new UnauthorizedException('Token expired'),
        );

        const { context } = createMockContext('Bearer expired.jwt.token');

        await expect(guard.canActivate(context)).rejects.toThrow(
            UnauthorizedException,
        );
    });
});