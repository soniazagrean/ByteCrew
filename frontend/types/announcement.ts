export interface Announcement {
  id: string;
  title: string;
  description: string | null;
  url: string;
  faculty: string;
  source: string;
  imageUrl: string | null;
  publishedAt: string;
}

export interface AnnouncementQuery {
  page?: number;
  limit?: number;
  keyword?: string;
  faculty?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface AnnouncementPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface PaginatedAnnouncementsResponse {
  data: Announcement[];
  pagination: AnnouncementPagination;
}