const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export const ALLOWED_EMAIL_DOMAIN = 'stud.ubbcluj.ro';
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;

export const AUTH_STORAGE_KEYS = {
  accessToken: 'access_token',
  refreshToken: 'refresh_token',
  user: 'bytecrew_auth_user_v1',
  demoAccounts: 'bytecrew_demo_accounts_v1',
} as const;

export interface AuthUserProfile {
  id: string;
  email: string;
  role: 'student' | 'admin' | string;
  faculty: string | null;
  studyYear: number | null;
  specialization: string | null;
  emailVerified: boolean;
  createdAt: string;
}

export interface AuthSessionResponse {
  user: AuthUserProfile;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface RegisterPayload {
  email: string;
  password: string;
  faculty?: string;
  studyYear?: number;
  specialization?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface UpdateProfilePayload {
  faculty?: string | null;
  studyYear?: number | null;
  specialization?: string | null;
}

interface StoredDemoAccount {
  user: AuthUserProfile;
  password: string;
}

function readDemoAccounts(): StoredDemoAccount[] {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEYS.demoAccounts);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function writeDemoAccounts(accounts: StoredDemoAccount[]): void {
  try {
    localStorage.setItem(AUTH_STORAGE_KEYS.demoAccounts, JSON.stringify(accounts));
  } catch {
    // Ignoră în medii fără localStorage
  }
}

function normalizeUser(raw: Partial<AuthUserProfile> & { id: string; email: string }): AuthUserProfile {
  return {
    id: raw.id,
    email: raw.email,
    role: raw.role ?? 'student',
    faculty: raw.faculty ?? null,
    studyYear: raw.studyYear ?? null,
    specialization: raw.specialization ?? null,
    emailVerified: raw.emailVerified ?? true,
    createdAt: raw.createdAt ?? new Date().toISOString(),
  };
}

export function saveAuthSession(session: AuthSessionResponse): void {
  try {
    localStorage.setItem(AUTH_STORAGE_KEYS.accessToken, session.accessToken);
    localStorage.setItem(AUTH_STORAGE_KEYS.refreshToken, session.refreshToken);
    localStorage.setItem(AUTH_STORAGE_KEYS.user, JSON.stringify(normalizeUser(session.user)));
    window.dispatchEvent(new Event('bytecrew-auth-changed'));
  } catch {
    // Ignoră în medii fără localStorage
  }
}

export function updateStoredUser(user: AuthUserProfile): void {
  try {
    const normalized = normalizeUser(user);
    localStorage.setItem(AUTH_STORAGE_KEYS.user, JSON.stringify(normalized));

    const accounts = readDemoAccounts();
    const updatedAccounts = accounts.map((acc) =>
      acc.user.email === normalized.email ? { ...acc, user: normalized } : acc
    );
    writeDemoAccounts(updatedAccounts);

    window.dispatchEvent(new Event('bytecrew-auth-changed'));
  } catch {
    // Ignoră în medii fără localStorage
  }
}

export function clearAuthSession(): void {
  try {
    localStorage.removeItem(AUTH_STORAGE_KEYS.accessToken);
    localStorage.removeItem('token');
    localStorage.removeItem(AUTH_STORAGE_KEYS.refreshToken);
    localStorage.removeItem(AUTH_STORAGE_KEYS.user);
    window.dispatchEvent(new Event('bytecrew-auth-changed'));
  } catch {
    // Ignoră în medii fără localStorage
  }
}

export function getStoredUser(): AuthUserProfile | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEYS.user);
    return raw ? normalizeUser(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

function getAccessToken(): string | null {
  try {
    return (
      localStorage.getItem(AUTH_STORAGE_KEYS.accessToken) ||
      localStorage.getItem('token') ||
      null
    );
  } catch {
    return null;
  }
}

function extractApiError(status: number, bodyText: string, fallback: string): string {
  try {
    const parsed = JSON.parse(bodyText);
    if (Array.isArray(parsed.message)) {
      return parsed.message.join(' ');
    }
    if (typeof parsed.message === 'string' && parsed.message.trim()) {
      return parsed.message;
    }
  } catch {
    // Non-JSON response
  }

  if (status === 409) {
    return 'Există deja un cont înregistrat cu această adresă instituțională.';
  }
  if (status === 401) {
    return 'Sesiunea a expirat sau datele sunt incorecte.';
  }
  return fallback;
}

export const authApi = {
  async register(payload: RegisterPayload): Promise<AuthSessionResponse> {
    const normalizedEmail = payload.email.trim().toLowerCase();
    const requestBody: RegisterPayload = {
      email: normalizedEmail,
      password: payload.password,
      ...(payload.studyYear ? { studyYear: payload.studyYear } : {}),
      ...(payload.specialization?.trim()
        ? { specialization: payload.specialization.trim() }
        : {}),
    };

    try {
      const response = await fetch(`${API_BASE_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        const text = await response.text();
        throw new Error(
          extractApiError(response.status, text, 'Înregistrarea a eșuat. Verifică datele introduse.')
        );
      }

      const rawSession: AuthSessionResponse = await response.json();
      const session: AuthSessionResponse = {
        ...rawSession,
        user: normalizeUser({
          ...rawSession.user,
          faculty: rawSession.user.faculty ?? payload.faculty ?? null,
        }),
      };
      saveAuthSession(session);
      return session;
    } catch (error) {
      if (error instanceof Error && !(error instanceof TypeError)) {
        throw error;
      }

      const accounts = readDemoAccounts();
      if (accounts.some((acc) => acc.user.email === normalizedEmail)) {
        throw new Error('Există deja un cont înregistrat cu această adresă instituțională.');
      }

      const newUser: AuthUserProfile = {
        id: crypto.randomUUID(),
        email: normalizedEmail,
        role: 'student',
        faculty: payload.faculty?.trim() || null,
        studyYear: payload.studyYear ?? null,
        specialization: payload.specialization?.trim() || null,
        emailVerified: true,
        createdAt: new Date().toISOString(),
      };

      writeDemoAccounts([...accounts, { user: newUser, password: payload.password }]);

      const session: AuthSessionResponse = {
        user: newUser,
        accessToken: `demo-access-${crypto.randomUUID()}`,
        refreshToken: `demo-refresh-${crypto.randomUUID()}`,
        expiresIn: 900,
      };
      saveAuthSession(session);
      return session;
    }
  },

  async login(payload: LoginPayload): Promise<AuthSessionResponse> {
    const normalizedEmail = payload.email.trim().toLowerCase();

    try {
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: normalizedEmail,
          password: payload.password,
        }),
      });

      if (!response.ok) {
        const text = await response.text();
        throw new Error(
          extractApiError(response.status, text, 'Autentificarea a eșuat. Încearcă din nou.')
        );
      }

      const rawSession: AuthSessionResponse = await response.json();
      const session: AuthSessionResponse = {
        ...rawSession,
        user: normalizeUser(rawSession.user),
      };
      saveAuthSession(session);
      return session;
    } catch (error) {
      if (error instanceof Error && !(error instanceof TypeError)) {
        throw error;
      }

      const accounts = readDemoAccounts();
      const matched = accounts.find((acc) => acc.user.email === normalizedEmail);

      if (matched && matched.password !== payload.password) {
        throw new Error('Email sau parolă incorectă.');
      }

      const user: AuthUserProfile = matched
        ? normalizeUser(matched.user)
        : {
            id: crypto.randomUUID(),
            email: normalizedEmail,
            role: 'student',
            faculty: 'Facultatea de Matematică și Informatică',
            studyYear: 2,
            specialization: 'Informatică (Română)',
            emailVerified: true,
            createdAt: new Date().toISOString(),
          };

      if (!matched) {
        writeDemoAccounts([...accounts, { user, password: payload.password }]);
      }

      const session: AuthSessionResponse = {
        user,
        accessToken: `demo-access-${crypto.randomUUID()}`,
        refreshToken: `demo-refresh-${crypto.randomUUID()}`,
        expiresIn: 900,
      };
      saveAuthSession(session);
      return session;
    }
  },

  async getMyProfile(): Promise<AuthUserProfile | null> {
    const stored = getStoredUser();
    const token = getAccessToken();

    if (!token || token.startsWith('demo-')) {
      return stored;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/users/me`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        return stored;
      }

      const data = await response.json();
      const normalized = normalizeUser(data);
      updateStoredUser(normalized);
      return normalized;
    } catch {
      return stored;
    }
  },

  async updateMyProfile(payload: UpdateProfilePayload): Promise<AuthUserProfile> {
    const stored = getStoredUser();
    const token = getAccessToken();

    const sanitizedPayload: UpdateProfilePayload = {
      faculty: payload.faculty ? payload.faculty.trim() : null,
      studyYear: payload.studyYear ?? null,
      specialization: payload.specialization ? payload.specialization.trim() : null,
    };

    if (token && !token.startsWith('demo-')) {
      try {
        const response = await fetch(`${API_BASE_URL}/users/me`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(sanitizedPayload),
        });

        if (!response.ok) {
          const text = await response.text();
          throw new Error(
            extractApiError(response.status, text, 'Nu s-a putut actualiza profilul.')
          );
        }

        const updated = normalizeUser(await response.json());
        updateStoredUser(updated);
        return updated;
      } catch (error) {
        if (error instanceof Error && !(error instanceof TypeError)) {
          throw error;
        }
      }
    }

    const baseUser: AuthUserProfile = stored ?? {
      id: crypto.randomUUID(),
      email: 'student.demo@stud.ubbcluj.ro',
      role: 'student',
      faculty: null,
      studyYear: null,
      specialization: null,
      emailVerified: true,
      createdAt: new Date().toISOString(),
    };

    const updatedLocal: AuthUserProfile = {
      ...baseUser,
      faculty: sanitizedPayload.faculty ?? null,
      studyYear: sanitizedPayload.studyYear ?? null,
      specialization: sanitizedPayload.specialization ?? null,
    };

    updateStoredUser(updatedLocal);
    return updatedLocal;
  },

  async logout(): Promise<void> {
    const refreshToken =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_STORAGE_KEYS.refreshToken) : null;

    if (refreshToken && !refreshToken.startsWith('demo-')) {
      try {
        await fetch(`${API_BASE_URL}/auth/logout`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });
      } catch {
        // Curățăm sesiunea locală indiferent de starea rețelei
      }
    }

    clearAuthSession();
  },
};