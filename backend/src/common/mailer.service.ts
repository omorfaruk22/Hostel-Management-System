import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

export interface SendMailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

/**
 * Thin SMTP mailer. Configured entirely through env vars:
 *   SMTP_HOST, SMTP_PORT, SMTP_SECURE ('true'|'false'), SMTP_USER, SMTP_PASS, MAIL_FROM
 * When SMTP_HOST is missing the mailer is a no-op (callers receive `false`) so the
 * app still boots and dev flows keep working without a mail server.
 */
@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);
  private transporter: nodemailer.Transporter | null = null;

  constructor(private readonly config: ConfigService) {}

  isConfigured(): boolean {
    return Boolean(this.config.get<string>('SMTP_HOST'));
  }

  private getTransporter(): nodemailer.Transporter | null {
    if (!this.isConfigured()) return null;
    if (this.transporter) return this.transporter;
    const port = Number(this.config.get<string>('SMTP_PORT') ?? 587);
    const secure = String(this.config.get<string>('SMTP_SECURE') ?? '').toLowerCase() === 'true' || port === 465;
    const user = this.config.get<string>('SMTP_USER');
    const pass = this.config.get<string>('SMTP_PASS');
    this.transporter = nodemailer.createTransport({
      host: this.config.get<string>('SMTP_HOST'),
      port,
      secure,
      ...(user ? { auth: { user, pass } } : {}),
      connectionTimeout: 10_000,
      socketTimeout: 15_000,
    });
    return this.transporter;
  }

  /** Returns true when the message was accepted by the SMTP server. */
  async send(opts: SendMailOptions): Promise<boolean> {
    const transporter = this.getTransporter();
    if (!transporter) {
      this.logger.warn(`[mail] SMTP not configured — mail to ${opts.to} NOT sent (subject: "${opts.subject}")`);
      return false;
    }
    try {
      const from = this.config.get<string>('MAIL_FROM') ?? this.config.get<string>('SMTP_USER') ?? 'noreply@localhost';
      await transporter.sendMail({ from, ...opts });
      this.logger.log(`[mail] sent "${opts.subject}" to ${opts.to}`);
      return true;
    } catch (err: any) {
      // Never leak SMTP credentials or reset tokens — log the error, not the payload.
      this.logger.error(`[mail] failed to send "${opts.subject}" to ${opts.to}: ${err?.message ?? err}`);
      return false;
    }
  }

  /** Branded password-reset email. */
  async sendPasswordReset(to: string, resetUrl: string): Promise<boolean> {
    const html = `
      <div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px">
        <h2 style="color:#0f766e;margin:0 0 4px">Hostel Management System</h2>
        <p style="color:#475569;margin:0 0 16px;font-size:13px">Password reset request</p>
        <p style="color:#0f172a;font-size:14px">We received a request to reset your password. Click the button below to set a new one. The link expires in 1 hour.</p>
        <a href="${resetUrl}" style="display:inline-block;margin:12px 0;padding:12px 22px;background:#0f766e;color:#fff;text-decoration:none;border-radius:8px;font-weight:bold">Reset password</a>
        <p style="color:#64748b;font-size:12px">If you did not request this, you can safely ignore this email — your password stays the same.</p>
        <p style="color:#94a3b8;font-size:11px;word-break:break-all">Reset link: ${resetUrl}</p>
      </div>`;
    return this.send({ to, subject: 'Reset your password — Hostel Management System', html, text: `Reset your password (link expires in 1 hour): ${resetUrl}` });
  }
}
