import { useCallback, useEffect, useState } from 'react';
import {
  authApi,
  AuthUserProfile,
  getStoredUser,
  LoginPayload,
  RegisterPayload,
  UpdateProfilePayload,
} from '../api/auth.api';

export function useAuth() {
  const [user, setUser] = useState<AuthUserProfile | null>(() => getStoredUser());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const syncUser = () => setUser(getStoredUser());
    window.addEventListener('bytecrew-auth-changed', syncUser);
    window.addEventListener('storage', syncUser);
    return () => {
      window.removeEventListener('bytecrew-auth-changed', syncUser);
      window.removeEventListener('storage', syncUser);
    };
  }, []);

  const login = useCallback(async (payload: LoginPayload) => {
    setIsSubmitting(true);
    setError(null);
    try {
      const session = await authApi.login(payload);
      setUser(session.user);
      return session;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Autentificarea a eșuat. Încearcă din nou.';
      setError(message);
      throw err;
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    setIsSubmitting(true);
    setError(null);
    try {
      const session = await authApi.register(payload);
      setUser(session.user);
      return session;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Înregistrarea a eșuat. Verifică datele introduse.';
      setError(message);
      throw err;
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    const fresh = await authApi.getMyProfile();
    if (fresh) {
      setUser(fresh);
    }
    return fresh;
  }, []);

  const updateProfile = useCallback(async (payload: UpdateProfilePayload) => {
    setIsSubmitting(true);
    setError(null);
    try {
      const updated = await authApi.updateMyProfile(payload);
      setUser(updated);
      return updated;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Nu s-a putut salva profilul.';
      setError(message);
      throw err;
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await authApi.logout();
    setUser(null);
    setError(null);
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return {
    user,
    isAuthenticated: Boolean(user),
    isSubmitting,
    error,
    clearError,
    login,
    register,
    refreshProfile,
    updateProfile,
    logout,
  };
}