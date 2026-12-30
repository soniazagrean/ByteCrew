const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export type DiscountCategory = 'FOOD' | 'TECH' | 'BOOKS' | 'FITNESS';

export interface DiscountItem {
  id: string;
  title: string;
  partner: string;
  category: DiscountCategory;
  percentage: number;
  promoCode: string | null;
  location: string | null;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedDiscountsResponse {
  items: DiscountItem[];
  total: number;
  page: number;
  limit: number;
}

export interface DiscountQueryFilters {
  category?: DiscountCategory | 'ALL';
  search?: string;
  includeExpired?: boolean;
  page?: number;
  limit?: number;
}

export interface UpsertDiscountPayload {
  title: string;
  partner: string;
  category: DiscountCategory;
  percentage: number;
  promoCode?: string | null;
  location?: string | null;
  expiresAt: string;
}

const STORAGE_KEY = 'bytecrew_student_discounts_v2';

const SEED_DISCOUNTS: DiscountItem[] = [
  {
    id: 'disc-ubb-food-1',
    title: '20% reducere la meniul zilei & cafea de specialitate',
    partner: 'Campus Coffee & Bistro',
    category: 'FOOD',
    percentage: 20,
    promoCode: 'UBBFOOD20',
    location: 'Cluj-Napoca, Str. Universității 5',
    expiresAt: '2027-06-30T23:59:59.000Z',
    createdAt: '2026-11-10T10:00:00.000Z',
    updatedAt: '2026-11-10T10:00:00.000Z',
  },
  {
    id: 'disc-ubb-tech-1',
    title: '15% discount la laptopuri, accesorii și periferice',
    partner: 'Altex Student Hub',
    category: 'TECH',
    percentage: 15,
    promoCode: 'STUDTECH15',
    location: 'Iulius Mall Cluj & Online',
    expiresAt: '2027-05-31T23:59:59.000Z',
    createdAt: '2026-11-12T12:00:00.000Z',
    updatedAt: '2026-11-12T12:00:00.000Z',
  },
  {
    id: 'disc-ubb-books-1',
    title: '25% reducere la carte academică, beletristică și papetărie',
    partner: 'Librăria Cărturești',
    category: 'BOOKS',
    percentage: 25,
    promoCode: 'UBBREAD25',
    location: 'Str. Napoca 15 / Platinia / Iulius Mall',
    expiresAt: '2027-09-30T23:59:59.000Z',
    createdAt: '2026-11-15T09:30:00.000Z',
    updatedAt: '2026-11-15T09:30:00.000Z',
  },
  {
    id: 'disc-ubb-gym-1',
    title: '30% reducere la abonamentul lunar Full Fitness & Piscină',
    partner: '18 Gym & World Class Student',
    category: 'FITNESS',
    percentage: 30,
    promoCode: 'UBBFIT30',
    location: 'Str. Teodor Mihali 58 / Zorilor / Mărăști',
    expiresAt: '2027-04-30T23:59:59.000Z',
    createdAt: '2026-11-18T14:00:00.000Z',
    updatedAt: '2026-11-18T14:00:00.000Z',
  },
  {
    id: 'disc-ubb-food-2',
    title: '1+1 Gratis la orice pizza medie în intervalul 12:00–16:00',
    partner: 'Marty Campus Express',
    category: 'FOOD',
    percentage: 50,
    promoCode: 'STUDPIZZA50',
    location: 'Complex Studențesc Hașdeu, Str. B.P. Hașdeu 45',
    expiresAt: '2027-03-31T23:59:59.000Z',
    createdAt: '2026-11-20T11:15:00.000Z',
    updatedAt: '2026-11-20T11:15:00.000Z',
  },
  {
    id: 'disc-ubb-tech-2',
    title: '100% Gratuit pachet JetBrains All Products & GitHub Pro',
    partner: 'JetBrains Education',
    category: 'TECH',
    percentage: 100,
    promoCode: 'UBBDEV100',
    location: 'Online (cu email @stud.ubbcluj.ro)',
    expiresAt: '2027-12-31T23:59:59.000Z',
    createdAt: '2026-11-21T08:00:00.000Z',
    updatedAt: '2026-11-21T08:00:00.000Z',
  },
  {
    id: 'disc-ubb-books-2',
    title: '20% reducere la cursuri tipărite și manuale universitare',
    partner: 'Presa Universitară Clujeană',
    category: 'BOOKS',
    percentage: 20,
    promoCode: 'PUC20UBB',
    location: 'Str. B.P. Hașdeu 51, Cluj-Napoca',
    expiresAt: '2027-07-15T23:59:59.000Z',
    createdAt: '2026-11-22T15:00:00.000Z',
    updatedAt: '2026-11-22T15:00:00.000Z',
  },
  {
    id: 'disc-ubb-gym-2',
    title: '25% reducere la abonamentul de escaladă și bouldering',
    partner: 'Centrala Escaladă Cluj',
    category: 'FITNESS',
    percentage: 25,
    promoCode: 'CLIMBUBB25',
    location: 'Str. Henri Barbusse 59-61, Cluj-Napoca',
    expiresAt: '2027-08-31T23:59:59.000Z',
    createdAt: '2026-11-24T16:45:00.000Z',
    updatedAt: '2026-11-24T16:45:00.000Z',
  },
];

function readLocalDiscounts(): DiscountItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_DISCOUNTS));
      return [...SEED_DISCOUNTS];
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [...SEED_DISCOUNTS];
  } catch {
    return [...SEED_DISCOUNTS];
  }
}

function writeLocalDiscounts(items: DiscountItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignoră în medii fără localStorage
  }
}

function getAuthToken(): string | null {
  try {
    return localStorage.getItem('access_token') || localStorage.getItem('token') || null;
  } catch {
    return null;
  }
}

function filterLocally(
  items: DiscountItem[],
  filters: DiscountQueryFilters
): PaginatedDiscountsResponse {
  const now = Date.now();
  const query = (filters.search || '').trim().toLowerCase();

  const filtered = items.filter((item) => {
    if (!filters.includeExpired && new Date(item.expiresAt).getTime() < now) {
      return false;
    }
    if (filters.category && filters.category !== 'ALL' && item.category !== filters.category) {
      return false;
    }
    if (query) {
      const haystack = [item.title, item.partner, item.location ?? '', item.promoCode ?? '']
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) {
        return false;
      }
    }
    return true;
  });

  const page = filters.page ?? 1;
  const limit = filters.limit ?? 50;
  const start = (page - 1) * limit;

  return {
    items: filtered.slice(start, start + limit),
    total: filtered.length,
    page,
    limit,
  };
}

export const discountsApi = {
  async list(filters: DiscountQueryFilters = {}): Promise<PaginatedDiscountsResponse> {
    const params = new URLSearchParams();
    if (filters.category && filters.category !== 'ALL') {
      params.set('category', filters.category);
    }
    if (filters.search?.trim()) {
      params.set('search', filters.search.trim());
    }
    if (filters.includeExpired) {
      params.set('includeExpired', 'true');
    }
    if (filters.page) {
      params.set('page', String(filters.page));
    }
    if (filters.limit) {
      params.set('limit', String(filters.limit));
    }

    const queryString = params.toString();
    const url = `${API_BASE_URL}/discounts${queryString ? `?${queryString}` : ''}`;

    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data: PaginatedDiscountsResponse = await response.json();
      if (Array.isArray(data.items) && data.items.length > 0) {
        return data;
      }
      // Dacă baza de date e goală la pornire, afișăm catalogul local seed
      return filterLocally(readLocalDiscounts(), filters);
    } catch {
      return filterLocally(readLocalDiscounts(), filters);
    }
  },

  async create(payload: UpsertDiscountPayload): Promise<DiscountItem> {
    const token = getAuthToken();

    try {
      if (!token || token.startsWith('demo-')) {
        throw new Error('offline-fallback');
      }
      const response = await fetch(`${API_BASE_URL}/discounts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return await response.json();
    } catch {
      const nowIso = new Date().toISOString();
      const created: DiscountItem = {
        id: crypto.randomUUID(),
        title: payload.title.trim(),
        partner: payload.partner.trim(),
        category: payload.category,
        percentage: Number(payload.percentage),
        promoCode: payload.promoCode?.trim() || null,
        location: payload.location?.trim() || null,
        expiresAt: new Date(payload.expiresAt).toISOString(),
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      const existing = readLocalDiscounts();
      writeLocalDiscounts([created, ...existing]);
      return created;
    }
  },

  async update(id: string, payload: Partial<UpsertDiscountPayload>): Promise<DiscountItem> {
    const token = getAuthToken();

    try {
      if (!token || token.startsWith('demo-')) {
        throw new Error('offline-fallback');
      }
      const response = await fetch(`${API_BASE_URL}/discounts/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return await response.json();
    } catch {
      const existing = readLocalDiscounts();
      let updatedItem: DiscountItem | null = null;
      const next = existing.map((item) => {
        if (item.id !== id) return item;
        updatedItem = {
          ...item,
          ...(payload.title !== undefined ? { title: payload.title.trim() } : {}),
          ...(payload.partner !== undefined ? { partner: payload.partner.trim() } : {}),
          ...(payload.category !== undefined ? { category: payload.category } : {}),
          ...(payload.percentage !== undefined ? { percentage: Number(payload.percentage) } : {}),
          ...(payload.promoCode !== undefined
            ? { promoCode: payload.promoCode?.trim() || null }
            : {}),
          ...(payload.location !== undefined
            ? { location: payload.location?.trim() || null }
            : {}),
          ...(payload.expiresAt !== undefined
            ? { expiresAt: new Date(payload.expiresAt).toISOString() }
            : {}),
          updatedAt: new Date().toISOString(),
        };
        return updatedItem;
      });
      writeLocalDiscounts(next);
      if (!updatedItem) {
        throw new Error('Reducerea nu a fost găsită.');
      }
      return updatedItem;
    }
  },

  async remove(id: string): Promise<void> {
    const token = getAuthToken();

    try {
      if (!token || token.startsWith('demo-')) {
        throw new Error('offline-fallback');
      }
      const response = await fetch(`${API_BASE_URL}/discounts/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (!response.ok && response.status !== 204) {
        throw new Error(`HTTP ${response.status}`);
      }
    } catch {
      const existing = readLocalDiscounts();
      writeLocalDiscounts(existing.filter((item) => item.id !== id));
    }
  },
};