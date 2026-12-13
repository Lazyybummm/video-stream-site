import { useEffect, useMemo, useRef, useState } from 'react';
import './ParallaxScroll.css';

export const ParallaxScroll = ({ images = [], onSelect, className = '' }) => {
  const containerRef = useRef(null);
  const columnRefs = useRef([]);
  const [columnCount, setColumnCount] = useState(3);

  useEffect(() => {
    const updateColumns = () => setColumnCount(window.innerWidth < 640 ? 1 : window.innerWidth < 1024 ? 2 : 3);
    updateColumns();
    window.addEventListener('resize', updateColumns);
    return () => window.removeEventListener('resize', updateColumns);
  }, []);

  const columns = useMemo(() => {
    const size = Math.ceil(images.length / columnCount);
    return Array.from({ length: columnCount }, (_, index) => images.slice(index * size, (index + 1) * size));
  }, [columnCount, images]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    let frame = 0;
    const updateParallax = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const maxScroll = container.scrollHeight - container.clientHeight;
        const progress = maxScroll > 0 ? container.scrollTop / maxScroll : 0;
        columnRefs.current.forEach((column, index) => {
          if (!column) return;
          const direction = index === 1 ? 1 : -1;
          column.style.transform = `translate3d(0, ${progress * direction * 110}px, 0)`;
        });
      });
    };
    updateParallax();
    container.addEventListener('scroll', updateParallax, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      container.removeEventListener('scroll', updateParallax);
    };
  }, [columns]);

  return (
    <div className={`parallax-scroll-container ${className}`.trim()} ref={containerRef}>
      <div className={`parallax-scroll-grid columns-${columnCount}`}>
        {columns.map((column, columnIndex) => (
          <div className="parallax-scroll-column" key={`parallax-column-${columnIndex}`} ref={(node) => { columnRefs.current[columnIndex] = node; }}>
            {column.map((item, itemIndex) => {
              const src = typeof item === 'string' ? item : item.src;
              const title = typeof item === 'string' ? 'Featured title' : item.title;
              const key = typeof item === 'string' ? `${columnIndex}-${itemIndex}-${src}` : `${item.mediaType}-${item.id}`;
              return (
                <div className="parallax-scroll-item" key={key}>
                  {onSelect && typeof item !== 'string' ? (
                    <button type="button" onClick={() => onSelect(item)} aria-label={`Open ${title}`}>
                      <img src={src} alt={title} loading="lazy" decoding="async" />
                      <span className="parallax-scroll-caption">{title}</span>
                    </button>
                  ) : (
                    <figure>
                      <img src={src} alt={title} loading="lazy" decoding="async" />
                      {typeof item !== 'string' && <figcaption className="parallax-scroll-caption">{title}</figcaption>}
                    </figure>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};

export default ParallaxScroll;
