import { useEffect, useRef, useState } from 'react';
import ForYouPreviewCard from './ForYouPreviewCard';
import './AppleMediaCarousel.css';

const imageUrl = (path, size = 'w1280') => path ? `https://image.tmdb.org/t/p/${size}${path}` : '';

const AppleMediaCarousel = ({ items, mediaType, category, onSelect }) => {
  const railRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return undefined;

    const updateScrollState = () => {
      setCanScrollLeft(rail.scrollLeft > 2);
      setCanScrollRight(rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 2);
    };
    updateScrollState();
    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateScrollState) : null;
    resizeObserver?.observe(rail);
    if (!resizeObserver) window.addEventListener('resize', updateScrollState);
    rail.addEventListener('scroll', updateScrollState, { passive: true });
    return () => {
      resizeObserver?.disconnect();
      if (!resizeObserver) window.removeEventListener('resize', updateScrollState);
      rail.removeEventListener('scroll', updateScrollState);
    };
  }, [items.length]);

  useEffect(() => {
    if (!selected) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selected]);

  const scroll = (direction) => {
    railRef.current?.scrollBy({ left: direction * Math.max(280, railRef.current.clientWidth * 0.72), behavior: 'smooth' });
  };

  const titleOf = (item) => item.title || item.name || 'Untitled';
  const typeLabel = mediaType === 'movie' ? 'Movie' : mediaType === 'anime' ? 'Anime' : 'Series';
  const yearOf = (item) => (item.release_date || item.first_air_date || '').slice(0, 4);
  const openSelectedTitle = () => {
    const item = selected;
    setSelected(null);
    onSelect(item);
  };

  return (
    <>
      <div className="apple-media-carousel">
        <div className="apple-media-rail" ref={railRef}>
          {items.map((item, index) => (
            <div className="apple-media-cell" key={`${mediaType}-${item.id}`} style={{ '--card-index': index }}>
              <ForYouPreviewCard
                item={item}
                mediaType={mediaType}
                variant="carousel"
                category={category}
                onClick={() => setSelected(item)}
              />
            </div>
          ))}
        </div>
        <div className="apple-media-controls" aria-label={`${category} carousel controls`}>
          <button type="button" aria-label="Scroll titles left" onClick={() => scroll(-1)} disabled={!canScrollLeft}>‹</button>
          <button type="button" aria-label="Scroll titles right" onClick={() => scroll(1)} disabled={!canScrollRight}>›</button>
        </div>
      </div>

      {selected && (
        <div className="apple-media-detail-scrim" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
          <section className="apple-media-detail" role="dialog" aria-modal="true" aria-labelledby="apple-media-detail-title">
            <button type="button" className="apple-media-detail-close" aria-label="Close title details" onClick={() => setSelected(null)}>×</button>
            <div className="apple-media-detail-art" style={{ backgroundImage: `linear-gradient(0deg, rgba(17,24,33,.98), rgba(17,24,33,.05) 85%), url("${imageUrl(selected.backdrop_path || selected.poster_path)}")` }} />
            <div className="apple-media-detail-copy">
              <p className="apple-media-detail-kicker">{category} · {typeLabel}{yearOf(selected) ? ` · ${yearOf(selected)}` : ''}</p>
              <h2 id="apple-media-detail-title">{titleOf(selected)}</h2>
              <div className="apple-media-detail-meta">
                {selected.vote_average > 0 && <span>★ {Number(selected.vote_average).toFixed(1)}</span>}
                {selected.original_language && <span>{selected.original_language.toUpperCase()}</span>}
              </div>
              <p className="apple-media-detail-overview">{selected.overview || 'Discover this title and add it to your watch history.'}</p>
              <button type="button" className="apple-media-watch-button" onClick={openSelectedTitle}>Watch now <span aria-hidden="true">→</span></button>
            </div>
          </section>
        </div>
      )}
    </>
  );
};

export default AppleMediaCarousel;
