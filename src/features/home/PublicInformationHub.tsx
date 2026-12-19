import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { Modal, Spin, Tag } from 'antd';
import {
  CalendarOutlined,
  ClockCircleOutlined,
  CompassOutlined,
  EnvironmentOutlined,
  LinkOutlined,
  NotificationOutlined,
  ReloadOutlined,
  RightOutlined,
  TrophyOutlined,
  WalletOutlined,
} from '@ant-design/icons';

export type PublicInfoType = 'ALL' | 'GENERAL_NOTICE' | 'UPCOMING_MATCH' | 'RESUMPTION' | 'SUMMER_CAMP';

export interface PublicAnnouncement {
  id: number;
  title: string;
  summary: string | null;
  content: string;
  infoType: 'UPCOMING_MATCH' | 'RESUMPTION' | 'SUMMER_CAMP' | 'GENERAL_NOTICE' | string;
  status?: string;
  coverImageUrl: string | null;
  publishAt: string;
  expiresAt?: string | null;
  attributes?: Record<string, any> | null;
  createdAt?: string;
}

const publicApi = axios.create({
  baseURL: (import.meta as any).env?.VITE_API_BASE_URL || 'http://localhost:8080/api/v1',
  timeout: 8000,
});

const CATEGORY_TABS: { key: PublicInfoType; label: string }[] = [
  { key: 'ALL', label: 'All News' },
  { key: 'GENERAL_NOTICE', label: 'General Notices' },
  { key: 'UPCOMING_MATCH', label: 'Match Notices' },
  { key: 'RESUMPTION', label: 'Resumption' },
  { key: 'SUMMER_CAMP', label: 'Academy Camps' },
];

const getInfoTypeBadge = (infoType: string) => {
  switch (infoType) {
    case 'UPCOMING_MATCH':
      return { label: 'Upcoming Match', color: 'volcano' };
    case 'SUMMER_CAMP':
      return { label: 'Academy Camp', color: 'purple' };
    case 'RESUMPTION':
      return { label: 'Resumption', color: 'blue' };
    default:
      return { label: 'General Notice', color: 'geekblue' };
  }
};

const formatDate = (dateStr?: string | null) => {
  if (!dateStr) return '';
  try {
    return new Date(dateStr).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
};

const formatDateTime = (dateStr?: string | null) => {
  if (!dateStr) return '';
  try {
    return new Date(dateStr).toLocaleString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dateStr;
  }
};

const renderAttributeChips = (item: PublicAnnouncement) => {
  const attrs = item.attributes;
  if (!attrs || typeof attrs !== 'object') return null;

  const chips: React.ReactNode[] = [];

  if (item.infoType === 'UPCOMING_MATCH') {
    if (attrs.opponent) {
      chips.push(
        <span key="opp" className="info-attr-chip">
          <TrophyOutlined /> vs {attrs.opponent}
        </span>
      );
    }
    if (attrs.venue) {
      chips.push(
        <span key="venue" className="info-attr-chip">
          <EnvironmentOutlined /> {attrs.venue}
        </span>
      );
    }
    if (attrs.kickoffTime) {
      chips.push(
        <span key="ko" className="info-attr-chip">
          <ClockCircleOutlined /> {formatDateTime(attrs.kickoffTime)}
        </span>
      );
    }
  } else if (item.infoType === 'RESUMPTION') {
    if (attrs.openingDate) {
      chips.push(
        <span key="open" className="info-attr-chip">
          <CalendarOutlined /> Resumes: {formatDate(attrs.openingDate)}
        </span>
      );
    }
  } else if (item.infoType === 'SUMMER_CAMP') {
    if (attrs.registrationFee !== undefined && attrs.registrationFee !== null && attrs.registrationFee !== '') {
      chips.push(
        <span key="fee" className="info-attr-chip">
          <WalletOutlined /> Fee: ₦{Number(attrs.registrationFee).toLocaleString()}
        </span>
      );
    }
    if (attrs.deadlineDate) {
      chips.push(
        <span key="deadline" className="info-attr-chip">
          <CalendarOutlined /> Deadline: {formatDate(attrs.deadlineDate)}
        </span>
      );
    }
    if (attrs.campDuration) {
      chips.push(
        <span key="dur" className="info-attr-chip">
          <CompassOutlined /> {attrs.campDuration}
        </span>
      );
    }
  }

  if (chips.length === 0) return null;
  return <div className="info-attr-row">{chips}</div>;
};

export const PublicInformationHub: React.FC = () => {
  const [activeType, setActiveType] = useState<PublicInfoType>('ALL');
  const [articles, setArticles] = useState<PublicAnnouncement[]>([]);
  const [page, setPage] = useState<number>(0);
  const [totalElements, setTotalElements] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<boolean>(false);
  const [selectedArticle, setSelectedArticle] = useState<PublicAnnouncement | null>(null);

  const pageSize = 6;

  const fetchFeed = useCallback(
    async (targetType: PublicInfoType, targetPage: number, append = false, isManualRefresh = false) => {
      if (append) setLoadingMore(true);
      else if (isManualRefresh) setRefreshing(true);
      else setLoading(true);

      setError(false);

      try {
        const params: Record<string, any> = { page: targetPage, size: pageSize };
        if (targetType !== 'ALL') {
          params.type = targetType;
        }

        const res = await publicApi.get('/public/information-hub/feed', { params });
        const payload = res.data?.body || res.data || {};
        const items: PublicAnnouncement[] = Array.isArray(payload.content)
          ? payload.content
          : Array.isArray(payload)
            ? payload
            : [];

        setArticles((prev) => (append ? [...prev, ...items] : items));
        setPage(targetPage);
        setTotalElements(typeof payload.totalElements === 'number' ? payload.totalElements : items.length);
        setTotalPages(typeof payload.totalPages === 'number' ? payload.totalPages : items.length > 0 ? 1 : 0);
      } catch {
        setError(true);
        if (!append) setArticles([]);
      } finally {
        setLoading(false);
        setLoadingMore(false);
        setRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    fetchFeed(activeType, 0, false, false);
  }, [activeType, fetchFeed]);

  const handleCategoryChange = (type: PublicInfoType) => {
    if (type === activeType) return;
    setActiveType(type);
  };

  const featuredArticle = articles.length > 0 ? articles[0] : null;
  const remainingArticles = articles.length > 1 ? articles.slice(1) : [];
  const hasMore = page + 1 < totalPages;

  return (
    <section id="news" className="pfa-section pfa-section-alt pfa-newsroom">
      <div className="pfa-container">
        <div className="newsroom-header">
          <div>
            <span className="section-eyebrow">INFORMATION HUB</span>
            <h2>Academy News &amp; Announcements</h2>
            <p>
              Official updates published directly from the Pioneers Football Academy Information Management desk —
              covering resumptions, camps, match notices, and club news.
            </p>
          </div>

          <div className="newsroom-actions">
            {totalElements > 0 && (
              <span className="news-count-pill">
                <NotificationOutlined /> {totalElements} {totalElements === 1 ? 'Published Notice' : 'Published Notices'}
              </span>
            )}
            <button
              type="button"
              className="news-refresh-btn"
              onClick={() => fetchFeed(activeType, 0, false, true)}
              disabled={refreshing || loading}
            >
              <ReloadOutlined spin={refreshing} /> {refreshing ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="news-filter-bar" role="tablist" aria-label="News Categories">
          {CATEGORY_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activeType === tab.key}
              className={`news-filter-pill ${activeType === tab.key ? 'active' : ''}`}
              onClick={() => handleCategoryChange(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content */}
        {loading ? (
          <div className="news-empty-box">
            <Spin tip="Loading academy announcements..." />
          </div>
        ) : error ? (
          <div className="news-empty-box">
            <NotificationOutlined className="news-empty-icon" />
            <h3>Unable to Load Announcements</h3>
            <p>We couldn&apos;t connect to the academy Information Hub right now. Please try refreshing in a moment.</p>
            <button
              type="button"
              className="pfa-btn pfa-btn-navy"
              onClick={() => fetchFeed(activeType, 0, false, true)}
            >
              <ReloadOutlined /> Try Again
            </button>
          </div>
        ) : articles.length === 0 ? (
          <div className="news-empty-box">
            <NotificationOutlined className="news-empty-icon" />
            <h3>No Published Announcements Yet</h3>
            <p>
              {activeType === 'ALL'
                ? 'Official academy notices, resumption dates, and camp updates published in the Information Management module will appear here automatically.'
                : 'There are currently no published announcements in this category.'}
            </p>
            {activeType !== 'ALL' && (
              <button
                type="button"
                className="pfa-btn pfa-btn-navy"
                onClick={() => handleCategoryChange('ALL')}
              >
                View All News
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Featured Latest Story */}
            {featuredArticle && (
              <article
                className={`news-featured-card ${featuredArticle.coverImageUrl ? 'has-cover' : ''}`}
                onClick={() => setSelectedArticle(featuredArticle)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') setSelectedArticle(featuredArticle);
                }}
              >
                {featuredArticle.coverImageUrl && (
                  <div className="featured-cover">
                    <img src={featuredArticle.coverImageUrl} alt={featuredArticle.title} />
                  </div>
                )}
                <div className="featured-body">
                  <div className="news-meta">
                    <div className="meta-left-pills">
                      <span className="featured-label">LATEST UPDATE</span>
                      <Tag color={getInfoTypeBadge(featuredArticle.infoType).color} style={{ margin: 0, fontWeight: 600 }}>
                        {getInfoTypeBadge(featuredArticle.infoType).label}
                      </Tag>
                    </div>
                    <span className="news-date">
                      <CalendarOutlined /> {formatDate(featuredArticle.publishAt)}
                    </span>
                  </div>

                  <h3>{featuredArticle.title}</h3>
                  <p className="featured-excerpt">
                    {featuredArticle.summary ||
                      (featuredArticle.content.length > 220
                        ? `${featuredArticle.content.slice(0, 220)}...`
                        : featuredArticle.content)}
                  </p>

                  {renderAttributeChips(featuredArticle)}

                  <span className="news-read-more">
                    Read Full Announcement <RightOutlined />
                  </span>
                </div>
              </article>
            )}

            {/* Remaining News Cards Grid */}
            {remainingArticles.length > 0 && (
              <div className="news-grid">
                {remainingArticles.map((item) => {
                  const badge = getInfoTypeBadge(item.infoType);
                  return (
                    <article
                      key={item.id}
                      className="news-card"
                      onClick={() => setSelectedArticle(item)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') setSelectedArticle(item);
                      }}
                    >
                      {item.coverImageUrl && (
                        <div className="news-cover">
                          <img src={item.coverImageUrl} alt={item.title} />
                        </div>
                      )}
                      <div className="news-body">
                        <div className="news-meta">
                          <Tag color={badge.color} style={{ margin: 0, fontWeight: 600 }}>
                            {badge.label}
                          </Tag>
                          <span className="news-date">
                            <CalendarOutlined /> {formatDate(item.publishAt)}
                          </span>
                        </div>
                        <h3>{item.title}</h3>
                        <p>
                          {item.summary ||
                            (item.content.length > 140 ? `${item.content.slice(0, 140)}...` : item.content)}
                        </p>
                        {renderAttributeChips(item)}
                        <span className="news-read-more">
                          Read Full Notice <RightOutlined />
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Load More Button */}
            {hasMore && (
              <div className="news-load-more-row">
                <button
                  type="button"
                  className="pfa-btn pfa-btn-navy"
                  disabled={loadingMore}
                  onClick={() => fetchFeed(activeType, page + 1, true, false)}
                >
                  {loadingMore ? 'Loading more...' : 'Load More Announcements'}
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Full Announcement Modal */}
      <Modal
        open={Boolean(selectedArticle)}
        onCancel={() => setSelectedArticle(null)}
        footer={null}
        width="min(680px, 95vw)"
        destroyOnClose
        title={
          selectedArticle ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <Tag color={getInfoTypeBadge(selectedArticle.infoType).color} style={{ margin: 0 }}>
                  {getInfoTypeBadge(selectedArticle.infoType).label}
                </Tag>
                <span style={{ fontSize: 12, color: '#64748b', fontWeight: 400 }}>
                  Published {formatDate(selectedArticle.publishAt)}
                </span>
                {selectedArticle.expiresAt && (
                  <span style={{ fontSize: 12, color: '#94a3b8', fontWeight: 400 }}>
                    • Valid until {formatDate(selectedArticle.expiresAt)}
                  </span>
                )}
              </div>
              <span style={{ fontSize: 18, lineHeight: 1.3 }}>{selectedArticle.title}</span>
            </div>
          ) : null
        }
      >
        {selectedArticle && (
          <div className="public-news-modal-body">
            {selectedArticle.coverImageUrl && (
              <img
                src={selectedArticle.coverImageUrl}
                alt={selectedArticle.title}
                className="modal-cover-img"
              />
            )}

            {selectedArticle.summary && (
              <p className="modal-summary">{selectedArticle.summary}</p>
            )}

            {renderAttributeChips(selectedArticle)}

            {selectedArticle.infoType === 'UPCOMING_MATCH' && selectedArticle.attributes?.streamLink && (
              <div style={{ marginBottom: 14 }}>
                <a
                  href={selectedArticle.attributes.streamLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ fontWeight: 600, color: '#1d4ed8', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <LinkOutlined /> Watch Live Stream / Match Link
                </a>
              </div>
            )}

            <div className="modal-content-text">{selectedArticle.content}</div>
          </div>
        )}
      </Modal>
    </section>
  );
};
