import { useEffect, useState, useContext } from "react";
import api from "../api/axiosInstance";
import { AuthContext } from "../context/AuthContext";

// ✅ UPDATED PROVIDER ARRAY
// Removed: vidsrc, videasy, superembed
// Added: 2embed, vidsrc.icu as alternatives
const VIDEO_SERVERS = [
  { 
    id: 'vidlink',
    name: "VidLink", 
    getMovie: (id) => `https://vidlink.pro/movie/${id}`,
    getTv: (id, s, e) => `https://vidlink.pro/tv/${id}/${s}/${e}`
  },
  { 
    id: 'vidsrctop',
    name: "Vid-SrcTop", 
    getMovie: (id) => `https://vidsrc.net/embed/movie?tmdb=${id}`,
    getTv: (id, s, e) => `https://vidsrc.net/embed/tv?tmdb=${id}&season=${s}&episode=${e}`
  },
  { 
    id: 'vidfast',
    name: "VidFast", 
    getMovie: (id) => `https://vidfast.pro/movie/${id}`,
    getTv: (id, s, e) => `https://vidfast.pro/tv/${id}/${s}/${e}`
  },
  { 
    id: 'vidnest',
    name: "VidNest", 
    getMovie: (id) => `https://vidnest.fun/movie/${id}`,
    getTv: (id, s, e) => `https://vidnest.fun/tv/${id}/${s}/${e}`
  },
  { 
    id: '2embed',
    name: "2Embed", 
    getMovie: (id) => `https://www.2embed.cc/embed/${id}`,
    getTv: (id, s, e) => `https://www.2embed.cc/embedtv/${id}&s=${s}&e=${e}`
  },
  { 
    id: 'vidsrcicu',
    name: "VidSrc.icu", 
    getMovie: (id) => `https://vidsrc.icu/embed/movie/${id}`,
    getTv: (id, s, e) => `https://vidsrc.icu/embed/tv/${id}/${s}/${e}`
  }
];

const Videoplayer = ({ tmdbid, setid, selectedMedia, onBack }) => {
  const { user } = useContext(AuthContext);
  const [showData, setShowData] = useState(null);
  const [seasonCount, setSeasonCount] = useState(1);
  const [episodeCount, setEpisodeCount] = useState(1);
  const [reccs, setReccs] = useState([]);
  const [toast, setToast] = useState(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [initializedTarget, setInitializedTarget] = useState(null);
  const targetKey = `${selectedMedia}:${tmdbid}`;
  
  // State for active video server
  const [activeServer, setActiveServer] = useState(VIDEO_SERVERS[0]);

  useEffect(() => {
    let cancelled = false;
    const fetchData = async () => {
      setIsInitializing(true);
      setInitializedTarget(null);
      setSeasonCount(1);
      setEpisodeCount(1);
      setShowData(null);

      try {
        const [recRes, detRes, progRes] = await Promise.all([
          api.get("/recc", { params: { id: tmdbid, selectedMedia } }).catch((err) => {
            console.error("Failed to fetch recommendations:", err);
            return null;
          }),
          selectedMedia === 'tv'
            ? api.get("/details", { params: { id: tmdbid, selectedMedia: 'tv' } }).catch((err) => {
                console.error("Failed to fetch show details:", err);
                return null;
              })
            : Promise.resolve(null),
          selectedMedia === 'tv' && user
            ? api.get(`/progress/${tmdbid}`).catch(() => null)
            : Promise.resolve(null),
        ]);

        if (cancelled) return;
        setReccs(recRes?.data || []);
        setShowData(detRes?.data || null);
        if (progRes?.data) {
          setSeasonCount(Number(progRes.data.current_season) || 1);
          setEpisodeCount(Number(progRes.data.current_episode) || 1);
        }
        setInitializedTarget(targetKey);
      } finally {
        if (!cancelled) setIsInitializing(false);
      }
    };
    
    fetchData();
    window.scrollTo(0, 0);
    return () => { cancelled = true; };
  }, [tmdbid, selectedMedia, user, targetKey]);

  useEffect(() => {
    if (selectedMedia === 'tv' && user && !isInitializing && initializedTarget === targetKey) {
        api.put('/progress', {
            mediaId: tmdbid,
            mediaType: 'TV',
            season: seasonCount,
            episode: episodeCount
        }).catch(err => console.error("Silent save failed:", err));
    }
  }, [seasonCount, episodeCount, tmdbid, selectedMedia, user, isInitializing, initializedTarget, targetKey]);

  const addToWatchlist = async (m) => {
    try {
      await api.post("/watchlist", { 
          mediaId: m.id || m.mediaId, 
          mediaType: selectedMedia, 
          status: 'PLAN_TO_WATCH' 
      });
      setToast(`Added to My List`);
      setTimeout(() => setToast(null), 3000);
    } catch (err) { 
      if (err.response && err.response.status === 409) {
          setToast("Already in your watchlist!");
          setTimeout(() => setToast(null), 3000);
      } else if (err.response && err.response.status === 401) {
          alert("Please log in to add movies to your watchlist!");
      }
    }
  };

  const currentSeason = showData?.seasons?.find(s => s.season_number === seasonCount);
  const totalEpisodes = currentSeason?.episode_count || 0;

  // Generate iframe URL based on current selection
  const iframeSrc = selectedMedia === 'tv' 
    ? activeServer.getTv(tmdbid, seasonCount, episodeCount) 
    : activeServer.getMovie(tmdbid);

  return (
    <div style={{ background: 'var(--bg-color)', color: 'var(--text-color)', minHeight: '100vh', padding: '100px 5% 50px' }}>
      
      {toast && (
        <div style={{ position: 'fixed', top: '20px', left: '50%', transform: 'translateX(-50%)', background: 'var(--surface-color)', color: 'var(--text-color)', border: '1px solid var(--border-color)', padding: '10px 20px', borderRadius: '8px', fontWeight: 'bold', zIndex: 9999 }}>
          {toast}
        </div>
      )}
      
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '30px' }}>
        <button onClick={onBack} style={{ background: 'none', color: 'var(--text-muted)', border: 'none', cursor: 'pointer', fontSize: '14px', fontWeight: '700' }}>
            ← BACK TO BROWSE
        </button>
        <button onClick={() => addToWatchlist({ id: tmdbid })} style={{ background: 'var(--surface-color)', color: 'var(--text-color)', border: '1px solid var(--border-color)', padding: '10px 20px', borderRadius: '8px', fontWeight: 'bold', cursor: 'pointer' }}>
            + ADD CURRENT TO WATCHLIST
        </button>
      </div>

      {/* SERVER SELECTOR & IFRAME PLAYER */}
      <div style={{ marginBottom: '30px' }}>
        <div style={{ display: 'flex', gap: '10px', overflowX: 'auto', paddingBottom: '15px', marginBottom: '10px' }}>
          {VIDEO_SERVERS.map((server) => (
            <button
              key={server.id}
              onClick={() => setActiveServer(server)}
              style={{
                padding: '10px 20px',
                background: 'var(--surface-color)',
                color: 'var(--text-color)',
                border: '1px solid',
                borderColor: activeServer.id === server.id ? 'var(--text-muted)' : 'var(--border-color)',
                borderRadius: '8px',
                fontWeight: '700',
                cursor: 'pointer',
                transition: '0.2s',
                whiteSpace: 'nowrap'
              }}
            >
              {server.name}
            </button>
          ))}
        </div>
        
        <div style={{ borderRadius: '12px', overflow: 'hidden', aspectRatio: '16/9', background: 'var(--surface-deep)', border: '1px solid var(--border-color)', boxShadow: '0 20px 40px rgba(17,24,33,0.45)' }}>
          <iframe
            src={iframeSrc}
            width="100%"
            height="100%"
            frameBorder="0"
            allowFullScreen
            allow="autoplay; encrypted-media; picture-in-picture"
            title="Video Player"
            style={{ display: 'block' }}
          />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: selectedMedia === 'tv' ? '1fr 350px' : '1fr', gap: '50px' }}>
        <div>
            {selectedMedia === 'tv' && showData && (
                <div style={{ marginBottom: '50px' }}>
                    <h3 style={{ fontSize: '24px', marginBottom: '25px', fontWeight: '800' }}>Seasons</h3>
                    <div style={{ display: 'flex', gap: '12px', overflowX: 'auto', paddingBottom: '20px' }}>
                        {showData.seasons.filter(s => s.season_number > 0).map(s => (
                        <button key={s.id} onClick={() => { setSeasonCount(s.season_number); setEpisodeCount(1); }}
                            style={{ padding: '12px 24px', background: 'var(--surface-color)', color: 'var(--text-color)', border: '1px solid', borderColor: seasonCount === s.season_number ? 'var(--text-muted)' : 'var(--border-color)', borderRadius: '8px', fontWeight: '800', cursor: 'pointer', transition: '0.3s' }}>
                            SEASON {s.season_number}
                        </button>
                        ))}
                    </div>

                    <h3 style={{ fontSize: '24px', margin: '20px 0 25px', fontWeight: '800' }}>Episodes</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(60px, 1fr))', gap: '10px' }}>
                        {[...Array(totalEpisodes)].map((_, i) => (
                        <button key={i} onClick={() => setEpisodeCount(i + 1)}
                            style={{ height: '50px', background: 'var(--surface-color)', color: 'var(--text-color)', border: '1px solid', borderColor: episodeCount === (i + 1) ? 'var(--text-muted)' : 'var(--border-color)', borderRadius: '8px', fontWeight: '700', cursor: 'pointer' }}>
                            {i + 1}
                        </button>
                        ))}
                    </div>
                </div>
            )}

            <h3 style={{ fontSize: '24px', marginBottom: '30px', fontWeight: '800' }}>MORE LIKE THIS</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '20px' }}>
                {reccs.slice(0, 12).map(m => (
                <div key={m.id} className="media-card" onClick={() => setid(m.id)} style={{ flex: 'none', minWidth: 'auto', width: '100%' }}>
                    <div className="poster-container" style={{ aspectRatio: '16/9' }}>
                        <img src={`https://image.tmdb.org/t/p/w500${m.backdrop_path || m.poster_path}`} style={{ width: '100%' }} />
                        <div className="poster-overlay">
                            <button onClick={(e) => { e.stopPropagation(); addToWatchlist(m); }} style={{ background: 'var(--surface-color)', border: '1px solid var(--border-color)', color: 'var(--text-color)', fontSize: '12px', padding: '8px 16px', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}>
                                + ADD TO LIST
                            </button>
                        </div>
                    </div>
                    <div className="meta">
                        <p className="title">{m.title || m.name}</p>
                    </div>
                </div>
                ))}
            </div>
        </div>
      </div>
    </div>
  );
};
export default Videoplayer;
