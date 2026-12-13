import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import api from '../api/axiosInstance';
import './ForYouPreviewCard.css';

const previewCache = new Map();
const pendingPreviewRequests = new Map();
let youtubeApiPromise;

const getTitlePreview = (item, mediaType) => {
  const cacheKey = `${mediaType}:${item.id}`;
  if (previewCache.has(cacheKey)) return Promise.resolve(previewCache.get(cacheKey));
  if (pendingPreviewRequests.has(cacheKey)) return pendingPreviewRequests.get(cacheKey);

  const title = item.title || item.name || '';
  const year = (item.release_date || item.first_air_date || '').slice(0, 4);
  const requests = Promise.allSettled([
    api.get('/details', { params: { id: item.id, selectedMedia: mediaType === 'anime' ? 'tv' : mediaType } }),
    api.get('/video-review', { params: { title, year, mediaType } }),
  ]).then(([detailsResult, reviewResult]) => {
    const videos = detailsResult.status === 'fulfilled' ? detailsResult.value.data.videos?.results || [] : [];
    const trailer = videos.find((video) => video.site === 'YouTube' && video.type === 'Trailer')
      || videos.find((video) => video.site === 'YouTube' && video.type === 'Teaser')
      || videos.find((video) => video.site === 'YouTube');
    const review = reviewResult.status === 'fulfilled' ? reviewResult.value.data : null;
    const reviewError = reviewResult.status === 'rejected'
      ? reviewResult.reason.response?.data?.message || 'Review search is unavailable right now.'
      : null;
    const preview = { trailerId: trailer?.key || null, review, reviewError };
    previewCache.set(cacheKey, preview);
    return preview;
  }).finally(() => pendingPreviewRequests.delete(cacheKey));

  pendingPreviewRequests.set(cacheKey, requests);
  return requests;
};

const loadYoutubeApi = () => {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (youtubeApiPromise) return youtubeApiPromise;

  youtubeApiPromise = new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => reject(new Error('YouTube preview timed out')), 12000);
    const existingScript = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    const script = existingScript || document.createElement('script');

    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timeout);
      resolve(window.YT);
    };
    script.onerror = () => {
      window.clearTimeout(timeout);
      reject(new Error('YouTube preview could not load'));
    };

    if (!existingScript) {
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      document.head.appendChild(script);
    }
  }).catch((error) => {
    youtubeApiPromise = null;
    throw error;
  });

  return youtubeApiPromise;
};

const YouTubePreviewPlayer = ({ videoId, onEnded, onError }) => {
  const mountRef = useRef(null);
  const callbacksRef = useRef({ onEnded, onError });
  const playerRef = useRef(null);
  const [autoplayMuted, setAutoplayMuted] = useState(false);

  useEffect(() => {
    callbacksRef.current = { onEnded, onError };
  }, [onEnded, onError]);

  useEffect(() => {
    let disposed = false;
    let player;
    const mountNode = mountRef.current;
    if (!mountNode) return undefined;

    loadYoutubeApi().then((YT) => {
      if (disposed) return;
      const width = Math.round(mountNode.clientWidth);
      const height = Math.round(mountNode.clientHeight);
      player = new YT.Player(mountNode, {
        width: String(width),
        height: String(height),
        videoId,
        playerVars: {
          autoplay: 1,
          controls: 1,
          enablejsapi: 1,
          origin: window.location.origin,
          playsinline: 1,
          rel: 0,
        },
        events: {
          onReady: (event) => {
            playerRef.current = event.target;
            event.target.unMute();
            event.target.setVolume(100);
            event.target.playVideo();
          },
          onStateChange: (event) => {
            if (event.data === YT.PlayerState.ENDED) callbacksRef.current.onEnded();
          },
          onError: () => callbacksRef.current.onError(),
          onAutoplayBlocked: (event) => {
            event.target.mute();
            event.target.playVideo();
            setAutoplayMuted(true);
          },
        },
      });
    }).catch(() => callbacksRef.current.onError());

    return () => {
      disposed = true;
      player?.destroy();
      playerRef.current = null;
      mountNode.replaceChildren();
    };
  }, [videoId]);

  const enableAudio = (event) => {
    event.stopPropagation();
    playerRef.current?.unMute();
    playerRef.current?.setVolume(100);
    playerRef.current?.playVideo();
    setAutoplayMuted(false);
  };

  return (
    <div className="fy-preview-player-frame">
      <div className="fy-preview-player" ref={mountRef} />
      {autoplayMuted && <button type="button" className="fy-preview-sound" onClick={enableAudio}>▶ Enable sound</button>}
    </div>
  );
};

const ForYouPreviewCard = ({ item, mediaType, onClick, variant = 'poster', category }) => {
  const cardRef = useRef(null);
  const hoverTimerRef = useRef(null);
  const requestVersionRef = useRef(0);
  const hasEnteredPreviewRef = useRef(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [preview, setPreview] = useState(null);
  const [videoMode, setVideoMode] = useState('trailer');
  const [playerError, setPlayerError] = useState(false);

  const title = item.title || item.name || 'Untitled';
  const posterPath = variant === 'carousel' ? item.backdrop_path || item.poster_path : item.poster_path;
  const posterUrl = posterPath
    ? `https://image.tmdb.org/t/p/${variant === 'carousel' ? 'w780' : 'w500'}${posterPath}`
    : 'https://via.placeholder.com/500x750?text=No+Poster';
  const selectedVideoId = videoMode === 'review' ? preview?.review?.videoId : preview?.trailerId;

  useEffect(() => {
    const node = cardRef.current;
    if (!node || !('IntersectionObserver' in window)) return undefined;

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) {
        window.clearTimeout(hoverTimerRef.current);
        requestVersionRef.current += 1;
        setIsPreviewOpen(false);
      }
    }, { rootMargin: '80px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => () => window.clearTimeout(hoverTimerRef.current), []);

  useEffect(() => {
    if (!isPreviewOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [isPreviewOpen]);

  const closePreview = () => {
    window.clearTimeout(hoverTimerRef.current);
    requestVersionRef.current += 1;
    setIsPreviewOpen(false);
    setIsLoading(false);
    setPlayerError(false);
  };

  const startHoverPreview = () => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    window.clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = window.setTimeout(async () => {
      const requestVersion = ++requestVersionRef.current;
      hasEnteredPreviewRef.current = false;
      setIsPreviewOpen(true);
      setIsLoading(true);
      setPlayerError(false);
      try {
        const nextPreview = await getTitlePreview(item, mediaType);
        if (requestVersion !== requestVersionRef.current) return;
        setPreview(nextPreview);
        setVideoMode(nextPreview.trailerId ? 'trailer' : 'review');
      } catch (error) {
        if (requestVersion !== requestVersionRef.current) return;
        console.error(`Could not load preview for ${title}:`, error);
        setPreview({ trailerId: null, review: null });
      } finally {
        if (requestVersion === requestVersionRef.current) setIsLoading(false);
      }
    }, 1500);
  };

  const handlePreviewEnded = () => {
    if (videoMode === 'trailer' && preview?.review?.videoId) {
      setPlayerError(false);
      setVideoMode('review');
    }
  };

  const handlePreviewError = () => setPlayerError(true);
  const handlePreviewLeave = () => {
    if (hasEnteredPreviewRef.current) closePreview();
  };
  const handleModeSelect = (event, mode) => {
    event.stopPropagation();
    setPlayerError(false);
    setVideoMode(mode);
  };
  const handleKeyDown = (event) => {
    if ((event.key === 'Enter' || event.key === ' ') && event.target === event.currentTarget) {
      event.preventDefault();
      onClick();
    }
  };

  return (
    <article
      ref={cardRef}
      className={`media-card fy-preview-card${variant === 'carousel' ? ' fy-preview-card-carousel' : ''}${isPreviewOpen ? ' fy-preview-card-open' : ''}`}
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      onMouseEnter={startHoverPreview}
      onMouseLeave={() => { if (!isPreviewOpen) closePreview(); }}
      aria-label={`Open ${title}`}
    >
      <div className="poster-container">
        <img src={posterUrl} alt={title} loading="lazy" />
        <div className="poster-overlay">
          {variant === 'carousel' ? <><p className="apple-media-card-category">{category} · {mediaType === 'movie' ? 'Movie' : mediaType === 'anime' ? 'Anime' : 'Series'}</p><h4 className="apple-media-card-title">{title}</h4></> : <span className="play-btn" aria-hidden="true">▶</span>}
        </div>
      </div>
      {variant !== 'carousel' && <div className="meta"><p className="title">{title}</p></div>}
      {isPreviewOpen && createPortal(
          <div className="fy-preview-scrim">
            <section className="fy-preview-layer" onMouseEnter={() => { hasEnteredPreviewRef.current = true; }} onMouseLeave={handlePreviewLeave} onClick={(event) => event.stopPropagation()} aria-label={`${title} preview`}>
              <img className="fy-preview-backdrop" src={item.backdrop_path ? `https://image.tmdb.org/t/p/w780${item.backdrop_path}` : posterUrl} alt="" />
            <div className="fy-preview-player-frame">
            {selectedVideoId && !playerError && (
              <YouTubePreviewPlayer
                key={selectedVideoId}
                videoId={selectedVideoId}
                onEnded={handlePreviewEnded}
                onError={handlePreviewError}
              />
            )}
            {(isLoading || playerError || (!selectedVideoId && preview)) && (
              <div className="fy-preview-message" role="status">
                {isLoading ? 'Preparing your preview…' : playerError ? 'This preview could not be played.' : preview?.reviewError || 'No preview is available for this title.'}
              </div>
            )}
            </div>
            <div className="fy-preview-actions">
              <button type="button" className={videoMode === 'trailer' ? 'active' : ''} disabled={!preview?.trailerId} onClick={(event) => handleModeSelect(event, 'trailer')}>Trailer</button>
              <button type="button" className={videoMode === 'review' ? 'active' : ''} disabled={isLoading || !preview} title={!preview?.review?.videoId ? preview?.reviewError || 'No embeddable review Short was found' : 'Play the most-viewed matching review Short'} onClick={(event) => handleModeSelect(event, 'review')}>Review</button>
            </div>
            </section>
          </div>,
          document.body
        )}
    </article>
  );
};

export default ForYouPreviewCard;
