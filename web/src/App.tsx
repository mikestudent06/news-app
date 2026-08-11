import { useCallback, useState } from 'react';
import HeadlinesList from './components/HeadlinesList';
import {
  CATEGORIES,
  Category,
  loadFavorites,
  type Article,
} from './lib/newsapi';

export default function App() {
  const [category, setCategory] = useState<Category>('tech');
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [favoritesMode, setFavoritesMode] = useState(false);
  const [favorites, setFavorites] = useState<Article[]>(() => loadFavorites());

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFavoritesMode(false);
    setSearch(searchInput.trim());
  };

  const handleCategoryChange = (cat: Category) => {
    setFavoritesMode(false);
    setCategory(cat);
  };

  const handleShowFavorites = () => {
    setFavoritesMode(true);
    setFiltersOpen(false);
  };

  const handleExitFavorites = useCallback(() => {
    setFavoritesMode(false);
  }, []);

  const handleFavoritesChange = useCallback((next: Article[]) => {
    setFavorites(next);
  }, []);

  return (
    <div className="app">
      <header className="header">
        <h1 className="header__title">News Reader</h1>
        <button
          type="button"
          className="filters-toggle"
          onClick={() => setFiltersOpen((o) => !o)}
          aria-expanded={filtersOpen}
          aria-controls="sidebar-filters"
        >
          {filtersOpen ? 'Hide Filters' : 'Show Filters'}
        </button>
      </header>

      <div className="layout">
        <aside
          id="sidebar-filters"
          className={`sidebar ${filtersOpen ? 'sidebar--open' : ''}`}
          role="navigation"
          aria-label="Filters and categories"
        >
          <form className="search-form" onSubmit={handleSearchSubmit}>
            <label htmlFor="search-input" className="visually-hidden">
              Search news
            </label>
            <input
              id="search-input"
              type="search"
              className="search-input"
              placeholder="Search headlines…"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
            <button type="submit" className="btn btn--secondary">
              Search
            </button>
          </form>

          {search && !favoritesMode && (
            <button
              type="button"
              className="clear-search"
              onClick={() => {
                setSearchInput('');
                setSearch('');
              }}
            >
              Clear search
            </button>
          )}

          <nav className="categories" aria-label="Categories">
            <h2 className="sidebar__heading">Categories</h2>
            <ul className="categories__list" role="list">
              {CATEGORIES.map((cat) => (
                <li key={cat}>
                  <button
                    type="button"
                    className={`category-btn ${
                      !favoritesMode && category === cat && !search ? 'category-btn--active' : ''
                    }`}
                    onClick={() => handleCategoryChange(cat)}
                    aria-current={
                      !favoritesMode && category === cat && !search ? 'page' : undefined
                    }
                  >
                    {cat.charAt(0).toUpperCase() + cat.slice(1)}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          <div className="sidebar__footer">
            {favoritesMode ? (
              <button
                type="button"
                className="btn btn--favorites btn--active"
                onClick={handleExitFavorites}
              >
                ← Back to Live News
              </button>
            ) : (
              <button
                type="button"
                className="btn btn--favorites"
                onClick={handleShowFavorites}
              >
                ★ Favorites ({favorites.length})
              </button>
            )}
          </div>
        </aside>

        <main className="main" role="main">
          {favoritesMode && (
            <div className="view-banner" role="status">
              Viewing saved favorites
            </div>
          )}
          <HeadlinesList
            category={category}
            search={search}
            favoritesMode={favoritesMode}
            favorites={favorites}
            onFavoritesChange={handleFavoritesChange}
          />
        </main>
      </div>
    </div>
  );
}
