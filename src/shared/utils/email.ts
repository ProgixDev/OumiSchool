import https from "https";
import nodemailer from "nodemailer";

interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

interface ResendResponse {
  id?: string;
  message?: string;
}

let smtpTransporter: ReturnType<typeof nodemailer.createTransport> | null =
  null;

function httpsJsonRequest<T>(
  requestUrl: string,
  options: https.RequestOptions,
  body?: string,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const req = https.request(requestUrl, options, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk) =>
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)),
      );
      res.on("end", () => {
        const raw = Buffer.concat(chunks).toString("utf8");
        const statusCode = res.statusCode ?? 500;

        if (statusCode < 200 || statusCode >= 300) {
          reject(
            new Error(
              `Email provider request failed with status ${statusCode}: ${raw || "empty response"}`,
            ),
          );
          return;
        }

        if (!raw) {
          resolve({} as T);
          return;
        }

        try {
          resolve(JSON.parse(raw) as T);
        } catch {
          reject(new Error("Email provider returned invalid JSON"));
        }
      });
    });

    req.on("error", (err) => reject(err));
    if (body) req.write(body);
    req.end();
  });
}

function mustReadEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required email configuration: ${name}`);
  }
  return value;
}

function getEmailProvider(): "smtp" | "resend" {
  const provider = process.env.EMAIL_PROVIDER?.trim().toLowerCase();
  if (provider === "smtp" || provider === "resend") {
    return provider;
  }

  // Auto-select based on available config
  if (process.env.SMTP_HOST?.trim()) return "smtp";
  return "resend";
}

function getSmtpTransporter() {
  if (smtpTransporter) return smtpTransporter;

  const host = mustReadEnv("SMTP_HOST");
  const port = Number(process.env.SMTP_PORT ?? "587");
  if (!Number.isFinite(port)) {
    throw new Error("SMTP_PORT must be a valid number");
  }

  const secure = (process.env.SMTP_SECURE ?? "false").toLowerCase() === "true";
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();

  smtpTransporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: user && pass ? { user, pass } : undefined,
  });

  return smtpTransporter;
}

async function sendViaSmtp(input: SendEmailInput): Promise<void> {
  const from = mustReadEnv("EMAIL_FROM");
  const transporter = getSmtpTransporter();
  await transporter.sendMail({
    from,
    to: input.to,
    subject: input.subject,
    html: input.html,
    text: input.text,
  });
}

async function sendViaResend(input: SendEmailInput): Promise<void> {
  const apiKey = mustReadEnv("RESEND_API_KEY");
  const from = mustReadEnv("EMAIL_FROM");

  const payload = JSON.stringify({
    from,
    to: [input.to],
    subject: input.subject,
    html: input.html,
    text: input.text,
  });

  const response = await httpsJsonRequest<ResendResponse>(
    "https://api.resend.com/emails",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(payload),
      },
    },
    payload,
  );

  if (!response.id) {
    throw new Error(
      `Email provider did not return a message id${response.message ? `: ${response.message}` : ""}`,
    );
  }
}

export async function sendEmail(input: SendEmailInput): Promise<void> {
  const provider = getEmailProvider();
  if (provider === "smtp") {
    await sendViaSmtp(input);
    return;
  }
  await sendViaResend(input);
}

function buildResetUrl(token: string): string | null {
  const template = process.env.PASSWORD_RESET_URL_TEMPLATE?.trim();
  if (!template) return null;
  return template.replace("{token}", encodeURIComponent(token));
}

function buildVerifyUrl(token: string): string | null {
  const template = process.env.EMAIL_VERIFY_URL_TEMPLATE?.trim();
  if (!template) return null;
  return template.replace("{token}", encodeURIComponent(token));
}

export async function sendOtpEmail(email: string, code: string): Promise<void> {
  await sendEmail({
    to: email,
    subject: "Your OumiSchool verification code",
    text: `Your verification code is ${code}. It expires in 10 minutes.`,
    html: `
      <p>Your verification code is:</p>
      <h2 style="letter-spacing:2px">${code}</h2>
      <p>This code expires in 10 minutes.</p>
    `,
  });
}

export async function sendPasswordResetEmail(
  email: string,
  codeOrToken: string,
): Promise<void> {
  const isOtpCode = /^\d{6}$/.test(codeOrToken);
  const resetUrl = isOtpCode ? null : buildResetUrl(codeOrToken);
  await sendEmail({
    to: email,
    subject: "Reset your OumiSchool password",
    text: isOtpCode
      ? `Your password reset code is ${codeOrToken}. It expires in 10 minutes.`
      : resetUrl
        ? `Use this link to reset your password: ${resetUrl}`
        : `Use this token to reset your password: ${codeOrToken}`,
    html: isOtpCode
      ? `<p>Your password reset code is:</p><h2 style="letter-spacing:2px">${codeOrToken}</h2><p>This code expires in 10 minutes.</p>`
      : resetUrl
        ? `<p>Use this link to reset your password:</p><p><a href="${resetUrl}">${resetUrl}</a></p>`
        : `<p>Use this token to reset your password:</p><pre>${codeOrToken}</pre>`,
  });
}

export async function sendVerificationEmail(
  email: string,
  token: string,
): Promise<void> {
  const verifyUrl = buildVerifyUrl(token);
  await sendEmail({
    to: email,
    subject: "Verify your OumiSchool email",
    text: verifyUrl
      ? `Verify your email using this link: ${verifyUrl}`
      : `Verify your email with this token: ${token}`,
    html: verifyUrl
      ? `<p>Verify your email using this link:</p><p><a href="${verifyUrl}">${verifyUrl}</a></p>`
      : `<p>Verify your email with this token:</p><pre>${token}</pre>`,
  });
}
