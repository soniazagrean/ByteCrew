import { useState, useEffect, useCallback } from 'react';
import {
    announcementsApi,
    AnnouncementQueryParams,
    AnnouncementPagination,
} from '../api/announcements.api';
import { AnnouncementItem } from '../components/FeedCard';

const FALLBACK_ANNOUNCEMENTS: AnnouncementItem[] = [
    {
        id: '1',
        title: 'Orarul sesiunii de examene – Semestrul I, 2026–2027',
        description:
            'A fost publicată versiunea actualizată a planificării examenelor pentru toate specializările nivel licență și master.',
        url: 'https://www.cs.ubbcluj.ro',
        faculty: 'FMI',
        source: 'ubb-fmi-students',
        imageUrl: null,
        publishedAt: new Date().toISOString().split('T')[0],
    },
    {
        id: '2',
        title: 'Depunerea dosarelor pentru bursele de performanță și sociale',
        description:
            'Studenții interesați pot depune cererile și documentele justificative la secretariatul facultății sau online pe platformă.',
        url: 'https://www.cs.ubbcluj.ro',
        faculty: 'FMI',
        source: 'ubb-fmi-announcements',
        imageUrl: null,
        publishedAt: '2026-11-20',
    },
];

export function useAnnouncements(initialParams: AnnouncementQueryParams = { page: 1, limit: 10 }) {
    const [params, setParams] = useState<AnnouncementQueryParams>(initialParams);
    const [announcements, setAnnouncements] = useState<AnnouncementItem[]>(FALLBACK_ANNOUNCEMENTS);
    const [pagination, setPagination] = useState<AnnouncementPagination | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [isUsingMockData, setIsUsingMockData] = useState<boolean>(false);

    const fetchAnnouncements = useCallback(async () => {
        setIsLoading(true);
        try {
            const response = await announcementsApi.getAnnouncements(params);
            setAnnouncements(response.data);
            setPagination(response.pagination);
            setIsUsingMockData(false);
        } catch {
            // Dacă serverul nu rulează sau nu există sesiune autentificată (401), afișăm datele de previzualizare
            setAnnouncements(FALLBACK_ANNOUNCEMENTS);
            setPagination(null);
            setIsUsingMockData(true);
        } finally {
            setIsLoading(false);
        }
    }, [params]);

    useEffect(() => {
        void fetchAnnouncements();
    }, [fetchAnnouncements]);

    const setBookmarked = useCallback((announcementId: string, isBookmarked: boolean) => {
        setAnnouncements((previous) =>
            previous.map((item) => (item.id === announcementId ? { ...item, isBookmarked } : item)),
        );
    }, []);

    return {
        announcements,
        pagination,
        isLoading,
        isUsingMockData,
        params,
        setParams,
        refresh: fetchAnnouncements,
        setBookmarked,
    };
}