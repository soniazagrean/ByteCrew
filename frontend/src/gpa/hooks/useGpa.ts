import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { GpaEntry, GpaExportFormat, GpaExportTarget } from '../../../types/gpa';
import { downloadBlob, gpaApi } from '../api/gpa.api';

const OVERVIEW_KEY = ['gpa', 'semesters'] as const;

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const key = JSON.stringify(value);
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(JSON.parse(key) as T), delayMs);
    return () => clearTimeout(timer);
  }, [key, delayMs]);

  return debounced;
}

export function useGpaCalculation(entries: GpaEntry[], debounceMs = 300) {
  const debouncedEntries = useDebouncedValue(entries, debounceMs);

  return useQuery({
    queryKey: ['gpa', 'calculate', debouncedEntries],
    queryFn: () => gpaApi.calculate(debouncedEntries),
    placeholderData: keepPreviousData,
    staleTime: Infinity,
    retry: false,
  });
}

export function useGpaOverview(accessToken: string | null) {
  return useQuery({
    queryKey: OVERVIEW_KEY,
    queryFn: () => gpaApi.getOverview(accessToken as string),
    enabled: Boolean(accessToken),
  });
}

export function useSaveGpaSemester(accessToken: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ studyYear, semester, entries }: { studyYear: number; semester: number; entries: GpaEntry[] }) =>
      gpaApi.saveSemester(accessToken as string, studyYear, semester, entries),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: OVERVIEW_KEY }),
  });
}

export function useDeleteGpaSemester(accessToken: string | null) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ studyYear, semester }: { studyYear: number; semester: number }) =>
      gpaApi.deleteSemester(accessToken as string, studyYear, semester),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: OVERVIEW_KEY }),
  });
}

export function useExportGpa(accessToken: string | null) {
  return useMutation({
    mutationFn: async ({ target, format }: { target: GpaExportTarget; format: GpaExportFormat }) => {
      const { blob, fileName } = await gpaApi.fetchExport(accessToken as string, target, format);
      downloadBlob(blob, fileName);
    },
  });
}
