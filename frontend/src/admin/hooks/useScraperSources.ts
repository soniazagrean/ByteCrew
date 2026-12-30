import { useCallback, useEffect, useState } from 'react';
import {
    AdminApiError,
    adminErrorMessage,
    CreateScraperSourcePayload,
    ScraperSource,
    scraperSourcesApi,
} from '../api/admin.api';

export type ScraperSourcesAccess = 'ok' | 'unauthorized' | 'forbidden';

export function useScraperSources() {
    const [sources, setSources] = useState<ScraperSource[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [access, setAccess] = useState<ScraperSourcesAccess>('ok');
    const [actionError, setActionError] = useState<string | null>(null);
    const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(new Set());

    const replace = useCallback((updated: ScraperSource) => {
        setSources((current) => current.map((source) => (source.id === updated.id ? updated : source)));
    }, []);

    const setBusy = useCallback((id: string, busy: boolean) => {
        setBusyIds((current) => {
            const next = new Set(current);
            if (busy) {
                next.add(id);
            } else {
                next.delete(id);
            }
            return next;
        });
    }, []);

    const load = useCallback(async () => {
        setIsLoading(true);
        setLoadError(null);
        try {
            setSources(await scraperSourcesApi.list());
            setAccess('ok');
        } catch (error) {
            if (error instanceof AdminApiError && error.status === 401) {
                setAccess('unauthorized');
            } else if (error instanceof AdminApiError && error.status === 403) {
                setAccess('forbidden');
            } else {
                setLoadError(adminErrorMessage(error));
            }
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const setEnabled = useCallback(
        async (source: ScraperSource, enabled: boolean) => {
            setActionError(null);
            setBusy(source.id, true);
            replace({ ...source, enabled });
            try {
                replace(await scraperSourcesApi.update(source.id, { enabled }));
            } catch (error) {
                replace(source);
                setActionError(adminErrorMessage(error));
            } finally {
                setBusy(source.id, false);
            }
        },
        [replace, setBusy],
    );

    const run = useCallback(
        async (source: ScraperSource) => {
            setActionError(null);
            setBusy(source.id, true);
            replace({ ...source, isRunning: true, lastRunStatus: 'running' });
            try {
                replace(await scraperSourcesApi.run(source.id));
            } catch (error) {
                replace(source);
                setActionError(adminErrorMessage(error));
            } finally {
                setBusy(source.id, false);
            }
        },
        [replace, setBusy],
    );

    const create = useCallback(async (payload: CreateScraperSourcePayload) => {
        const created = await scraperSourcesApi.create(payload);
        setSources((current) => [...current, created]);
        return created;
    }, []);

    return {
        sources,
        isLoading,
        loadError,
        access,
        actionError,
        clearActionError: () => setActionError(null),
        isBusy: (id: string) => busyIds.has(id),
        reload: load,
        setEnabled,
        run,
        create,
    };
}
