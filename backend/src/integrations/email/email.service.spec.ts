import { EmailService } from './email.service';
import {
  generateVerificationToken,
  hashVerificationToken,
  verifyTokenHash,
} from './verification-token.util';

describe('EmailService & verification tokens', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.SENDGRID_API_KEY;
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('uses log-only mode when neither SendGrid nor SMTP is configured', async () => {
    const service = new EmailService();

    expect(service.getProvider()).toBe('log-only');
    expect(service.isConfigured()).toBe(false);

    const sent = await service.sendVerificationEmail(
      'student@ubbcluj.ro',
      'https://campuspulse.local/verify?token=abc',
    );
    expect(sent).toBe(false);
  });

  it('sends email via SendGrid API when SENDGRID_API_KEY is set', async () => {
    process.env.SENDGRID_API_KEY = 'SG.fake-key';
    const fetchSpy = jest
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue({ ok: true, status: 202 } as Response);

    const service = new EmailService();
    expect(service.getProvider()).toBe('sendgrid');

    const sent = await service.send({
      to: 'student@ubbcluj.ro',
      subject: 'Hello',
      text: 'Body',
    });

    expect(sent).toBe(true);
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://api.sendgrid.com/v3/mail/send',
      expect.objectContaining({ method: 'POST' }),
    );
    fetchSpy.mockRestore();
  });

  it('generates and verifies cryptographically secure verification tokens', () => {
    const { rawToken, tokenHash, expiresAt } = generateVerificationToken(12);

    expect(rawToken.length).toBeGreaterThanOrEqual(40);
    expect(tokenHash).toBe(hashVerificationToken(rawToken));
    expect(expiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(verifyTokenHash(rawToken, tokenHash)).toBe(true);
    expect(verifyTokenHash('wrong-token', tokenHash)).toBe(false);
  });
});
