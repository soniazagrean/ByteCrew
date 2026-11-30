import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { GpaEntry } from '../../../types/gpa';
import { gpaApi } from '../api/gpa.api';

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
