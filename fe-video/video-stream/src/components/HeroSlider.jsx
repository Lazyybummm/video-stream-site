// FILE: src/components/HeroSlider.jsx
import React, { useState, useEffect, useMemo } from 'react';
import api from '../api/axiosInstance';
import '../index.css';

const HeroSlider = ({ movies, setid, setactive, selectedMedia }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isMobile, setIsMobile] = useState(false);
  const [trailerKeys, setTrailerKeys] = useState({});

  const topFive = useMemo(() => movies.slice(0, 5), [movies]);
  const movieIdsString = useMemo(() => topFive.map(m => m.id).join(','), [topFive]);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (topFive.length === 0) return;

    const fetchTrailers = async () => {
      const keys = {};
      
      await Promise.all(topFive.map(async (movie) => {
        try {
          const res = await api.get('/details', { 
            params: { id: movie.id, selectedMedia: selectedMedia || 'movie' } 
          });
          
          const videos = res.data.videos?.results || [];
          const officialTrailer = videos.find(v => v.type === 'Trailer' && v.site === 'YouTube') 
                               || videos.find(v => v.site === 'YouTube');
          
          if (officialTrailer) {
            keys[movie.id] = officialTrailer.key;
          }
        } catch (err) {
          console.error(`API Call Failed for ${movie.id}`, err);
        }
      }));

      setTrailerKeys(keys);
    };

    fetchTrailers();
  }, [movieIdsString, selectedMedia, topFive]);

  // THE FIX 1: Changed from 8000 (8s) to 18000 (18s)
  useEffect(() => {
    if (topFive.length === 0) return;
    const timer = setInterval(() => {
      setCurrentIndex((prevIndex) => (prevIndex + 1) % topFive.length);
    }, 18000); 
    return () => clearInterval(timer);
  }, [topFive.length]);

  if (topFive.length === 0) return null;

  return (
    <section className="hero-slider-container" aria-label="Featured titles">
      {topFive.map((movie, index) => {
        const isActive = index === currentIndex;
        const youtubeKey = trailerKeys[movie.id];

        return (
          <article key={movie.id} className={`hero-slide ${isActive ? 'active' : ''}`} aria-hidden={!isActive}>
            
            <img 
              src={`https://image.tmdb.org/t/p/original${movie.backdrop_path}`} 
              alt=""
              className="hero-backdrop"
            />
            
            {!isMobile && youtubeKey && isActive && (
              <div className="hero-video-wrapper">
                {/* THE FIX 2: Added playsinline=1 & disablekb=1 to aggressively block UI */}
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${youtubeKey}?autoplay=1&mute=1&controls=0&loop=1&playlist=${youtubeKey}&rel=0&showinfo=0&iv_load_policy=3&modestbranding=1&start=10&playsinline=1&disablekb=1`}
                  title="Trailer Background"
                  allow="autoplay; encrypted-media; fullscreen"
                  frameBorder="0"
                  className="hero-video-iframe"
                />
              </div>
            )}
            
            <div className="hero-overlay"></div>

            <div className="hero-content">
              <div className="hero-kicker"><span className="hero-kicker-dot" /> FEATURED {selectedMedia === 'tv' ? 'SERIES' : 'MOVIE'}</div>
              <h1 className="hero-title">{movie.title || movie.name}</h1>
              <div className="hero-meta">
                <span>{(movie.release_date || movie.first_air_date || '').slice(0, 4)}</span>
                {movie.vote_average > 0 && <span className="hero-rating">★ {movie.vote_average.toFixed(1)}</span>}
                <span>{selectedMedia === 'tv' ? 'Series' : 'Movie'}</span>
              </div>
              <p className="hero-overview">
                {movie.overview?.length > 220 ? `${movie.overview.substring(0, 220)}…` : movie.overview}
              </p>
              <button
                className="hero-play-btn"
                onClick={() => { setid(movie.id); setactive('player'); }}
                aria-label={`Open ${movie.title || movie.name} in the player`}
                tabIndex={isActive ? 0 : -1}
              >
                <span aria-hidden="true">▶</span> Watch now
              </button>
            </div>
          </article>
        );
      })}

      <div className="hero-indicators">
        {topFive.map((_, index) => (
          <button
            key={index} 
            type="button"
            className={`indicator-dot ${index === currentIndex ? 'active' : ''}`}
            onClick={() => setCurrentIndex(index)}
            aria-label={`Show featured title ${index + 1}`}
            aria-current={index === currentIndex ? 'true' : undefined}
          />
        ))}
      </div>
    </section>
  );
};

export default HeroSlider;
