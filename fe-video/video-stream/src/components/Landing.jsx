// FILE: src/components/Landing.jsx
import React, { useEffect, useMemo, useState, useContext } from 'react';
import api from '../api/axiosInstance';
import '../index.css';
import { AuthContext } from '../context/AuthContext';
import HeroSlider from './HeroSlider';
import ParallaxScroll from './ParallaxScroll';

const Landing = ({ setactive, setid, selectedMedia, setSelectedMedia, setresults }) => {
  const { user } = useContext(AuthContext); 
  
  const [data, setData] = useState({ trending: [], topRated: [], popular: [], genreShelves: [], loading: true });
  const [searchInput, setSearchInput] = useState("");
  const [toast, setToast] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const genres = selectedMedia === 'tv'
      ? [
          { id: 10759, name: 'Action & Adventure' },
          { id: 10765, name: 'Sci-Fi & Fantasy' },
          { id: 9648, name: 'Mystery & Suspense' },
          { id: 35, name: 'Feel-Good Comedy' },
        ]
      : [
          { id: 28, name: 'Action & Adventure' },
          { id: 878, name: 'Sci-Fi Worlds' },
          { id: 9648, name: 'Mystery & Suspense' },
          { id: 35, name: 'Feel-Good Comedy' },
        ];

    const fetchMedia = async () => {
      setData({ trending: [], topRated: [], popular: [], genreShelves: [], loading: true });
      try {
        const response = await api.get(`/landing`);
        const rawData = response.data;
        if (cancelled) return;
        const isTv = selectedMedia === 'tv';
        setData({
          trending: isTv ? rawData.trendingTv || [] : rawData.trendingMovie || [],
          topRated: isTv ? rawData.topRatedTv || [] : rawData.topRatedMovie || [],
          popular: isTv ? rawData.popularTv || [] : rawData.popularMovie || [],
          genreShelves: [],
          loading: false,
        });

        const requests = [
          ...genres.map(async (genre) => {
            const { data: result } = await api.get('/discover', { params: { mediaType: selectedMedia, genreId: genre.id, page: 1 } });
            return { ...genre, mediaType: selectedMedia, items: result.results || [] };
          }),
          api.get('/discover', { params: { mediaType: 'anime', page: 1 } })
            .then(({ data: result }) => ({ id: 'anime', name: 'Anime Spotlight', mediaType: 'anime', items: result.results || [] })),
        ];
        const results = await Promise.allSettled(requests);
        if (!cancelled) {
          setData((current) => ({
            ...current,
            genreShelves: results.filter((result) => result.status === 'fulfilled' && result.value.items.length > 0).map((result) => result.value),
          }));
        }
      } catch (err) {
        console.error("Fetch error:", err);
        if (!cancelled) setData((prev) => ({ ...prev, loading: false }));
      }
    };
    fetchMedia();
    return () => { cancelled = true; };
  }, [selectedMedia]);

  const addToWatchlist = async (m, mediaType = selectedMedia) => {
    try {
      await api.post("/watchlist", { 
          mediaId: m.id, 
          mediaType: mediaType === 'anime' ? 'tv' : mediaType, 
          status: 'PLAN_TO_WATCH' 
      });
      setToast(`Added to My List`);
      setTimeout(() => setToast(null), 3000);
    } catch (err) { 
      console.error(err); 
      if (err.response && err.response.status === 409) {
          setToast("Already in your watchlist!");
          setTimeout(() => setToast(null), 3000);
      } else if (err.response && err.response.status === 401) {
          alert("Please log in to add movies to your watchlist!");
      }
    }
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchInput.trim()) return;
    try {
      const res = await api.get("/search", {
        params: { search_query: searchInput, selectedMedia: selectedMedia }
      });
      setresults(res.data);
      setactive('search');
    } catch (err) {
      console.error("Search error:", err);
    }
  };

  const handleMediaClick = (id, mediaType = selectedMedia) => {
    setSelectedMedia(mediaType === 'anime' ? 'tv' : mediaType);
    setid(id);
    setactive("player");
  };

  const parallaxItems = useMemo(() => {
    const unique = new Map();
    const catalogItems = [
      ...data.trending.map((item) => ({ ...item, mediaType: selectedMedia })),
      ...data.genreShelves.filter((shelf) => shelf.mediaType === 'anime').flatMap((shelf) => shelf.items.map((item) => ({ ...item, mediaType: 'anime' }))),
      ...data.popular.map((item) => ({ ...item, mediaType: selectedMedia })),
      ...data.topRated.map((item) => ({ ...item, mediaType: selectedMedia })),
      ...data.genreShelves.flatMap((shelf) => shelf.items.map((item) => ({ ...item, mediaType: shelf.mediaType }))),
    ];
    catalogItems.forEach((item) => {
      const thumbnailPath = item.backdrop_path || item.poster_path;
      if (!thumbnailPath || unique.has(`${item.mediaType}-${item.id}`)) return;
      unique.set(`${item.mediaType}-${item.id}`, {
        id: item.id,
        title: item.title || item.name,
        mediaType: item.mediaType,
        src: `https://image.tmdb.org/t/p/w780${thumbnailPath}`,
      });
    });
    return [...unique.values()].slice(0, 30);
  }, [data.genreShelves, data.popular, data.topRated, data.trending, selectedMedia]);

  return (
    <div className="landing-root">
      {toast && (
        <div style={{ position: 'fixed', top: '20px', left: '50%', transform: 'translateX(-50%)', background: 'var(--surface-deep)', color: 'var(--text-on-accent)', padding: '10px 20px', borderRadius: '4px', fontWeight: 'bold', zIndex: 9999 }}>
          {toast}
        </div>
      )}

      <nav className="nav-container">
        {/* 1. Logo */}
        <div className="nav-logo" style={{ flex: 1, display: 'flex', justifyContent: 'flex-start', color: 'var(--text-color)', fontWeight: '900', fontSize: '24px' }}>
          MOONWATCH
        </div>

        {/* 2. Toggle Pill */}
        <div className="nav-pill" style={{ flex: '0 1 auto' }}>
          <div className="nav-slider" style={{ left: selectedMedia === 'movie' ? '4px' : 'calc(50% + 1px)' }} />
          <button className={`nav-item ${selectedMedia === 'movie' ? 'active' : ''}`} onClick={() => setSelectedMedia('movie')}>Movies</button>
          <button className={`nav-item ${selectedMedia === 'tv' ? 'active' : ''}`} onClick={() => setSelectedMedia('tv')}>TV Shows</button>
        </div>

        {/* 3. Search Bar & Auth (Side-by-side on mobile!) */}
        <div className="nav-actions">
          <form onSubmit={handleSearch} className="search-form">
            <input 
              type="text" 
              placeholder="Search..." 
              className="search-input-premium"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
            />
          </form>

          {/* DYNAMIC AUTH BUTTON */}
          {user ? (
            <>
            <button className="login-btn" onClick={() => setactive('for-you')} style={{ marginRight: 10 }}>For You</button>
            <div 
              onClick={() => setactive('profile')}
              style={{ 
                  width: '40px', height: '40px', borderRadius: '50%', 
                  background: 'var(--accent-red)', color: 'var(--text-on-accent)', 
                  display: 'flex', alignItems: 'center', justifyContent: 'center', 
                  fontWeight: 'bold', fontSize: '18px', cursor: 'pointer',
                  boxShadow: '0 4px 10px rgba(17, 24, 33, 0.3)',
                  flexShrink: 0 
              }}
              title="Go to Profile"
            >
              {user?.username?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            </>
          ) : (
            <button className="login-btn" onClick={() => setactive('login')}>
              Sign In
            </button>
          )}
        </div>
      </nav>

      <main className="main-content">
        {data.loading ? (
          <div className="loader">Preparing Cinema...</div>
        ) : (
          <>
          {data.trending.length > 0 && (
              <HeroSlider 
                movies={data.trending} 
                setid={setid} 
                setactive={setactive} 
                selectedMedia={selectedMedia}
              />
            )}
            <section className="shelf">
              <h2 className="shelf-title">Trending {selectedMedia === 'movie' ? 'Now' : 'Series'}</h2>
              <div className="horizontal-scroll">
                {data.trending.map(item => (
                  <MediaCard 
                    key={item.id} 
                    item={item} 
                    onClick={() => handleMediaClick(item.id)} 
                    onAdd={() => addToWatchlist(item)}
                  />
                ))}
              </div>
            </section>

            <section className="shelf">
              <h2 className="shelf-title">Popular with viewers</h2>
              <div className="horizontal-scroll">
                {data.popular.map((item) => (
                  <MediaCard key={item.id} item={item} onClick={() => handleMediaClick(item.id)} onAdd={() => addToWatchlist(item)} />
                ))}
              </div>
            </section>

            {data.genreShelves.map((shelf) => (
              <section className="shelf" key={`${shelf.mediaType}-${shelf.id}`}>
                <h2 className="shelf-title">{shelf.name}</h2>
                <div className="horizontal-scroll">
                  {shelf.items.map((item) => (
                    <MediaCard
                      key={`${shelf.mediaType}-${item.id}`}
                      item={item}
                      onClick={() => handleMediaClick(item.id, shelf.mediaType)}
                      onAdd={() => addToWatchlist(item, shelf.mediaType)}
                    />
                  ))}
                </div>
              </section>
            ))}

            {parallaxItems.length > 0 && (
              <section className="browse-parallax-section">
                <h2 className="shelf-title">Explore the collection</h2>
                <ParallaxScroll images={parallaxItems} onSelect={(item) => handleMediaClick(item.id, item.mediaType)} />
              </section>
            )}

            <section className="shelf">
              <h2 className="shelf-title">Top Rated</h2>
              <div className="horizontal-scroll">
                {data.topRated.map(item => (
                  <MediaCard 
                    key={item.id} 
                    item={item} 
                    onClick={() => handleMediaClick(item.id)} 
                    onAdd={() => addToWatchlist(item)}
                  />
                ))}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
};

const MediaCard = ({ item, onClick, onAdd }) => (
  <div className="media-card" onClick={onClick}>
    <div className="poster-container">
      <img src={item.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : 'https://via.placeholder.com/500x750?text=No+Poster'} alt={item.title || item.name || 'Movie or series poster'} loading="lazy" />
      <div className="poster-overlay">
        <div className="play-btn">▶</div>
        <button 
          onClick={(e) => { 
            e.stopPropagation(); 
            onAdd(); 
          }} 
          style={{ 
            position: 'absolute', bottom: '20px', 
            background: 'var(--accent-red)', color: 'var(--text-on-accent)', border: 'none', 
            padding: '8px 16px', borderRadius: '4px', fontWeight: 'bold', 
            cursor: 'pointer', fontSize: '12px' 
          }}
        >
          + ADD TO LIST
        </button>
      </div>
    </div>
    <div className="meta">
      <p className="title">{item.title || item.name}</p>
      <span className="rating">★ {item.vote_average?.toFixed(1)}</span>
    </div>
  </div>
);

export default Landing;
