import { useCallback, useEffect, useRef, useState } from "react";
import { Article, fetchNews, isFavorite, toggleFavorite } from "../lib/newsapi";

interface HeadlinesListProps {
  category: string;
  search: string;
  favoritesMode: boolean;
  favorites: Article[];
  onFavoritesChange: (favorites: Article[]) => void;
}

interface PageCache {
  articles: Article[];
  totalFound: number;
}

function ArticleSkeleton() {
  return (
    <div
      className="featured-card skeleton"
      role="status"
      aria-label="Loading article"
    >
      <div className="skeleton-image" />
      <div className="skeleton-panel">
        <div className="skeleton-line skeleton-line--title" />
        <div className="skeleton-line skeleton-line--short" />
        <div className="skeleton-line" />
        <div className="skeleton-line skeleton-line--medium" />
      </div>
    </div>
  );
}

export default function HeadlinesList({
  category,
  search,
  favoritesMode,
  favorites,
  onFavoritesChange,
}: HeadlinesListProps) {
  const [page, setPage] = useState(1);
  const [index, setIndex] = useState(0);
  const [articles, setArticles] = useState<Article[]>([]);
  const [totalFound, setTotalFound] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [favIndex, setFavIndex] = useState(0);

  const cacheRef = useRef<Map<string, Map<number, PageCache>>>(new Map());
  const prefetchRef = useRef<Map<string, Map<number, PageCache>>>(new Map());

  const filterKey = favoritesMode
    ? "__favorites__"
    : `${category}::${search.trim()}`;

  const getFilterCache = (map: Map<string, Map<number, PageCache>>) => {
    if (!map.has(filterKey)) map.set(filterKey, new Map());
    return map.get(filterKey)!;
  };

  const loadPage = useCallback(
    async (
      targetPage: number,
      opts?: { silent?: boolean; fromPrefetch?: boolean },
    ) => {
      const cache = getFilterCache(cacheRef.current);
      const prefetch = getFilterCache(prefetchRef.current);

      if (opts?.fromPrefetch && prefetch.has(targetPage)) {
        const cached = prefetch.get(targetPage)!;
        cache.set(targetPage, cached);
        prefetch.delete(targetPage);
        setArticles(cached.articles);
        setTotalFound(cached.totalFound);
        setPage(targetPage);
        return cached;
      }

      if (cache.has(targetPage)) {
        const cached = cache.get(targetPage)!;
        setArticles(cached.articles);
        setTotalFound(cached.totalFound);
        setPage(targetPage);
        return cached;
      }

      if (!opts?.silent) {
        setLoading(true);
        setError(null);
      }

      try {
        const response = await fetchNews({
          page: targetPage,
          ...(search.trim()
            ? { search: search.trim() }
            : { categories: category }),
        });

        const entry: PageCache = {
          articles: response.data,
          totalFound: response.meta.found,
        };

        cache.set(targetPage, entry);
        setArticles(entry.articles);
        setTotalFound(entry.totalFound);
        setPage(targetPage);
        setError(null);
        return entry;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to load news";
        if (!opts?.silent) {
          setError(message);
          setArticles([]);
        }
        return null;
      } finally {
        if (!opts?.silent) setLoading(false);
      }
    },
    [category, search],
  );

  const prefetchPage = useCallback(
    (targetPage: number) => {
      if (targetPage < 1) return;
      const cache = getFilterCache(cacheRef.current);
      const prefetch = getFilterCache(prefetchRef.current);
      if (cache.has(targetPage) || prefetch.has(targetPage)) return;

      fetchNews({
        page: targetPage,
        ...(search.trim()
          ? { search: search.trim() }
          : { categories: category }),
      })
        .then((response) => {
          prefetch.set(targetPage, {
            articles: response.data,
            totalFound: response.meta.found,
          });
        })
        .catch(() => {});
    },
    [category, search, filterKey],
  );

  // Reset when filters change
  useEffect(() => {
    if (favoritesMode) {
      setLoading(false);
      setError(null);
      setFavIndex(0);
      return;
    }

    setPage(1);
    setIndex(0);
    setArticles([]);
    setTotalFound(0);
    setLoading(true);
    setError(null);

    loadPage(1);
  }, [category, search, favoritesMode, loadPage]);

  // Prefetch adjacent pages
  useEffect(() => {
    if (favoritesMode || loading || articles.length === 0) return;

    const totalPages = Math.max(1, Math.ceil(totalFound / 3));

    if (index === 1 && page < totalPages) {
      prefetchPage(page + 1);
    }

    if (index === 0 && page > 1) {
      prefetchPage(page - 1);
    }
  }, [
    index,
    page,
    articles.length,
    totalFound,
    loading,
    favoritesMode,
    prefetchPage,
  ]);

  const totalPages = Math.max(1, Math.ceil(totalFound / 3));
  const currentArticle = favoritesMode ? favorites[favIndex] : articles[index];
  const saved = currentArticle ? isFavorite(currentArticle.uuid) : false;

  const goToArticle = async (targetPage: number, targetIndex: number) => {
    if (favoritesMode) {
      setFavIndex(targetIndex);
      return;
    }

    if (targetPage === page) {
      setIndex(targetIndex);
      return;
    }

    const prefetch = getFilterCache(prefetchRef.current);
    const hasPrefetch = prefetch.has(targetPage);

    if (hasPrefetch) {
      await loadPage(targetPage, { fromPrefetch: true });
      setIndex(targetIndex);
    } else {
      setLoading(true);
      await loadPage(targetPage);
      setIndex(targetIndex);
    }
  };

  const goFirst = () => goToArticle(1, 0);

  const goPrev = () => {
    if (favoritesMode) {
      setFavIndex((i) => Math.max(0, i - 1));
      return;
    }
    if (index > 0) {
      setIndex(index - 1);
    } else if (page > 1) {
      goToArticle(page - 1, 2);
    }
  };

  const goNext = () => {
    if (favoritesMode) {
      setFavIndex((i) => Math.min(favorites.length - 1, i + 1));
      return;
    }
    if (index < articles.length - 1) {
      setIndex(index + 1);
    } else if (page < totalPages) {
      goToArticle(page + 1, 0);
    }
  };

  const handleToggleFavorite = () => {
    if (!currentArticle) return;
    const next = toggleFavorite(currentArticle);
    onFavoritesChange(next);
  };

  if (favoritesMode) {
    if (favorites.length === 0) {
      return (
        <div className="content-area">
          <div className="empty-state" role="status">
            <p>No saved favorites yet.</p>
            <p className="empty-state__hint">
              Tap &ldquo;Save to Favorites&rdquo; on any article to add it here.
            </p>
          </div>
        </div>
      );
    }

    const favPage = Math.floor(favIndex / 3) + 1;
    const favIndexInPage = favIndex % 3;
    const favPageItems = favorites.slice((favPage - 1) * 3, favPage * 3);

    return (
      <div className="content-area">
        <FeaturedCard
          article={currentArticle}
          saved={isFavorite(currentArticle.uuid)}
          onToggleFavorite={handleToggleFavorite}
        />
        <Pager
          index={favIndexInPage}
          articlesOnPage={favPageItems}
          pageNum={favPage}
          totalPages={Math.max(1, Math.ceil(favorites.length / 3))}
          onFirst={() => setFavIndex(0)}
          onPrev={goPrev}
          onNext={goNext}
          onDotClick={(i) => setFavIndex((favPage - 1) * 3 + i)}
          dotOffset={(favPage - 1) * 3}
          dotsCount={favPageItems.length}
          canGoNext={favIndex < favorites.length - 1}
          canGoPrev={favIndex > 0}
        />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="content-area">
        <ArticleSkeleton />
      </div>
    );
  }

  if (error) {
    return (
      <div className="content-area">
        <div className="error-state" role="alert">
          <p>{error}</p>
        </div>
      </div>
    );
  }

  if (!currentArticle) {
    return (
      <div className="content-area">
        <div className="empty-state" role="status">
          <p>No articles found.</p>
        </div>
      </div>
    );
  }

  const dotsCount = articles.length;

  return (
    <div className="content-area">
      <FeaturedCard
        article={currentArticle}
        saved={saved}
        onToggleFavorite={handleToggleFavorite}
      />
      <Pager
        index={index}
        articlesOnPage={articles}
        pageNum={page}
        totalPages={totalPages}
        onFirst={goFirst}
        onPrev={goPrev}
        onNext={goNext}
        onDotClick={(i) => setIndex(i)}
        dotOffset={(page - 1) * 3}
        dotsCount={dotsCount}
        canGoNext={index < articles.length - 1 || page < totalPages}
        canGoPrev={index > 0 || page > 1}
      />
    </div>
  );
}

interface FeaturedCardProps {
  article: Article;
  saved: boolean;
  onToggleFavorite: () => void;
}

function FeaturedCard({ article, saved, onToggleFavorite }: FeaturedCardProps) {
  const description = article.description || article.snippet || "";
  const imageSrc = article.image_url || "/placeholder.png";

  return (
    <article className="featured-card" aria-label={article.title}>
      <img
        className="featured-card__image"
        src={imageSrc}
        alt={article.title}
        onError={(e) => {
          (e.target as HTMLImageElement).src = "/placeholder.png";
        }}
      />
      <div className="featured-card__overlay">
        <span className="featured-card__source">{article.source}</span>
        <h2 className="featured-card__title">{article.title}</h2>
        {description && (
          <p className="featured-card__description">{description}</p>
        )}
        <div className="featured-card__actions">
          <a
            className="btn btn--primary"
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            View Full Article
          </a>
          <button
            type="button"
            className={`btn btn--ghost ${saved ? "btn--saved" : ""}`}
            onClick={onToggleFavorite}
            aria-pressed={saved}
          >
            {saved ? "★ Saved" : "☆ Save to Favorites"}
          </button>
        </div>
      </div>
    </article>
  );
}

interface PagerProps {
  index: number;
  articlesOnPage: Article[];
  pageNum: number;
  totalPages: number;
  onFirst: () => void;
  onPrev: () => void;
  onNext: () => void;
  onDotClick: (index: number) => void;
  dotOffset: number;
  dotsCount?: number;
  canGoNext?: boolean;
  canGoPrev?: boolean;
}

function Pager({
  index,
  pageNum,
  totalPages,
  onFirst,
  onPrev,
  onNext,
  onDotClick,
  dotOffset,
  articlesOnPage,
  dotsCount,
  canGoNext = true,
  canGoPrev = true,
}: PagerProps) {
  const count = dotsCount ?? articlesOnPage.length;

  return (
    <nav className="pager" aria-label="Article pagination">
      <button
        type="button"
        className="pager__btn"
        onClick={onFirst}
        disabled={pageNum === 1 && index === 0}
        aria-label="First page"
      >
        &laquo;
      </button>
      <button
        type="button"
        className="pager__btn"
        onClick={onPrev}
        disabled={!canGoPrev && index === 0}
        aria-label="Previous article"
      >
        &lsaquo;
      </button>

      <div className="pager__dots" role="group" aria-label="Article numbers">
        {Array.from({ length: count }).map((_, i) => {
          const absNum = dotOffset + i + 1;
          const isActive = i === index;
          return (
            <button
              key={absNum}
              type="button"
              className={`pager__dot ${isActive ? "pager__dot--active" : ""}`}
              onClick={() => onDotClick(i)}
              aria-label={`Article ${absNum}`}
              aria-current={isActive ? "step" : undefined}
            >
              {absNum}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        className="pager__btn"
        onClick={onNext}
        disabled={!canGoNext}
        aria-label="Next article"
      >
        &rsaquo;
      </button>

      <span className="pager__info" aria-hidden="true">
        Page {pageNum} / {totalPages}
      </span>
    </nav>
  );
}
