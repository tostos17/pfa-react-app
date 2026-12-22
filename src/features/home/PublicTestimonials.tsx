import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { Modal, Spin } from 'antd';
import {
  StarFilled,
  SafetyCertificateFilled,
  EnvironmentOutlined,
  RightOutlined,
  MessageOutlined,
  ReloadOutlined,
  TrophyFilled,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { getAuthToken, getAuthUser } from '../../utils/authSession';
import { normalizeRoles } from '../../utils/authRoles';
import { trackEvent } from '../../utils/analytics';
import type {
  PublicTestimonial,
  PublicTestimonialCentreSummary,
} from '../testimonials/types';
import './PublicTestimonials.scss';

interface PublicTestimonialsProps {
  testimonialsOverride?: PublicTestimonial[];
  compact?: boolean;
}

const publicApi = axios.create({
  baseURL: (import.meta as any).env?.VITE_API_BASE_URL || 'http://localhost:8080/api/v1',
  timeout: 8000,
});

const getInitials = (name: string): string => {
  const parts = name
    .replace(/^(Mr\.?|Mrs\.?|Ms\.?|Dr\.?|Engr\.?|Chief|Pastor|Alhaji)\s+/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'PF';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const formatDate = (dateStr?: string | null): string => {
  if (!dateStr) return '';
  try {
    return new Date(dateStr).toLocaleDateString('en-GB', {
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '';
  }
};

const renderStars = (rating: number) => {
  const safeRating = Math.min(5, Math.max(1, Math.round(rating || 5)));
  return (
    <div className="testimonial-stars" aria-label={`Rated ${safeRating} out of 5 stars`}>
      {Array.from({ length: 5 }).map((_, i) => (
        <StarFilled key={i} className={i < safeRating ? 'star-filled' : 'star-empty'} />
      ))}
    </div>
  );
};

export const PublicTestimonials: React.FC<PublicTestimonialsProps> = ({
  testimonialsOverride,
  compact = false,
}) => {
  const navigate = useNavigate();
  const [items, setItems] = useState<PublicTestimonial[]>([]);
  const [centres, setCentres] = useState<PublicTestimonialCentreSummary[]>([]);
  const [totalApproved, setTotalApproved] = useState<number>(0);
  const [averageRating, setAverageRating] = useState<number>(0);
  const [selectedCentreId, setSelectedCentreId] = useState<number | 'ALL'>('ALL');
  const [page, setPage] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(testimonialsOverride === undefined);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [error, setError] = useState<boolean>(false);
  const [selectedStory, setSelectedStory] = useState<PublicTestimonial | null>(null);

  const pageSize = 6;

  const isLoggedInParent = useMemo(() => {
    const token = getAuthToken();
    const user = getAuthUser();
    if (!token || !user) return false;
    return normalizeRoles(user.roles).includes('ROLE_PARENT');
  }, []);

  const fetchTestimonials = useCallback(
    async (centreFilter: number | 'ALL', targetPage: number, append = false) => {
      if (testimonialsOverride !== undefined) return;
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(false);

      try {
        const params: Record<string, any> = { page: targetPage, size: pageSize };
        if (centreFilter !== 'ALL') {
          params.centreId = centreFilter;
        }
        const res = await publicApi.get('/public/testimonials', { params });
        const payload = res.data?.body || res.data || {};
        const fetched: PublicTestimonial[] = Array.isArray(payload.items) ? payload.items : [];

        setItems((prev) => (append ? [...prev, ...fetched] : fetched));
        setPage(targetPage);
        setTotalPages(typeof payload.totalPages === 'number' ? payload.totalPages : 0);

        if (payload.summary) {
          setTotalApproved(Number(payload.summary.totalApproved || 0));
          setAverageRating(Number(payload.summary.averageRating || 0));
          setCentres(Array.isArray(payload.summary.centres) ? payload.summary.centres : []);
        }
      } catch {
        setError(true);
        if (!append) setItems([]);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [testimonialsOverride]
  );

  useEffect(() => {
    if (testimonialsOverride !== undefined) return;
    fetchTestimonials(selectedCentreId, 0, false);
  }, [selectedCentreId, fetchTestimonials, testimonialsOverride]);

  const displayedItems = testimonialsOverride ?? items;
  const effectiveTotal = testimonialsOverride ? testimonialsOverride.length : totalApproved;
  const effectiveAvg = useMemo(() => {
    if (!testimonialsOverride) return averageRating;
    if (testimonialsOverride.length === 0) return 0;
    const sum = testimonialsOverride.reduce((acc, item) => acc + Number(item.rating || 5), 0);
    return Math.round((sum / testimonialsOverride.length) * 10) / 10;
  }, [testimonialsOverride, averageRating]);

  const hasMore = testimonialsOverride === undefined && page + 1 < totalPages;

  const handleShareClick = () => {
    if (!compact) trackEvent('TESTIMONIAL_SHARE_CTA_CLICK');
    navigate(isLoggedInParent ? '/portal/parent' : '/login');
  };

  const renderCard = (story: PublicTestimonial) => {
    const isLong = story.content.length > 260;
    const displayQuote = isLong ? `${story.content.slice(0, 260).trimEnd()}…` : story.content;

    return (
      <article
        key={story.id}
        className={`testimonial-card ${story.isFeatured ? 'is-featured' : ''}`}
      >
        <div className="testimonial-card-top">
          {renderStars(story.rating)}
          <div className="testimonial-badges">
            {story.isFeatured && (
              <span className="badge-featured">
                <TrophyFilled /> Featured
              </span>
            )}
            {story.playerCategory && (
              <span className="badge-category">{story.playerCategory}</span>
            )}
          </div>
        </div>

        {story.headline && <h3 className="testimonial-headline">{story.headline}</h3>}

        <blockquote className="testimonial-quote">
          <span className="quote-mark" aria-hidden="true">&ldquo;</span>
          {displayQuote}
        </blockquote>

        {isLong && !compact && (
          <button
            type="button"
            className="testimonial-read-more"
            onClick={() => {
              trackEvent('TESTIMONIAL_READ_MORE');
              setSelectedStory(story);
            }}
          >
            Read full story <RightOutlined />
          </button>
        )}

        <div className="testimonial-author-row">
          <div className="author-avatar">
            {story.authorAvatarUrl ? (
              <img src={story.authorAvatarUrl} alt={story.authorName} />
            ) : (
              <span className="avatar-initials" aria-hidden="true">
                {getInitials(story.authorName)}
              </span>
            )}
          </div>
          <div className="author-meta">
            <div className="author-name-line">
              <strong>{story.authorName}</strong>
              {story.isVerifiedParent && (
                <span className="verified-badge" title="Verified Academy Parent">
                  <SafetyCertificateFilled /> Verified Parent
                </span>
              )}
            </div>
            <div className="author-sub-line">
              {story.authorRole && <span>{story.authorRole}</span>}
              {story.centreName && (
                <span className="author-centre-pill">
                  <EnvironmentOutlined /> {story.centreName}
                </span>
              )}
            </div>
          </div>
        </div>
      </article>
    );
  };

  if (compact) {
    return (
      <div className="pfa-testimonials-compact">
        {displayedItems.length > 0 && (
          <div className="compact-rating-bar">
            <StarFilled className="star-gold" />
            <strong>{effectiveAvg.toFixed(1)} / 5.0</strong>
            <span>
              from {effectiveTotal} published {effectiveTotal === 1 ? 'testimonial' : 'testimonials'}
            </span>
          </div>
        )}
        <div className="testimonials-grid is-compact">
          {displayedItems.slice(0, 4).map(renderCard)}
        </div>
      </div>
    );
  }

  return (
    <section id="testimonials" className="pfa-section pfa-testimonials">
      <div className="pfa-container">
        <div className="testimonials-header">
          <div className="testimonials-header-copy">
            <span className="section-eyebrow">PARENT VOICES</span>
            <h2>Trusted by Pioneers Academy Families</h2>
            <p>
              Hear directly from parents and guardians about how our structured coaching, discipline,
              and transparent parent portal support their children on and off the pitch.
            </p>
          </div>

          {effectiveTotal > 0 && (
            <div className="testimonials-rating-card" aria-label="Parent satisfaction rating">
              <div className="rating-score-row">
                <span className="rating-big-number">{effectiveAvg.toFixed(1)}</span>
                <div className="rating-detail">
                  {renderStars(Math.round(effectiveAvg))}
                  <span className="rating-count">
                    Based on <strong>{effectiveTotal}</strong>{' '}
                    {effectiveTotal === 1 ? 'parent review' : 'parent reviews'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Centre filter pills when testimonials span multiple centres */}
        {centres.length > 1 && (
          <div className="testimonials-filter-bar" role="tablist" aria-label="Filter testimonials by centre">
            <button
              type="button"
              role="tab"
              aria-selected={selectedCentreId === 'ALL'}
              className={`testimonial-filter-pill ${selectedCentreId === 'ALL' ? 'active' : ''}`}
              onClick={() => setSelectedCentreId('ALL')}
            >
              All Centres ({totalApproved})
            </button>
            {centres.map((centre) => (
              <button
                key={centre.id}
                type="button"
                role="tab"
                aria-selected={selectedCentreId === centre.id}
                className={`testimonial-filter-pill ${selectedCentreId === centre.id ? 'active' : ''}`}
                onClick={() => setSelectedCentreId(centre.id)}
              >
                {centre.name} ({centre.count})
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <div className="testimonials-state-box">
            <Spin tip="Loading parent testimonials..." />
          </div>
        ) : error ? (
          <div className="testimonials-state-box">
            <MessageOutlined className="state-icon" />
            <h3>Unable to Load Parent Stories</h3>
            <p>We could not load parent testimonials right now. Please try again in a moment.</p>
            <button
              type="button"
              className="pfa-btn pfa-btn-navy"
              onClick={() => fetchTestimonials(selectedCentreId, 0, false)}
            >
              <ReloadOutlined /> Try Again
            </button>
          </div>
        ) : displayedItems.length === 0 ? (
          <div className="testimonials-state-box">
            <MessageOutlined className="state-icon" />
            <h3>Share Your Pioneers Academy Experience</h3>
            <p>
              Are you a registered parent or guardian? Log in to your Parent Portal to share your
              child&apos;s journey with prospective academy families.
            </p>
            <button
              type="button"
              className="pfa-btn pfa-btn-crimson"
              onClick={handleShareClick}
            >
              {isLoggedInParent ? 'Write a Testimonial in Parent Portal' : 'Parent Portal Login'}{' '}
              <RightOutlined />
            </button>
          </div>
        ) : (
          <>
            <div className="testimonials-grid">{displayedItems.map(renderCard)}</div>

            {hasMore && (
              <div className="testimonials-load-more">
                <button
                  type="button"
                  className="pfa-btn pfa-btn-navy"
                  disabled={loadingMore}
                  onClick={() => fetchTestimonials(selectedCentreId, page + 1, true)}
                >
                  {loadingMore ? 'Loading more stories...' : 'Load More Parent Stories'}
                </button>
              </div>
            )}

            <div className="testimonials-cta-strip">
              <div className="cta-strip-copy">
                <strong>Are you a Pioneers Football Academy parent?</strong>
                <span>
                  Share your family&apos;s experience through the Parent Portal — approved stories
                  appear here to help new parents.
                </span>
              </div>
              <button
                type="button"
                className="pfa-btn pfa-btn-crimson"
                onClick={handleShareClick}
              >
                <MessageOutlined />{' '}
                {isLoggedInParent ? 'Share Your Story' : 'Sign In to Share Your Story'}
              </button>
            </div>
          </>
        )}
      </div>

      {/* Full Story Modal for long quotes */}
      <Modal
        open={Boolean(selectedStory)}
        onCancel={() => setSelectedStory(null)}
        footer={null}
        width="min(620px, 94vw)"
        centered
        destroyOnClose
        title={selectedStory?.headline || 'Parent Testimonial'}
      >
        {selectedStory && (
          <div className="testimonial-story-modal">
            <div className="modal-top-row">
              {renderStars(selectedStory.rating)}
              {selectedStory.createdAt && (
                <span className="modal-date">{formatDate(selectedStory.createdAt)}</span>
              )}
            </div>
            <blockquote className="modal-full-quote">
              &ldquo;{selectedStory.content}&rdquo;
            </blockquote>
            <div className="modal-author-footer">
              <div className="author-avatar">
                {selectedStory.authorAvatarUrl ? (
                  <img src={selectedStory.authorAvatarUrl} alt={selectedStory.authorName} />
                ) : (
                  <span className="avatar-initials">{getInitials(selectedStory.authorName)}</span>
                )}
              </div>
              <div>
                <div className="author-name-line">
                  <strong>{selectedStory.authorName}</strong>
                  {selectedStory.isVerifiedParent && (
                    <span className="verified-badge">
                      <SafetyCertificateFilled /> Verified Parent
                    </span>
                  )}
                </div>
                <div className="author-sub-line">
                  {selectedStory.authorRole && <span>{selectedStory.authorRole}</span>}
                  {selectedStory.centreName && (
                    <span className="author-centre-pill">
                      <EnvironmentOutlined /> {selectedStory.centreName}
                    </span>
                  )}
                  {selectedStory.playerCategory && (
                    <span className="badge-category">{selectedStory.playerCategory}</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </section>
  );
};
