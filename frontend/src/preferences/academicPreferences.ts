import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/hooks/useAuth';

export const ACADEMIC_PREFERENCES_STORAGE_KEY = 'bytecrew_academic_preferences';
const ACADEMIC_PREFERENCES_EVENT = 'bytecrew-academic-preferences-changed';

export interface AcademicPreferences {
    faculty: string;
    specialization: string;
    studyYear: number | null;
}

const EMPTY_PREFERENCES: AcademicPreferences = {
    faculty: '',
    specialization: '',
    studyYear: null,
};

export function readStoredAcademicPreferences(): AcademicPreferences {
    try {
        const raw = localStorage.getItem(ACADEMIC_PREFERENCES_STORAGE_KEY);
        if (!raw) return EMPTY_PREFERENCES;
        const parsed = JSON.parse(raw) as Partial<AcademicPreferences>;
        return {
            faculty: typeof parsed.faculty === 'string' ? parsed.faculty : '',
            specialization: typeof parsed.specialization === 'string' ? parsed.specialization : '',
            studyYear:
                typeof parsed.studyYear === 'number' && Number.isFinite(parsed.studyYear)
                    ? parsed.studyYear
                    : null,
        };
    } catch {
        return EMPTY_PREFERENCES;
    }
}

export function writeStoredAcademicPreferences(prefs: AcademicPreferences): void {
    try {
        localStorage.setItem(ACADEMIC_PREFERENCES_STORAGE_KEY, JSON.stringify(prefs));
        window.dispatchEvent(new Event(ACADEMIC_PREFERENCES_EVENT));
    } catch {
        // ignorăm erorile de storage (ex. private mode)
    }
}

export function clearStoredAcademicPreferences(): void {
    try {
        localStorage.removeItem(ACADEMIC_PREFERENCES_STORAGE_KEY);
        window.dispatchEvent(new Event(ACADEMIC_PREFERENCES_EVENT));
    } catch {
        // ignore
    }
}

export function useAcademicPreferences() {
    const { user } = useAuth();
    const [preferences, setPreferences] = useState<AcademicPreferences>(() =>
        readStoredAcademicPreferences()
    );

    // Sincronizează automat preferințele locale cu profilul salvat în useAuth (BYT-71)
    useEffect(() => {
        if (!user) return;
        const hasUserData = Boolean(user.faculty || user.specialization || user.studyYear);
        if (!hasUserData) return;

        const next: AcademicPreferences = {
            faculty: user.faculty || '',
            specialization: user.specialization || '',
            studyYear: user.studyYear ?? null,
        };
        setPreferences(next);
        writeStoredAcademicPreferences(next);
    }, [user]);

    useEffect(() => {
        const sync = () => setPreferences(readStoredAcademicPreferences());
        window.addEventListener(ACADEMIC_PREFERENCES_EVENT, sync);
        window.addEventListener('storage', sync);
        return () => {
            window.removeEventListener(ACADEMIC_PREFERENCES_EVENT, sync);
            window.removeEventListener('storage', sync);
        };
    }, []);

    const savePreferences = useCallback((next: Partial<AcademicPreferences>) => {
        setPreferences((prev) => {
            const merged: AcademicPreferences = {
                faculty: next.faculty ?? prev.faculty,
                specialization: next.specialization ?? prev.specialization,
                studyYear: next.studyYear !== undefined ? next.studyYear : prev.studyYear,
            };
            writeStoredAcademicPreferences(merged);
            return merged;
        });
    }, []);

    const clearPreferences = useCallback(() => {
        setPreferences(EMPTY_PREFERENCES);
        clearStoredAcademicPreferences();
    }, []);

    const hasPreferences = Boolean(
        preferences.faculty || preferences.specialization || preferences.studyYear
    );

    return {
        preferences,
        hasPreferences,
        savePreferences,
        clearPreferences,
    };
}