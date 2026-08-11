export interface Article {
  uuid: string;
  title: string;
  description: string | null;
  snippet: string | null;
  url: string;
  image_url: string | null;
  published_at: string;
  source: string;
  categories: string[];
  locale: string;
  language: string;
}

export interface NewsMeta {
  found: number;
  returned: number;
  page: number;
  limit: number;
}

export interface NewsResponse {
  meta: NewsMeta;
  data: Article[];
}

export interface FetchNewsParams {
  page?: number;
  categories?: string;
  search?: string;
}

const LIMIT = 3;

export function buildNewsUrl(params: FetchNewsParams): string {
  const query = new URLSearchParams({
    language: 'en',
    limit: String(LIMIT),
    page: String(params.page ?? 1),
  });

  if (params.search?.trim()) {
    query.set('search', params.search.trim());
  } else if (params.categories) {
    query.set('categories', params.categories);
  }

  return `/api/news/all?${query.toString()}`;
}

export async function fetchNews(params: FetchNewsParams): Promise<NewsResponse> {
  const url = buildNewsUrl(params);
  console.log('[newsapi] GET', url);

  const response = await fetch(url);

  if (response.status === 429) {
    throw new Error('Daily request limit reached. Please try again tomorrow.');
  }

  if (response.status === 401 || response.status === 403) {
    throw new Error('TheNewsApi authentication failed. Check your API token.');
  }

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error ?? `Request failed (${response.status})`);
  }

  return response.json();
}

export const PAGE_SIZE = LIMIT;

export function absoluteArticleNumber(page: number, index: number): number {
  return (page - 1) * LIMIT + index + 1;
}

export const CATEGORIES = [
  'tech',
  'general',
  'science',
  'sports',
  'business',
  'health',
  'entertainment',
  'politics',
  'food',
  'travel',
] as const;

export type Category = (typeof CATEGORIES)[number];

export const FAVORITES_KEY = 'news-reader-favorites';

export function loadFavorites(): Article[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    return raw ? (JSON.parse(raw) as Article[]) : [];
  } catch {
    return [];
  }
}

export function saveFavorites(favorites: Article[]): void {
  localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
}

export function toggleFavorite(article: Article): Article[] {
  const favorites = loadFavorites();
  const exists = favorites.some((f) => f.uuid === article.uuid);
  const next = exists
    ? favorites.filter((f) => f.uuid !== article.uuid)
    : [...favorites, article];
  saveFavorites(next);
  return next;
}

export function isFavorite(uuid: string): boolean {
  return loadFavorites().some((f) => f.uuid === uuid);
}
