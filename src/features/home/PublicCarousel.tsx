import React, { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Modal } from 'antd';
import { LeftOutlined, RightOutlined, ExpandOutlined } from '@ant-design/icons';
import { trackEvent } from '../../utils/analytics';
import './PublicCarousel.scss';

export interface PublicCarouselSlide {
  id: number;
  imageUrl: string;
  title: string | null;
  subtitle: string | null;
  tag: string | null;
  linkUrl: string | null;
  linkLabel: string | null;
  displayOrder: number;
}

interface PublicCarouselProps {
  slidesOverride?: PublicCarouselSlide[];
  autoPlayMs?: number;
  compact?: boolean;
  onNavigateSection?: (sectionId: string) => void;
}

const publicApi = axios.create({
  baseURL: (import.meta as any).env?.VITE_API_BASE_URL || 'http://localhost:8080/api/v1',
  timeout: 8000,
});

export const PublicCarousel: React.FC<PublicCarouselProps> = ({
  slidesOverride,
  autoPlayMs = 5500,
  compact = false,
  onNavigateSection,
}) => {
  const [fetchedSlides, setFetchedSlides] = useState<PublicCarouselSlide[]>([]);
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [paused, setPaused] = useState<boolean>(false);
  const [lightboxSlide, setLightboxSlide] = useState<PublicCarouselSlide | null>(null);
  const touchStartX = useRef<number | null>(null);

  const slides = slidesOverride ?? fetchedSlides;

  useEffect(() => {
    if (slidesOverride !== undefined) return;
    let mounted = true;
    const loadSlides = async () => {
      try {
        const res = await publicApi.get('/public/carousel');
        const list = res.data?.body ?? res.data ?? [];
        if (mounted && Array.isArray(list)) {
          setFetchedSlides(list);
          setActiveIndex(0);
        }
      } catch {
        if (mounted) setFetchedSlides([]);
      }
    };
    loadSlides();
    return () => {
      mounted = false;
    };
  }, [slidesOverride]);

  useEffect(() => {
    if (activeIndex >= slides.length && slides.length > 0) {
      setActiveIndex(0);
    }
  }, [slides.length, activeIndex]);

  const goNext = useCallback(() => {
    if (slides.length <= 1) return;
    setActiveIndex((prev) => (prev + 1) % slides.length);
  }, [slides.length]);

  const goPrev = useCallback(() => {
    if (slides.length <= 1) return;
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  }, [slides.length]);

  useEffect(() => {
    if (slides.length <= 1 || paused || lightboxSlide) return;
    const timer = window.setInterval(goNext, autoPlayMs);
    return () => window.clearInterval(timer);
  }, [slides.length, paused, lightboxSlide, autoPlayMs, goNext]);

  if (slides.length === 0) {
    return null;
  }

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) > 45) {
      if (delta < 0) goNext();
      else goPrev();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') goPrev();
    if (e.key === 'ArrowRight') goNext();
  };

  const handleCtaClick = (e: React.MouseEvent, linkUrl: string) => {
    e.stopPropagation();
    if (!compact) trackEvent('CAROUSEL_CTA_CLICK');
    if (linkUrl.startsWith('#')) {
      const id = linkUrl.slice(1);
      if (onNavigateSection) {
        onNavigateSection(id);
      } else {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      return;
    }
    window.open(linkUrl, '_blank', 'noopener,noreferrer');
  };

  const content = (
    <div
      className={`pfa-carousel-shell ${compact ? 'is-compact' : ''}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      role="region"
      aria-roledescription="carousel"
      aria-label="Academy Highlights and Banners"
    >
      <div className="pfa-carousel-viewport">
        {slides.map((slide, idx) => {
          const isActive = idx === activeIndex;
          const hasTextOverlay = Boolean(slide.tag || slide.title || slide.subtitle || slide.linkUrl);
          return (
            <div
              key={slide.id}
              className={`pfa-carousel-slide ${isActive ? 'active' : ''}`}
              aria-hidden={!isActive}
              onClick={() => {
                if (!compact) {
                  trackEvent('CAROUSEL_CLICK');
                  setLightboxSlide(slide);
                }
              }}
            >
              {/* Soft ambient backdrop so portrait/square holiday flyers still look great */}
              <img
                src={slide.imageUrl}
                alt=""
                aria-hidden="true"
                className="carousel-ambient-bg"
              />
              <img
                src={slide.imageUrl}
                alt={slide.title || slide.tag || 'Pioneers Football Academy Highlight'}
                className="carousel-main-img"
              />

              {hasTextOverlay && (
                <div className="carousel-overlay">
                  <div className="carousel-overlay-content">
                    {slide.tag && <span className="carousel-badge">{slide.tag}</span>}
                    {slide.title && <h3>{slide.title}</h3>}
                    {slide.subtitle && <p>{slide.subtitle}</p>}
                    {slide.linkUrl && (
                      <button
                        type="button"
                        className="carousel-cta-btn"
                        onClick={(e) => handleCtaClick(e, slide.linkUrl!)}
                      >
                        {slide.linkLabel || 'Learn More'} <RightOutlined />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {!compact && (
                <button
                  type="button"
                  className="carousel-expand-btn"
                  aria-label="View full image"
                  onClick={(e) => {
                    e.stopPropagation();
                    setLightboxSlide(slide);
                  }}
                >
                  <ExpandOutlined />
                </button>
              )}
            </div>
          );
        })}

        {slides.length > 1 && (
          <>
            <button
              type="button"
              className="carousel-nav-btn prev"
              onClick={(e) => {
                e.stopPropagation();
                goPrev();
              }}
              aria-label="Previous slide"
            >
              <LeftOutlined />
            </button>
            <button
              type="button"
              className="carousel-nav-btn next"
              onClick={(e) => {
                e.stopPropagation();
                goNext();
              }}
              aria-label="Next slide"
            >
              <RightOutlined />
            </button>
          </>
        )}

        {slides.length > 1 && (
          <div className="carousel-dots" role="tablist" aria-label="Carousel slides">
            {slides.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                role="tab"
                aria-selected={idx === activeIndex}
                aria-label={`Show slide ${idx + 1}`}
                className={`carousel-dot ${idx === activeIndex ? 'active' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveIndex(idx);
                }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );

  if (compact) {
    return content;
  }

  return (
    <section id="highlights" className="pfa-carousel-section">
      <div className="pfa-container">
        {content}
      </div>

      <Modal
        open={Boolean(lightboxSlide)}
        onCancel={() => setLightboxSlide(null)}
        footer={null}
        width="min(920px, 95vw)"
        centered
        destroyOnClose
        title={lightboxSlide?.title || lightboxSlide?.tag || 'Academy Photo'}
      >
        {lightboxSlide && (
          <div className="pfa-carousel-lightbox">
            <img
              src={lightboxSlide.imageUrl}
              alt={lightboxSlide.title || 'Academy Highlight'}
            />
            {(lightboxSlide.subtitle || lightboxSlide.linkUrl) && (
              <div className="lightbox-caption">
                {lightboxSlide.subtitle && <p>{lightboxSlide.subtitle}</p>}
                {lightboxSlide.linkUrl && (
                  <button
                    type="button"
                    className="carousel-cta-btn dark"
                    onClick={(e) => handleCtaClick(e, lightboxSlide.linkUrl!)}
                  >
                    {lightboxSlide.linkLabel || 'Learn More'} <RightOutlined />
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>
    </section>
  );
};
