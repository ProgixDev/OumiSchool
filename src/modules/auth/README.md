# auth Module

Directory: `src/modules/auth`

## Files

- `README.md`
- `auth.controller.ts`
- `auth.repo.ts`
- `auth.routes.ts`
- `auth.service.ts`
- `auth.types.ts`

## Implemented Features

- Service capabilities: buildGoogleFailureRedirect, buildGoogleSuccessRedirect, getGoogleOAuthStartUrl, loginUser, loginWithGoogleOAuthCode, refreshToken, registerUser, requestPasswordReset, resetPassword, sendOtp, verifyEmail, verifyOtp
- Repository operations: createParentProfile, createTutorProfile, createUser, findUserByEmail, findUserByEmailInsensitive, findUserById, markUserEmailVerified, updateUserPassword

## Routes

### POST /auth/register

- Route file: `auth.routes.ts`
- Controller handler: `register`
- Expected payload/query/params: body via `RegisterSchema` (fields: email, password, role, firstName, lastName)
- Response behavior: 201 Created with `{ success: true, data }`

### POST /auth/login

- Route file: `auth.routes.ts`
- Controller handler: `login`
- Expected payload/query/params: body via `LoginSchema` (fields: email, password)
- Response behavior: 200 OK with `{ success: true, data }`

### POST /auth/refresh

- Route file: `auth.routes.ts`
- Controller handler: `refresh`
- Expected payload/query/params: body via `RefreshTokenSchema` (fields: refreshToken)
- Response behavior: 200 OK with `{ success: true, data }`

### POST /auth/forgot-password

- Route file: `auth.routes.ts`
- Controller handler: `forgotPassword`
- Expected payload/query/params: body via `ForgotPasswordSchema` (fields: email)
- Response behavior: 200 OK (message: "Password reset code sent")

### POST /auth/reset-password

- Route file: `auth.routes.ts`
- Controller handler: `resetPassword`
- Expected payload/query/params: body via `ResetPasswordSchema` (fields: token, email, code, password)
- Response behavior: 200 OK (message: "Password reset successfully")

### POST /auth/verify-email

- Route file: `auth.routes.ts`
- Controller handler: `verifyEmail`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 200 OK (message: "Email verified")

### POST /auth/send-otp

- Route file: `auth.routes.ts`
- Controller handler: `sendOtp`
- Expected payload/query/params: body via `SendOtpSchema` (fields: email)
- Response behavior: 200 OK (message: "OTP sent")

### POST /auth/verify-otp

- Route file: `auth.routes.ts`
- Controller handler: `verifyOtp`
- Expected payload/query/params: body via `VerifyOtpSchema` (fields: email, code)
- Response behavior: 200 OK (message: "Email verified")

### GET /auth/google/start

- Route file: `auth.routes.ts`
- Controller handler: `googleStart`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 302 Redirect

### GET /auth/google/callback

- Route file: `auth.routes.ts`
- Controller handler: `googleCallback`
- Expected payload/query/params: No explicit validate() schema in route
- Response behavior: 302 Redirect

## Validation Schemas

- `ForgotPasswordSchema`: email
- `LoginSchema`: email, password
- `RefreshTokenSchema`: refreshToken
- `RegisterSchema`: email, password, role, firstName, lastName
- `ResetPasswordSchema`: token, email, code, password
- `SendOtpSchema`: email
- `VerifyOtpSchema`: email, code

