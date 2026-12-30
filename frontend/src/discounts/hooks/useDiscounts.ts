import { useCallback, useEffect, useState } from 'react';
import {
  DiscountCategory,
  DiscountItem,
  discountsApi,
  UpsertDiscountPayload,
} from '../api/discounts.api';

export function useDiscounts() {
  const [discounts, setDiscounts] = useState<DiscountItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<DiscountCategory | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [includeExpired, setIncludeExpired] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDiscounts = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await discountsApi.list({
        category: selectedCategory,
        search: searchQuery,
        includeExpired,
        limit: 50,
      });
      setDiscounts(res.items);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Nu s-au putut încărca reducerile studențești.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [selectedCategory, searchQuery, includeExpired]);

  useEffect(() => {
    fetchDiscounts();
  }, [fetchDiscounts]);

  const createDiscount = useCallback(
    async (payload: UpsertDiscountPayload) => {
      const created = await discountsApi.create(payload);
      await fetchDiscounts();
      return created;
    },
    [fetchDiscounts]
  );

  const updateDiscount = useCallback(
    async (id: string, payload: Partial<UpsertDiscountPayload>) => {
      const updated = await discountsApi.update(id, payload);
      await fetchDiscounts();
      return updated;
    },
    [fetchDiscounts]
  );

  const deleteDiscount = useCallback(
    async (id: string) => {
      await discountsApi.remove(id);
      await fetchDiscounts();
    },
    [fetchDiscounts]
  );

  return {
    discounts,
    selectedCategory,
    setSelectedCategory,
    searchQuery,
    setSearchQuery,
    includeExpired,
    setIncludeExpired,
    isLoading,
    error,
    refresh: fetchDiscounts,
    createDiscount,
    updateDiscount,
    deleteDiscount,
  };
}