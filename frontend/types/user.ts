// Contract for authentication (BYT-69). Backend: /auth/*

export type UserRole = 'student' | 'admin';

/** A user as returned by the API. */
export interface User {
  id: string;
  email: string;
  role: UserRole;
  studyYear: number | null;
  specialization: string | null;
  emailVerified: boolean;
  /** ISO date */
  createdAt: string;
}

/**
 * POST /auth/register -> 201 AuthResponse
 * 400: invalid fields; the email must end in @stud.ubbcluj.ro, the password has 8-72 characters.
 * 409: "An account with this email already exists."
 */
export interface RegisterRequest {
  email: string;
  password: string;
  /** 1-6 */
  studyYear?: number;
  specialization?: string;
}

/** POST /auth/login -> 200 AuthResponse; 401 "Invalid email or password." */
export interface LoginRequest {
  email: string;
  password: string;
}

/**
 * POST /auth/refresh -> 200 AuthResponse (new tokens; the old refresh token stops working); 401 when invalid.
 * POST /auth/logout  -> 204 (the refresh token can no longer be used).
 */
export interface RefreshRequest {
  refreshToken: string;
}

export interface AuthResponse {
  user: User;
  /** Send on protected requests as `Authorization: Bearer <accessToken>`. Expires after `expiresIn` seconds. */
  accessToken: string;
  /** Single use: each refresh returns a new one. Valid for 7 days. */
  refreshToken: string;
  /** Access token lifetime in seconds (900). */
  expiresIn: number;
}

// GET /auth/me (with the access token) -> 200 User; 401 when the token is missing, invalid or expired.
