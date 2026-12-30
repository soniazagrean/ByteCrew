import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

export interface SendEmailInput {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

type EmailProvider = 'smtp' | 'sendgrid' | 'log-only';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly provider: EmailProvider;
  private readonly transporter: nodemailer.Transporter | null;
  private readonly sendGridApiKey: string | null;
  private readonly fromAddress: string;

  constructor() {
    this.fromAddress =
      process.env.EMAIL_FROM ??
      process.env.SMTP_FROM ??
      'CampusPulse <no-reply@campuspulse.local>';

    const sendGridKey = process.env.SENDGRID_API_KEY?.trim() || null;
    const host = process.env.SMTP_HOST?.trim();
    const port = Number(process.env.SMTP_PORT ?? 587);
    const user = process.env.SMTP_USER?.trim();
    const pass = process.env.SMTP_PASS?.trim();

    if (sendGridKey) {
      this.provider = 'sendgrid';
      this.sendGridApiKey = sendGridKey;
      this.transporter = null;
    } else if (host && user && pass) {
      this.provider = 'smtp';
      this.sendGridApiKey = null;
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      });
    } else {
      this.provider = 'log-only';
      this.sendGridApiKey = null;
      this.transporter = null;
      this.logger.warn(
        'No SENDGRID_API_KEY or SMTP credentials configured; email delivery is in log-only mode.',
      );
    }
  }

  getProvider(): EmailProvider {
    return this.provider;
  }

  isConfigured(): boolean {
    return this.provider !== 'log-only';
  }

  async send(input: SendEmailInput): Promise<boolean> {
    if (this.provider === 'sendgrid' && this.sendGridApiKey) {
      return this.sendViaSendGrid(input);
    }

    if (this.provider === 'smtp' && this.transporter) {
      return this.sendViaSmtp(input);
    }

    this.logger.log(`[DRY-RUN email] to=${input.to} subject="${input.subject}"`);
    return false;
  }

  async sendVerificationEmail(
    to: string,
    verificationUrl: string,
  ): Promise<boolean> {
    const subject = 'Verify your CampusPulse email address';
    const text = `Welcome to CampusPulse! Verify your email by opening this link: ${verificationUrl}`;
    const html = `<p>Welcome to CampusPulse!</p><p><a href="${verificationUrl}">Click here to verify your email address</a>.</p>`;

    return this.send({ to, subject, text, html });
  }

  private async sendViaSmtp(input: SendEmailInput): Promise<boolean> {
    try {
      await this.transporter!.sendMail({
        from: this.fromAddress,
        to: input.to,
        subject: input.subject,
        text: input.text,
        html: input.html,
      });
      return true;
    } catch (error) {
      this.logger.error(
        `SMTP send failed for ${input.to}: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
      return false;
    }
  }

  private async sendViaSendGrid(input: SendEmailInput): Promise<boolean> {
    try {
      const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.sendGridApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          personalizations: [{ to: [{ email: input.to }] }],
          from: { email: this.fromAddress },
          subject: input.subject,
          content: [
            { type: 'text/plain', value: input.text },
            ...(input.html ? [{ type: 'text/html', value: input.html }] : []),
          ],
        }),
      });

      if (!response.ok) {
        this.logger.error(
          `SendGrid API rejected email to ${input.to} (${response.status})`,
        );
        return false;
      }

      return true;
    } catch (error) {
      this.logger.error(
        `SendGrid send failed for ${input.to}: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
      return false;
    }
  }
}
