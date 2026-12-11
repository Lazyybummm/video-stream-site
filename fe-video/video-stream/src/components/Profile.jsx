import React, { useCallback, useEffect, useMemo, useRef, useState, useContext } from 'react';
import api from '../api/axiosInstance';
import { AuthContext } from '../context/AuthContext';

const STATUS_TABS = [
  ['ONGOING', 'Continue watching'],
  ['PLAN_TO_WATCH', 'Planned'], ['COMPLETED', 'Watched'], ['DROPPED', 'Dropped'],
];
const Profile = ({ setactive, setid, setSelectedMedia, initialView = 'library', selectedGenre }) => {
  const { user, logout } = useContext(AuthContext);
  const [watchlist, setWatchlist] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('ONGOING');
  const [view, setView] = useState(initialView);
  const [recommendationType, setRecommendationType] = useState('movie');

  useEffect(() => {
    setView(initialView);
  }, [initialView]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!user) { setWatchlist([]); setLoading(false); return; }
      setLoading(true);
      try {
        const { data: rows } = await api.get('/watchlist');
        const items = await Promise.all(rows.map(async (row) => {
          try {
            const { data } = await api.get('/details', { params: { id: row.media_id, selectedMedia: row.media_type.toLowerCase() } });
            return { ...data, id: Number(row.media_id), mediaType: row.media_type.toLowerCase(), watchStatus: row.status, current_season: row.current_season, current_episode: row.current_episode };
          } catch { return null; }
        }));
        if (!cancelled) setWatchlist(items.filter(Boolean));
      } catch (err) { console.error('Failed to load watch history:', err); }
      finally { if (!cancelled) setLoading(false); }
    };
    load();
    return () => { cancelled = true; };
  }, [user]);

  const watchedGenres = useMemo(() => {
    const counts = new Map();
    watchlist.forEach((item) => (item.genres || []).forEach((genre) => {
      const current = counts.get(genre.id) || { ...genre, count: 0 };
      current.count += item.watchStatus === 'PLAN_TO_WATCH' ? 0.5 : 1;
      counts.set(genre.id, current);
    }));
    return [...counts.values()].sort((a, b) => b.count - a.count).slice(0, 5);
  }, [watchlist]);

  const updateWatchStatus = async (item, newStatus) => {
    try {
      await api.put('/watchlist', { mediaId: item.id, mediaType: item.mediaType.toUpperCase(), status: newStatus });
      setWatchlist((prev) => prev.map((entry) => entry.id === item.id && entry.mediaType === item.mediaType ? { ...entry, watchStatus: newStatus } : entry));
    } catch (error) { console.error('Failed to update status:', error); alert('Could not update status. Please try again.'); }
  };

  const play = (item) => {
    const mediaType = item.mediaType === 'anime' ? 'tv' : item.mediaType;
    setSelectedMedia(mediaType);
    setid(item.id);
    setactive('player');
  };
  const openTitle = (item, mediaType) => { setSelectedMedia(mediaType); setid(item.id); setactive('player'); };
  const viewMore = (genre) => setactive('for-you-genre', { category: { id: genre.id, name: genre.name, mediaType: recommendationType } });
  const currentItems = watchlist.filter((item) => item.watchStatus === tab);
  const excludedIds = useMemo(() => watchlist.map((item) => item.id), [watchlist]);

  if (!user) return <div style={pageStyle}><h2>You must be logged in to view this page.</h2><button onClick={() => setactive('login')}>Go to Login</button></div>;

  return (
    <div style={pageStyle}>
      <header className="profile-header">
        <div className="profile-info"><div className="profile-avatar-large">{user.username.charAt(0).toUpperCase()}</div><div className="profile-details"><h1>{user.username}'s Moonwatch</h1><p>Your watch history and picks</p></div></div>
        <div className="profile-actions">
          <button onClick={() => setactive('landing')} className="profile-nav-button">Browse</button>
          <button onClick={() => { setView('for-you'); setactive('for-you'); }} className="profile-nav-button">For You</button>
          <button onClick={() => { logout(); setactive('landing'); }} className="profile-nav-button profile-logout">Log Out</button>
        </div>
      </header>

      {view === 'for-you' || view === 'genre' ? (
        <section>
          {view === 'genre' ? <><button onClick={() => setactive('for-you')} className="profile-nav-button" style={{ marginBottom: 18 }}>← Back to For You</button><h2 style={headingStyle}>Because you like {selectedGenre?.name}</h2><p style={{ color: 'var(--text-muted)', marginBottom: 24 }}>More {selectedGenre?.name} picks based on your watch history.</p>{selectedGenre && <InfiniteGenreShelf key={`all-${selectedGenre.mediaType}-${selectedGenre.id}`} genre={selectedGenre} mediaType={selectedGenre.mediaType} excludedIds={excludedIds} onSelect={(item) => openTitle(item, selectedGenre.mediaType === 'movie' ? 'movie' : 'tv')} />}</> : <><h2 style={headingStyle}>For You</h2><p style={{ color: 'var(--text-muted)', marginBottom: 24 }}>Picked from the genres in your watch history.</p><div style={tabsStyle}>{[['movie', 'Movies'], ['tv', 'Shows'], ['anime', 'Anime']].map(([id, label]) => <button key={id} onClick={() => setRecommendationType(id)} style={tabStyle(recommendationType === id)}>{label}</button>)}</div>{loading ? <div className="loader">Finding your next favorite…</div> : watchedGenres.length === 0 ? <p style={{ color: 'var(--text-muted)' }}>Add titles to your watch history to get recommendations.</p> : watchedGenres.slice(0, 4).map((genre) => <InfiniteGenreShelf key={`${recommendationType}-${genre.id}`} genre={genre} mediaType={recommendationType} excludedIds={excludedIds} preview onViewMore={() => viewMore(genre)} onSelect={(item) => openTitle(item, recommendationType === 'movie' ? 'movie' : 'tv')} />)}</>}
        </section>
      ) : (
        <section>
          <h2 style={headingStyle}>My Watch History</h2>
          <div style={tabsStyle}>{STATUS_TABS.map(([id, label]) => <button key={id} onClick={() => setTab(id)} style={tabStyle(tab === id)}>{label}</button>)}</div>
          {loading ? <div className="loader">Loading your watch history…</div> : currentItems.length === 0 ? <p style={{ color: 'var(--text-muted)' }}>No titles in this list yet.</p> : <div className="watchlist-grid">{currentItems.map((item) => <div key={`${item.mediaType}-${item.id}`} className="media-card" role="button" tabIndex={0} onClick={() => play(item)} onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); play(item); } }}><div className="poster-container" style={{ aspectRatio: '2/3' }}><img src={item.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : 'https://via.placeholder.com/500x750?text=No+Poster'} alt={item.title || item.name} style={{ width: '100%', height: '100%', objectFit: 'cover', cursor: 'pointer' }} /><div className="poster-overlay"><select value={item.watchStatus} onChange={(e) => updateWatchStatus(item, e.target.value)} onClick={(e) => e.stopPropagation()} style={selectStyle}><option value="ONGOING">Watching</option><option value="PLAN_TO_WATCH">Planned to watch</option><option value="COMPLETED">Watched</option><option value="DROPPED">Dropped</option></select></div></div><div className="meta"><p className="title">{item.title || item.name}</p><span style={{ color: 'var(--text-muted)', fontSize: 12 }}>{item.mediaType === 'tv' ? 'Series' : 'Movie'}</span></div></div>)}</div>}
        </section>
      )}
    </div>
  );
};

const PREVIEW_LIMIT = 24;

const InfiniteGenreShelf = ({ genre, mediaType, excludedIds, onSelect, preview = false, onViewMore }) => {
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const sentinelRef = useRef(null);
  const loadingRef = useRef(false);
  const hasMoreRef = useRef(true);
  const itemsRef = useRef([]);
  const excludedIdSet = useMemo(() => new Set(excludedIds), [excludedIds]);

  const loadPage = useCallback(async (nextPage) => {
    if (loadingRef.current || !hasMoreRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    setError(false);
    try {
      let currentPage = nextPage;
      let totalPages = currentPage;
      let shouldFetch = true;
      while (shouldFetch) {
        const { data } = await api.get('/discover', { params: { mediaType, genreId: genre.id, page: currentPage } });
        const existingIds = new Set(itemsRef.current.map((item) => item.id));
        const incoming = (data.results || []).filter((item) => !excludedIdSet.has(item.id) && !existingIds.has(item.id));
        itemsRef.current = [...itemsRef.current, ...incoming];
        setItems(itemsRef.current);
        totalPages = data.total_pages || currentPage;
        setPage(currentPage);
        const more = currentPage < totalPages;
        hasMoreRef.current = more;
        setHasMore(more);
        currentPage += 1;
        shouldFetch = preview && itemsRef.current.length < PREVIEW_LIMIT && currentPage <= totalPages;
      }
    } catch (err) {
      console.error(`Could not load ${genre.name} recommendations:`, err);
      setError(true);
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, [excludedIdSet, genre.id, genre.name, mediaType, preview]);

  useEffect(() => { loadPage(1); }, [loadPage]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasMore || loading || error || (preview && items.length >= PREVIEW_LIMIT)) return undefined;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) loadPage(page + 1);
    }, { rootMargin: '400px 0px' });
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [error, hasMore, items.length, loading, loadPage, page, preview]);

  const visibleItems = preview ? items.slice(0, PREVIEW_LIMIT) : items;

  return (
    <section className="shelf" style={{ marginBottom: 42 }}>
      <h3 className="shelf-title">Because you like {genre.name}</h3>
      <div className="watchlist-grid" style={{ marginBottom: 18 }}>
        {visibleItems.map((item) => <MediaCard key={item.id} item={item} onClick={() => onSelect(item)} />)}
      </div>
      <div ref={sentinelRef} style={{ minHeight: 1 }} />
      {loading && <p style={{ color: 'var(--text-muted)', textAlign: 'center' }}>Loading more {genre.name}…</p>}
      {error && <button onClick={() => loadPage(page + 1 || 1)} style={tabStyle(false)}>Retry loading {genre.name}</button>}
      {preview && (items.length > PREVIEW_LIMIT || hasMore) && <button onClick={onViewMore} className="profile-nav-button" style={{ marginTop: 6 }}>View more {genre.name}</button>}
      {!hasMore && items.length === 0 && <p style={{ color: 'var(--text-muted)' }}>No recommendations found for this genre yet.</p>}
    </section>
  );
};

const MediaCard = ({ item, onClick }) => <div className="media-card" onClick={onClick} style={{ cursor: 'pointer' }}><div className="poster-container"><img src={item.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : 'https://via.placeholder.com/500x750?text=No+Poster'} alt={item.title || item.name} /><div className="poster-overlay"><span style={{ color: 'white' }}>▶ Play</span></div></div><div className="meta"><p className="title">{item.title || item.name}</p></div></div>;
const pageStyle = { minHeight: '100vh', background: 'var(--bg-color)', color: 'var(--text-color)', padding: '60px 5% 80px' };
const headingStyle = { fontSize: 26, borderBottom: '1px solid var(--border-color)', paddingBottom: 14, margin: '24px 0' };
const tabsStyle = { display: 'flex', gap: 10, overflowX: 'auto', margin: '20px 0 30px' };
const tabStyle = (active) => ({ background: active ? 'var(--accent-red)' : 'var(--surface-color)', color: active ? 'var(--text-on-accent)' : 'var(--text-color)', border: active ? 'none' : '1px solid var(--border-color)', borderRadius: 24, padding: '10px 18px', whiteSpace: 'nowrap', cursor: 'pointer', fontWeight: 700 });
const selectStyle = { background: 'var(--surface-color)', color: 'var(--text-color)', border: '1px solid var(--border-color)', padding: '9px 12px', borderRadius: 5, fontWeight: 700 };
export default Profile;
