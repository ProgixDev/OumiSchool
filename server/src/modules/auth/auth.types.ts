import { Prisma } from "@prisma/client";
import { z } from "zod";

export const RegisterSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(["PARENT", "TUTOR"]),
  firstName: z.string().min(1),
  lastName: z.string().min(1).optional(),
});

export const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

export const RefreshTokenSchema = z.object({
  refreshToken: z.string(),
});

export const ForgotPasswordSchema = z.object({
  email: z.string().email(),
});

export const ResetPasswordSchema = z
  .object({
    token: z.string().optional(),
    email: z.string().email().optional(),
    code: z.string().length(6).optional(),
    password: z.string().min(8),
  })
  .superRefine((data, ctx) => {
    if (data.token) return;
    if (!data.email || !data.code) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Provide either token, or email + code",
      });
    }
  });

export const SendOtpSchema = z.object({
  email: z.string().email(),
});

export const VerifyOtpSchema = z.object({
  email: z.string().email(),
  code: z.string().length(6),
});

export type RegisterInput = z.infer<typeof RegisterSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;

export type UserAuthPayload = Prisma.UserGetPayload<{
  include: {
    parent: true;
    tutor: true;
  };
}>;

export type SafeUserAuthPayload = Omit<UserAuthPayload, "passwordHash">;

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResult {
  user: SafeUserAuthPayload;
  tokens: AuthTokens;
}
