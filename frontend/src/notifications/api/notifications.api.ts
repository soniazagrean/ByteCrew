import { AUTH_STORAGE_KEYS } from '../../auth/api/auth.api';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export type NotificationType =
    | 'announcements'
    | 'events'
    | 'budget'
    | 'discounts'
    | 'reels';

export interface NotificationItem {
    id: string;
    type: NotificationType;
    title: string;
    message: string;
    createdAt: string;
    read: boolean;
    link: string;
}

export interface NotificationPreferences {
    announcementsEnabled: boolean;
    eventsEnabled: boolean;
    budgetEnabled: boolean;
    discountsEnabled: boolean;
    reelsEnabled: boolean;
}

export const NOTIFICATIONS_STORAGE_KEY = 'bytecrew_notifications_v1';
export const NOTIFICATION_PREFS_STORAGE_KEY = 'bytecrew_notification_prefs_v1';
export const NOTIFICATIONS_EVENT = 'bytecrew-notifications-changed';

export const DEFAULT_NOTIFICATION_PREFS: NotificationPreferences = {
    announcementsEnabled: true,
    eventsEnabled: true,
    budgetEnabled: true,
    discountsEnabled: true,
    reelsEnabled: true,
};

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
    {
        id: 'n-1',
        type: 'announcements',
        title: 'Anunț nou FMI: Orar sesiune iarnă',
        message: 'S-a publicat calendarul actualizat pentru examenele din sesiunea de iarnă 2026–2027.',
        createdAt: 'Acum 15 min',
        read: false,
        link: '/announcements',
    },
    {
        id: 'n-2',
        type: 'events',
        title: 'Eveniment nou: Workshop React & TypeScript',
        message: 'Înscrierile sunt deschise pentru workshop-ul organizat mâine de comunitatea ByteCrew.',
        createdAt: 'Acum 2 ore',
        read: false,
        link: '/events',
    },
    {
        id: 'n-3',
        type: 'budget',
        title: 'Alertă buget: ai depășit 65% din limită',
        message: 'Cheltuielile tale pe luna decembrie se apropie de limita lunară setată.',
        createdAt: 'Ieri',
        read: false,
        link: '/budget',
    },
    {
        id: 'n-4',
        type: 'discounts',
        title: 'Reducere nouă pentru studenți',
        message: 'Ai 20% reducere la abonamentele de transport și librării partenere.',
        createdAt: 'Acum 1 zi',
        read: false,
        link: '/discounts',
    },
    {
        id: 'n-5',
        type: 'announcements',
        title: 'Burse de studiu semestrul I',
        message: 'Listele finale cu bursele de performanță au fost afișate pe platformă.',
        createdAt: 'Acum 2 zile',
        read: true,
        link: '/announcements',
    },
];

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

function mapTypeToFrontend(rawType: string): NotificationType {
    const lower = rawType.toLowerCase();
    if (lower.includes('event')) return 'events';
    if (lower.includes('budget')) return 'budget';
    if (lower.includes('discount')) return 'discounts';
    if (lower.includes('reel')) return 'reels';
    return 'announcements';
}

function mapTypeToLink(type: NotificationType): string {
    switch (type) {
        case 'events':
            return '/events';
        case 'budget':
            return '/budget';
        case 'discounts':
            return '/discounts';
        case 'reels':
            return '/reels';
        default:
            return '/announcements';
    }
}

interface RawBackendNotification {
    id: string;
    type: string;
    title: string;
    body?: string;
    message?: string;
    createdAt?: string;
    read?: boolean;
    isRead?: boolean;
    readAt?: string | null;
}

function normalizeNotification(raw: RawBackendNotification): NotificationItem {
    const type = mapTypeToFrontend(raw.type ?? 'announcements');
    return {
        id: raw.id,
        type,
        title: raw.title,
        message: raw.body ?? raw.message ?? '',
        createdAt: raw.createdAt
            ? new Date(raw.createdAt).toLocaleString('ro-RO', {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
            })
            : '',
        read: Boolean(raw.read ?? raw.isRead ?? raw.readAt),
        link: mapTypeToLink(type),
    };
}

export function isTypeEnabled(
    type: NotificationType,
    prefs: NotificationPreferences
): boolean {
    switch (type) {
        case 'announcements':
            return prefs.announcementsEnabled;
        case 'events':
            return prefs.eventsEnabled;
        case 'budget':
            return prefs.budgetEnabled;
        case 'discounts':
            return prefs.discountsEnabled;
        case 'reels':
            return prefs.reelsEnabled;
    }
}

export function readStoredNotifications(): NotificationItem[] {
    try {
        const raw = localStorage.getItem(NOTIFICATIONS_STORAGE_KEY);
        if (!raw) return INITIAL_NOTIFICATIONS;
        const parsed = JSON.parse(raw) as NotificationItem[];
        return Array.isArray(parsed) ? parsed : INITIAL_NOTIFICATIONS;
    } catch {
        return INITIAL_NOTIFICATIONS;
    }
}

export function writeStoredNotifications(items: NotificationItem[]): void {
    try {
        localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(items));
        window.dispatchEvent(new Event(NOTIFICATIONS_EVENT));
    } catch {
        // ignore
    }
}

export function readNotificationPrefs(): NotificationPreferences {
    try {
        const raw = localStorage.getItem(NOTIFICATION_PREFS_STORAGE_KEY);
        if (!raw) return DEFAULT_NOTIFICATION_PREFS;
        const parsed = JSON.parse(raw) as Partial<NotificationPreferences>;
        return {
            announcementsEnabled: parsed.announcementsEnabled !== false,
            eventsEnabled: parsed.eventsEnabled !== false,
            budgetEnabled: parsed.budgetEnabled !== false,
            discountsEnabled: parsed.discountsEnabled !== false,
            reelsEnabled: parsed.reelsEnabled !== false,
        };
    } catch {
        return DEFAULT_NOTIFICATION_PREFS;
    }
}

export function writeNotificationPrefs(prefs: NotificationPreferences): void {
    try {
        localStorage.setItem(NOTIFICATION_PREFS_STORAGE_KEY, JSON.stringify(prefs));
        window.dispatchEvent(new Event(NOTIFICATIONS_EVENT));
    } catch {
        // ignore
    }
}

export const notificationsApi = {
    async fetchNotifications(unreadOnly = false, page = 1, limit = 20): Promise<NotificationItem[]> {
        const token = getAccessToken();
        if (!token || token.startsWith('demo-')) {
            return readStoredNotifications();
        }

        const params = new URLSearchParams({
            unreadOnly: String(unreadOnly),
            page: String(page),
            limit: String(limit),
        });

        const response = await fetch(`${API_BASE_URL}/notifications?${params.toString()}`, {
            headers: { Authorization: `Bearer ${token}` },
        });

        if (!response.ok) {
            throw new Error(`Eroare server (${response.status})`);
        }

        const data = await response.json();
        const list: RawBackendNotification[] = Array.isArray(data)
            ? data
            : Array.isArray(data?.items)
                ? data.items
                : Array.isArray(data?.data)
                    ? data.data
                    : [];

        const normalized = list.map(normalizeNotification);
        writeStoredNotifications(normalized);
        return normalized;
    },

    async markAsRead(id: string): Promise<void> {
        const token = getAccessToken();
        if (!token || token.startsWith('demo-')) return;

        await fetch(`${API_BASE_URL}/notifications/${encodeURIComponent(id)}/read`, {
            method: 'PATCH',
            headers: { Authorization: `Bearer ${token}` },
        });
    },

    async markAllAsRead(): Promise<void> {
        const token = getAccessToken();
        if (!token || token.startsWith('demo-')) return;

        await fetch(`${API_BASE_URL}/notifications/read-all`, {
            method: 'PATCH',
            headers: { Authorization: `Bearer ${token}` },
        });
    },

    async fetchPreferences(): Promise<NotificationPreferences> {
        const token = getAccessToken();
        if (!token || token.startsWith('demo-')) {
            return readNotificationPrefs();
        }

        const response = await fetch(`${API_BASE_URL}/notifications/preferences`, {
            headers: { Authorization: `Bearer ${token}` },
        });

        if (!response.ok) {
            throw new Error(`Eroare server (${response.status})`);
        }

        const data = (await response.json()) as Partial<NotificationPreferences>;
        const normalized: NotificationPreferences = {
            announcementsEnabled: data.announcementsEnabled !== false,
            eventsEnabled: data.eventsEnabled !== false,
            budgetEnabled: data.budgetEnabled !== false,
            discountsEnabled: data.discountsEnabled !== false,
            reelsEnabled: data.reelsEnabled !== false,
        };
        writeNotificationPrefs(normalized);
        return normalized;
    },

    async updatePreferences(
        patch: Partial<NotificationPreferences>
    ): Promise<NotificationPreferences> {
        const token = getAccessToken();
        if (!token || token.startsWith('demo-')) {
            const merged = { ...readNotificationPrefs(), ...patch };
            writeNotificationPrefs(merged);
            return merged;
        }

        const response = await fetch(`${API_BASE_URL}/notifications/preferences`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(patch),
        });

        if (!response.ok) {
            throw new Error(`Eroare server (${response.status})`);
        }

        const data = (await response.json()) as Partial<NotificationPreferences>;
        const normalized: NotificationPreferences = {
            announcementsEnabled: data.announcementsEnabled !== false,
            eventsEnabled: data.eventsEnabled !== false,
            budgetEnabled: data.budgetEnabled !== false,
            discountsEnabled: data.discountsEnabled !== false,
            reelsEnabled: data.reelsEnabled !== false,
        };
        writeNotificationPrefs(normalized);
        return normalized;
    },
};