import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    NOTIFICATIONS_EVENT,
    NotificationItem,
    NotificationPreferences,
    NotificationType,
    isTypeEnabled,
    notificationsApi,
    readNotificationPrefs,
    readStoredNotifications,
    writeNotificationPrefs,
    writeStoredNotifications,
} from '../api/notifications.api';

const PREF_KEY_BY_TYPE: Record<NotificationType, keyof NotificationPreferences> = {
    announcements: 'announcementsEnabled',
    events: 'eventsEnabled',
    budget: 'budgetEnabled',
    discounts: 'discountsEnabled',
    reels: 'reelsEnabled',
};

export function useNotifications() {
    const [allNotifications, setAllNotifications] = useState<NotificationItem[]>(() =>
        readStoredNotifications()
    );
    const [preferences, setPreferences] = useState<NotificationPreferences>(() =>
        readNotificationPrefs()
    );

    // Sincronizare între NotificationBell și NotificationCenterPage
    useEffect(() => {
        const sync = () => {
            setAllNotifications(readStoredNotifications());
            setPreferences(readNotificationPrefs());
        };
        window.addEventListener(NOTIFICATIONS_EVENT, sync);
        window.addEventListener('storage', sync);
        return () => {
            window.removeEventListener(NOTIFICATIONS_EVENT, sync);
            window.removeEventListener('storage', sync);
        };
    }, []);

    // Încărcare din backend (cu fallback silențios pe localStorage)
    useEffect(() => {
        let mounted = true;
        async function load() {
            try {
                const [items, prefs] = await Promise.all([
                    notificationsApi.fetchNotifications(false, 1, 20),
                    notificationsApi.fetchPreferences(),
                ]);
                if (!mounted) return;
                setAllNotifications(items);
                setPreferences(prefs);
            } catch {
                // Fallback local deja încărcat din localStorage
            }
        }
        load();
        return () => {
            mounted = false;
        };
    }, []);

    const notifications = useMemo(
        () => allNotifications.filter((n) => isTypeEnabled(n.type, preferences)),
        [allNotifications, preferences]
    );

    const unreadCount = useMemo(
        () => notifications.filter((n) => !n.read).length,
        [notifications]
    );

    const markAsRead = useCallback((id: string) => {
        setAllNotifications((prev) => {
            const next = prev.map((item) => (item.id === id ? { ...item, read: true } : item));
            writeStoredNotifications(next);
            return next;
        });
        notificationsApi.markAsRead(id).catch(() => {
            // Păstrează starea locală dacă backend-ul nu răspunde
        });
    }, []);

    const markAllAsRead = useCallback(() => {
        setAllNotifications((prev) => {
            const next = prev.map((item) => ({ ...item, read: true }));
            writeStoredNotifications(next);
            return next;
        });
        notificationsApi.markAllAsRead().catch(() => {
            // Păstrează starea locală dacă backend-ul nu răspunde
        });
    }, []);

    const togglePreference = useCallback((type: NotificationType) => {
        const key = PREF_KEY_BY_TYPE[type];
        setPreferences((prev) => {
            const nextValue = !prev[key];
            const next: NotificationPreferences = { ...prev, [key]: nextValue };
            writeNotificationPrefs(next);
            notificationsApi.updatePreferences({ [key]: nextValue }).catch(() => {
                // Păstrează preferința locală dacă backend-ul nu răspunde
            });
            return next;
        });
    }, []);

    return {
        notifications,
        allNotifications,
        unreadCount,
        preferences,
        markAsRead,
        markAllAsRead,
        togglePreference,
    };
}