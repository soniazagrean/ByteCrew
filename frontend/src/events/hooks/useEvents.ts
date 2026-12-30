import { useState, useEffect, useMemo, useCallback } from 'react';
import {
    eventsApi,
    CampusEvent,
    EventTypeValue,
    EventQueryParams,
} from '../api/events.api';

const FALLBACK_EVENTS: CampusEvent[] = [
    {
        id: 'evt-1',
        status: 'APPROVED',
        title: 'ByteCrew Winter Hackathon 2026',
        type: 'HACKATHON',
        startsAt: '2026-12-12T09:00:00.000Z',
        endsAt: '2026-12-13T18:00:00.000Z',
        location: 'Clădirea FSEGA, Aula Magna • Cluj-Napoca',
        registrationUrl: 'https://www.cs.ubbcluj.ro',
        organizer: 'Societatea Hermes & FMI UBB',
        description:
            'Maraton de programare de 36 de ore dedicat studenților pasionați de web, AI și produse digitale. Echipe de 2–4 persoane, premii și mentorat din industrie.',
    },
    {
        id: 'evt-2',
        status: 'APPROVED',
        title: 'Seară de Board Games & Networking Studențesc',
        type: 'SOCIAL_GATHERING',
        startsAt: '2026-12-08T18:30:00.000Z',
        endsAt: '2026-12-08T22:00:00.000Z',
        location: 'Căminul Economica I • Lounge Studenți',
        registrationUrl: null,
        organizer: 'OSUBB & Consiliul Studenților',
        description:
            'O seară relaxată de socializare între studenții din toți anii de studiu, cu jocuri de societate, gustări și discuții despre proiectele din semestrul curent.',
    },
    {
        id: 'evt-3',
        status: 'APPROVED',
        title: 'Workshop: Arhitecturi Cloud & NestJS în Producție',
        type: 'WORKSHOP',
        startsAt: '2026-12-15T16:00:00.000Z',
        endsAt: '2026-12-15T18:00:00.000Z',
        location: 'Online (Microsoft Teams)',
        registrationUrl: 'https://www.cs.ubbcluj.ro',
        organizer: 'Departamentul de Informatică UBB',
        description:
            'Sesiune practică despre structurarea aplicațiilor backend modulare, autentificare JWT și bune practici de testare automată.',
    },
    {
        id: 'evt-4',
        status: 'APPROVED',
        title: 'Gala de Crăciun a Studenților UBB',
        type: 'SOCIAL_GATHERING',
        startsAt: '2026-12-19T19:00:00.000Z',
        endsAt: '2026-12-19T23:30:00.000Z',
        location: 'Casa de Cultură a Studenților Cluj-Napoca',
        registrationUrl: 'https://www.ubbcluj.ro',
        organizer: 'Consiliul Studenților UBB',
        description:
            'Eveniment festiv de final de an cu momente artistice, tombolă caritabilă și invitați speciali din comunitatea academică.',
    },
    {
        id: 'evt-5',
        status: 'APPROVED',
        title: 'Conferința Națională de Inteligență Artificială și Sisteme Distribuite',
        type: 'CONFERENCE',
        startsAt: '2026-12-17T10:00:00.000Z',
        endsAt: '2026-12-17T17:00:00.000Z',
        location: 'Sediul Central UBB, Aula Magna • Cluj-Napoca',
        registrationUrl: 'https://www.ubbcluj.ro',
        organizer: 'Universitatea Babeș-Bolyai',
        description:
            'Prezentări științifice, paneluri cu cercetători și demonstrații live din domeniul inteligenței artificiale aplicate.',
    },
];

export function useEvents() {
    const [selectedType, setSelectedType] = useState<EventTypeValue | 'ALL'>('ALL');
    const [selectedDate, setSelectedDate] = useState<string>('');
    const [search, setSearch] = useState<string>('');
    const [rawEvents, setRawEvents] = useState<CampusEvent[]>(FALLBACK_EVENTS);
    const [isLoading, setIsLoading] = useState<boolean>(true);

    const fetchEvents = useCallback(async () => {
        setIsLoading(true);
        const params: EventQueryParams = { page: 1, limit: 50 };
        if (selectedType !== 'ALL') params.type = selectedType;
        if (search.trim()) params.search = search.trim();
        if (selectedDate) {
            params.from = `${selectedDate}T00:00:00.000Z`;
            params.to = `${selectedDate}T23:59:59.999Z`;
        }

        try {
            const response = await eventsApi.getUpcomingEvents(params);
            setRawEvents(response.items);
        } catch {
            setRawEvents(FALLBACK_EVENTS);
        } finally {
            setIsLoading(false);
        }
    }, [selectedType, selectedDate, search]);

    useEffect(() => {
        void fetchEvents();
    }, [fetchEvents]);

    const events = useMemo(() => {
        const now = new Date();
        return rawEvents
            .filter((event) => {
                const end = new Date(event.endsAt ?? event.startsAt);
                if (end < now) return false;
                if (selectedType !== 'ALL' && event.type !== selectedType) return false;
                if (selectedDate && !event.startsAt.startsWith(selectedDate)) return false;
                if (search.trim()) {
                    const q = search.trim().toLowerCase();
                    const haystack = [
                        event.title,
                        event.description,
                        event.organizer,
                        event.location,
                    ]
                        .filter(Boolean)
                        .join(' ')
                        .toLowerCase();
                    if (!haystack.includes(q)) return false;
                }
                return true;
            })
            .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
    }, [rawEvents, selectedType, selectedDate, search]);

    return {
        events,
        isLoading,
        selectedType,
        setSelectedType,
        selectedDate,
        setSelectedDate,
        search,
        setSearch,
        refresh: fetchEvents,
    };
}