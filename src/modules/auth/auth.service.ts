import bcrypt from "bcryptjs";
import https from "https";
import jwt from "jsonwebtoken";
import {
  ConflictError,
  DomainError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../shared/errors/AppError";
import { AccountStatus, UserRole } from "../../shared/constants/enums";
import { prisma } from "../../shared/db/prisma";
import * as repo from "./auth.repo";
import { AuthResult, LoginInput, RegisterInput } from "./auth.types";
import {
  sendOtpEmail,
  sendPasswordResetEmail,
  sendVerificationEmail,
} from "../../shared/utils/email";

// Token reuse tracked in DB (PasswordResetToken table) instead of in-memory Sets
// so it survives server restarts and works across multiple instances.
async function isTokenUsed(token: string): Promise<boolean> {
  const record = await prisma.passwordResetToken.findUnique({
    where: { token },
  });
  return record?.usedAt !== null && record?.usedAt !== undefined;
}

async function markTokenUsed(
  userId: string,
  token: string,
  expiresAt: Date,
): Promise<void> {
  await prisma.passwordResetToken.upsert({
    where: { token },
    create: { userId, token, expiresAt, usedAt: new Date() },
    update: { usedAt: new Date() },
  });
}

function signAccessToken(payload: { userId: string; role: string }): string {
  return jwt.sign(
    payload,
    process.env.JWT_SECRET as string,
    {
      expiresIn: process.env.JWT_EXPIRES_IN ?? "15m",
    } as jwt.SignOptions,
  );
}

function signRefreshToken(payload: { userId: string; role: string }): string {
  return jwt.sign(
    payload,
    process.env.JWT_REFRESH_SECRET as string,
    {
      expiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? "7d",
    } as jwt.SignOptions,
  );
}

function sanitizeUser<T extends { passwordHash: string }>(
  user: T,
): Omit<T, "passwordHash"> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { passwordHash, ...safe } = user;
  return safe;
}

function ensureAccountActive(status: string): void {
  if (status !== AccountStatus.ACTIVE) {
    throw new ForbiddenError("Account is not active");
  }
}

function buildAuthResult(
  user: Awaited<ReturnType<typeof repo.findUserById>> extends infer U
    ? NonNullable<U>
    : never,
): AuthResult {
  const payload = { userId: user.id, role: user.role };

  return {
    user: sanitizeUser(user),
    tokens: {
      accessToken: signAccessToken(payload),
      refreshToken: signRefreshToken(payload),
    },
  };
}

interface GoogleStatePayload {
  redirectUri: string;
}

interface GoogleTokenResponse {
  access_token: string;
  expires_in: number;
  id_token?: string;
  scope: string;
  token_type: string;
}

interface GoogleUserInfo {
  sub: string;
  email: string;
  email_verified: boolean;
  name?: string;
  picture?: string;
}

function getGoogleConfig() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const callbackUrl = process.env.GOOGLE_OAUTH_CALLBACK_URL;
  const defaultRedirectUrl = process.env.GOOGLE_OAUTH_DEFAULT_REDIRECT_URL;

  if (!clientId || !clientSecret || !callbackUrl) {
    throw new ValidationError(
      "Google OAuth is not configured. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_OAUTH_CALLBACK_URL",
    );
  }

  return { clientId, clientSecret, callbackUrl, defaultRedirectUrl };
}

function getAllowedOrigins(): string[] {
  const raw = process.env.ALLOWED_ORIGINS?.trim();
  if (!raw || raw === "*") return ["*"];
  return raw
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function isRedirectUriAllowed(redirectUri: string): boolean {
  const allowedOrigins = getAllowedOrigins();
  if (allowedOrigins.includes("*")) return true;

  try {
    const parsed = new URL(redirectUri);
    return allowedOrigins.includes(parsed.origin);
  } catch {
    return false;
  }
}

function signGoogleState(payload: GoogleStatePayload): string {
  return jwt.sign(
    payload,
    process.env.JWT_SECRET as string,
    {
      expiresIn: "10m",
    } as jwt.SignOptions,
  );
}

function verifyGoogleState(state: string): GoogleStatePayload {
  try {
    const payload = jwt.verify(
      state,
      process.env.JWT_SECRET as string,
    ) as GoogleStatePayload;
    if (!payload.redirectUri)
      throw new ValidationError("Invalid Google OAuth state");
    return payload;
  } catch {
    throw new UnauthorizedError("Invalid or expired Google OAuth state");
  }
}

function redirectWithHash(
  baseUrl: string,
  params: Record<string, string>,
): string {
  const url = new URL(baseUrl);
  url.hash = new URLSearchParams(params).toString();
  return url.toString();
}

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

        if (!raw) {
          reject(
            new UnauthorizedError(
              `Unexpected empty response (status ${statusCode})`,
            ),
          );
          return;
        }

        let json: unknown;
        try {
          json = JSON.parse(raw);
        } catch {
          reject(
            new UnauthorizedError(
              `Invalid JSON response (status ${statusCode})`,
            ),
          );
          return;
        }

        if (statusCode < 200 || statusCode >= 300) {
          reject(new UnauthorizedError("Google OAuth request failed"));
          return;
        }

        resolve(json as T);
      });
    });

    req.on("error", () =>
      reject(new UnauthorizedError("Failed to reach Google OAuth services")),
    );

    if (body) req.write(body);
    req.end();
  });
}

async function exchangeGoogleCodeForToken(
  code: string,
): Promise<GoogleTokenResponse> {
  const { clientId, clientSecret, callbackUrl } = getGoogleConfig();

  const body = new URLSearchParams({
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: callbackUrl,
    grant_type: "authorization_code",
  }).toString();

  const token = await httpsJsonRequest<GoogleTokenResponse>(
    "https://oauth2.googleapis.com/token",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "Content-Length": Buffer.byteLength(body),
      },
    },
    body,
  );

  if (!token.access_token) {
    throw new UnauthorizedError("Google OAuth token exchange failed");
  }

  return token;
}

async function fetchGoogleUserInfo(
  accessToken: string,
): Promise<GoogleUserInfo> {
  const profile = await httpsJsonRequest<GoogleUserInfo>(
    "https://openidconnect.googleapis.com/v1/userinfo",
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

  if (!profile.email) {
    throw new UnauthorizedError("Google account email is unavailable");
  }

  return profile;
}

async function loginGoogleUserByEmail(
  email: string,
  googleEmailVerified: boolean,
): Promise<AuthResult> {
  if (!googleEmailVerified) {
    throw new ForbiddenError("Google email is not verified");
  }

  const user = await repo.findUserByEmailInsensitive(email);
  if (!user) {
    throw new UnauthorizedError(
      "No account is provisioned for this Google email",
    );
  }

  ensureAccountActive(user.status);

  const hydrated = !user.emailVerified
    ? await repo.markUserEmailVerified(user.id)
    : user;

  return buildAuthResult(hydrated);
}

export function getGoogleOAuthStartUrl(redirectUri?: string): string {
  const { clientId, callbackUrl, defaultRedirectUrl } = getGoogleConfig();
  const resolvedRedirectUri = redirectUri?.trim() || defaultRedirectUrl;

  if (!resolvedRedirectUri) {
    throw new ValidationError(
      "Missing redirect URI. Pass redirectUri query param or set GOOGLE_OAUTH_DEFAULT_REDIRECT_URL",
    );
  }

  if (!isRedirectUriAllowed(resolvedRedirectUri)) {
    throw new ForbiddenError("Redirect URI origin is not allowed");
  }

  const state = signGoogleState({ redirectUri: resolvedRedirectUri });

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", clientId);
  authUrl.searchParams.set("redirect_uri", callbackUrl);
  authUrl.searchParams.set("response_type", "code");
  authUrl.searchParams.set("scope", "openid email profile");
  authUrl.searchParams.set("state", state);
  authUrl.searchParams.set("access_type", "offline");
  authUrl.searchParams.set("prompt", "select_account");

  return authUrl.toString();
}

export function buildGoogleFailureRedirect(
  state: string | undefined,
  message: string,
): string {
  const { defaultRedirectUrl } = getGoogleConfig();
  let redirectUri = defaultRedirectUrl;

  if (state) {
    try {
      redirectUri = verifyGoogleState(state).redirectUri;
    } catch {
      // ignore state decode errors, fallback to default redirect
    }
  }

  if (!redirectUri) {
    throw new UnauthorizedError(message);
  }

  return redirectWithHash(redirectUri, { error: message });
}

export async function loginWithGoogleOAuthCode(
  code: string,
  state: string,
): Promise<{ redirectUri: string; auth: AuthResult }> {
  const { redirectUri } = verifyGoogleState(state);

  if (!isRedirectUriAllowed(redirectUri)) {
    throw new ForbiddenError("Redirect URI origin is not allowed");
  }

  const token = await exchangeGoogleCodeForToken(code);
  const profile = await fetchGoogleUserInfo(token.access_token);
  const auth = await loginGoogleUserByEmail(
    profile.email,
    profile.email_verified,
  );

  return { redirectUri, auth };
}

export function buildGoogleSuccessRedirect(
  redirectUri: string,
  auth: AuthResult,
): string {
  return redirectWithHash(redirectUri, {
    accessToken: auth.tokens.accessToken,
    refreshToken: auth.tokens.refreshToken,
    role: String(auth.user.role),
    email: auth.user.email,
  });
}

export async function registerUser(input: RegisterInput): Promise<AuthResult> {
  const existing = await repo.findUserByEmail(input.email);
  if (existing) {
    throw new ConflictError("Email is already registered");
  }

  const passwordHash = await bcrypt.hash(
    input.password,
    Number(process.env.BCRYPT_ROUNDS ?? 12),
  );

  const user = await prisma.$transaction(async (tx) => {
    const created = await repo.createUser(
      {
        email: input.email,
        passwordHash,
        role: input.role,
      },
      tx,
    );

    if (input.role === UserRole.PARENT) {
      await repo.createParentProfile(
        created.id,
        input.firstName!,
        input.lastName!,
        tx,
      );
    } else if (input.role === UserRole.TUTOR) {
      await repo.createTutorProfile(
        created.id,
        {
          hourlyRate: 0,
          firstName: input.firstName!,
          lastName: input.lastName!,
        },
        tx,
      );
    }

    const hydrated = await repo.findUserById(created.id, tx);
    if (!hydrated) {
      throw new NotFoundError("Registered user not found");
    }

    return hydrated;
  });

  const verificationToken = jwt.sign(
    { userId: user.id, action: "verify-email" },
    process.env.JWT_SECRET as string,
    { expiresIn: "24h" } as jwt.SignOptions,
  );
  await sendVerificationEmail(user.email, verificationToken);

  return buildAuthResult(user);
}

export async function loginUser(input: LoginInput): Promise<AuthResult> {
  const user = await repo.findUserByEmail(input.email);
  if (!user) {
    throw new UnauthorizedError("Invalid email or password");
  }

  ensureAccountActive(user.status);

  const matches = await bcrypt.compare(input.password, user.passwordHash);
  if (!matches) {
    throw new UnauthorizedError("Invalid email or password");
  }

  if (!user.emailVerified) {
    throw new ForbiddenError("Email must be verified before login");
  }

  return buildAuthResult(user);
}

export async function refreshToken(token: string): Promise<AuthResult> {
  let payload: { userId: string; role: string };

  try {
    payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET as string) as {
      userId: string;
      role: string;
    };
  } catch {
    throw new UnauthorizedError("Invalid refresh token");
  }

  const user = await repo.findUserById(payload.userId);
  if (!user) {
    throw new UnauthorizedError("User not found for refresh token");
  }

  ensureAccountActive(user.status);

  return buildAuthResult(user);
}

export async function requestPasswordReset(email: string): Promise<void> {
  const user = await repo.findUserByEmail(email);
  if (!user) {
    return;
  }

  if (user.status !== AccountStatus.ACTIVE) {
    throw new ForbiddenError("Cannot reset password for inactive account");
  }

  // Invalidate any previous unused password-reset OTPs for this user.
  await prisma.passwordResetToken.updateMany({
    where: {
      userId: user.id,
      usedAt: null,
      token: { startsWith: "pwdotp:" },
    },
    data: { usedAt: new Date() },
  });

  const code = String(Math.floor(100_000 + Math.random() * 900_000));
  const tokenValue = `pwdotp:${user.id}:${code}`;
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      token: tokenValue,
      expiresAt,
    },
  });

  await sendPasswordResetEmail(user.email, code);
}

async function resetPasswordWithJwtToken(
  token: string,
  password: string,
): Promise<void> {
  if (await isTokenUsed(token)) {
    throw new UnauthorizedError("Reset token has already been used");
  }

  let payload: { userId: string; action: string; exp: number };
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET as string) as {
      userId: string;
      action: string;
      exp: number;
    };
  } catch {
    throw new UnauthorizedError("Invalid password reset token");
  }

  if (payload.action !== "reset-password") {
    throw new ValidationError("Invalid reset token action");
  }

  const user = await repo.findUserById(payload.userId);
  if (!user) {
    throw new NotFoundError("User not found for reset token");
  }

  const passwordHash = await bcrypt.hash(
    password,
    Number(process.env.BCRYPT_ROUNDS ?? 12),
  );
  await repo.updateUserPassword(user.id, passwordHash);
  await markTokenUsed(user.id, token, new Date(payload.exp * 1000));
}

async function resetPasswordWithOtp(
  email: string,
  code: string,
  password: string,
): Promise<void> {
  const user = await repo.findUserByEmail(email);
  if (!user) {
    throw new NotFoundError("User not found");
  }

  const otpRow = await prisma.passwordResetToken.findFirst({
    where: {
      userId: user.id,
      usedAt: null,
      expiresAt: { gt: new Date() },
      token: { startsWith: `pwdotp:${user.id}:`, endsWith: `:${code}` },
    },
    orderBy: { createdAt: "desc" },
  });

  if (!otpRow) {
    throw new UnauthorizedError("Invalid or expired reset code");
  }

  const passwordHash = await bcrypt.hash(
    password,
    Number(process.env.BCRYPT_ROUNDS ?? 12),
  );
  await repo.updateUserPassword(user.id, passwordHash);
  await prisma.passwordResetToken.update({
    where: { id: otpRow.id },
    data: { usedAt: new Date() },
  });
}

export async function resetPassword(
  password: string,
  token?: string,
  email?: string,
  code?: string,
): Promise<void> {
  if (token) {
    await resetPasswordWithJwtToken(token, password);
    return;
  }

  if (!email || !code) {
    throw new ValidationError("Provide either token, or email + code");
  }

  await resetPasswordWithOtp(email, code, password);
}

// ─── OTP ──────────────────────────────────────────────────────────────────────

export async function sendOtp(email: string): Promise<void> {
  const user = await repo.findUserByEmail(email);
  if (!user) {
    // Silently succeed — don't leak whether email exists
    return;
  }

  if (user.emailVerified) {
    throw new DomainError("Email is already verified");
  }

  // Invalidate any previous unused OTPs for this user
  await prisma.emailOtp.updateMany({
    where: { userId: user.id, usedAt: null },
    data: { usedAt: new Date() },
  });

  const code = String(Math.floor(100_000 + Math.random() * 900_000)); // 6-digit
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

  await prisma.emailOtp.create({ data: { userId: user.id, code, expiresAt } });
  await sendOtpEmail(email, code);
}

export async function verifyOtp(email: string, code: string): Promise<void> {
  const user = await repo.findUserByEmail(email);
  if (!user) throw new NotFoundError("User not found");

  const otp = await prisma.emailOtp.findFirst({
    where: {
      userId: user.id,
      code,
      usedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
  });

  if (!otp) throw new UnauthorizedError("Invalid or expired OTP code");

  await prisma.emailOtp.update({
    where: { id: otp.id },
    data: { usedAt: new Date() },
  });
  await repo.markUserEmailVerified(user.id);
}

export async function verifyEmail(token: string): Promise<void> {
  if (await isTokenUsed(token)) {
    throw new UnauthorizedError("Verification token has already been used");
  }

  let payload: { userId: string; action: string; exp: number };
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET as string) as {
      userId: string;
      action: string;
      exp: number;
    };
  } catch {
    throw new UnauthorizedError("Invalid email verification token");
  }

  if (payload.action !== "verify-email") {
    throw new DomainError("Invalid verification action");
  }

  const user = await repo.findUserById(payload.userId);
  if (!user) {
    throw new NotFoundError("User not found for verification token");
  }

  await repo.markUserEmailVerified(user.id);
  await markTokenUsed(user.id, token, new Date(payload.exp * 1000));
}
