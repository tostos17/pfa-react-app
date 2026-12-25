import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Alert,
  Avatar,
  Button,
  Card,
  Col,
  DatePicker,
  Divider,
  Input,
  InputNumber,
  Progress,
  Row,
  Select,
  Space,
  Spin,
  Switch,
  Tabs,
  Tag,
  Typography,
  Upload,
  message,
} from 'antd';
import {
  ArrowLeftOutlined,
  CameraOutlined,
  DeleteOutlined,
  FileTextOutlined,
  PlusOutlined,
  PrinterOutlined,
  RollbackOutlined,
  SafetyCertificateOutlined,
  SaveOutlined,
  UserOutlined,
} from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { extractBackendError } from '../../../config/errorExtractor';
import {
  fetchPlayerCv,
  openPlayerCvPrintWindow,
  removePlayerCvPhoto,
  savePlayerCv,
  uploadPlayerCvPhoto,
  type PlayerCvAchievement,
  type PlayerCvDto,
  type PlayerCvEducation,
  type PlayerCvHighlightVideo,
  type PlayerCvPreviousClub,
  type PlayerCvSectionConfig,
  type PlayerCvTheme,
} from './playerCvApi';
import './PlayerCv.scss';

const { Title, Text } = Typography;
const { TextArea } = Input;

const SECONDARY_POSITION_OPTIONS = [
  'GOALKEEPER',
  'CENTER BACK',
  'FULL BACK',
  'WING BACK',
  'DEFENSIVE MIDFIELDER',
  'CENTRAL MIDFIELDER',
  'ATTACKING MIDFIELDER',
  'WINGER',
  'STRIKER',
  'CENTER FORWARD',
];

const THEME_OPTIONS: Array<{ label: string; value: PlayerCvTheme }> = [
  { label: 'Classic PFA Navy', value: 'CLASSIC_NAVY' },
  { label: 'Crimson Elite', value: 'CRIMSON_ELITE' },
  { label: 'Slate Minimal', value: 'SLATE_MINIMAL' },
];

const THEME_STYLES: Record<PlayerCvTheme, { primary: string; accent: string }> = {
  CLASSIC_NAVY: { primary: '#0a2240', accent: '#e62b1e' },
  CRIMSON_ELITE: { primary: '#7f1d1d', accent: '#0a2240' },
  SLATE_MINIMAL: { primary: '#1e293b', accent: '#2563eb' },
};

const formatPreviewMonthYear = (ym: string | null, fallback: string): string => {
  if (!ym) return fallback;
  const parsed = dayjs(`${ym}-01`);
  return parsed.isValid() ? parsed.format('MMMM YYYY') : fallback;
};

interface CvDraftState {
  joinedDateOverride: string | null;
  headline: string;
  secondaryPositions: string[];
  playingStyle: string;
  coachEndorsement: string;
  keyStrengths: string[];
  achievements: PlayerCvAchievement[];
  previousClubs: PlayerCvPreviousClub[];
  education: PlayerCvEducation[];
  highlightVideos: PlayerCvHighlightVideo[];
  legacyCaps: number;
  legacyGoals: number;
  legacyAssists: number;
  sectionConfig: PlayerCvSectionConfig;
  templateTheme: PlayerCvTheme;
}

const buildDraftFromDto = (dto: PlayerCvDto): CvDraftState => ({
  joinedDateOverride: dto.tenure.joinedDateOverride,
  headline: dto.editorial.headline || '',
  secondaryPositions: dto.editorial.secondaryPositions || [],
  playingStyle: dto.editorial.playingStyle || '',
  coachEndorsement: dto.editorial.coachEndorsement || '',
  keyStrengths: dto.editorial.keyStrengths || [],
  achievements: dto.editorial.achievements || [],
  previousClubs: dto.editorial.previousClubs || [],
  education: dto.editorial.education || [],
  highlightVideos: dto.editorial.highlightVideos || [],
  legacyCaps: dto.stats.legacyCaps || 0,
  legacyGoals: dto.stats.legacyGoals || 0,
  legacyAssists: dto.stats.legacyAssists || 0,
  sectionConfig: { ...dto.editorial.sectionConfig },
  templateTheme: dto.editorial.templateTheme,
});

export const PlayerCvBuilderPage: React.FC = () => {
  const { playerId } = useParams<{ playerId: string }>();
  const navigate = useNavigate();

  const [loadState, setLoadState] = useState<{
    key: string;
    cv: PlayerCvDto | null;
    error: string | null;
  }>({ key: '', cv: null, error: null });

  const [draft, setDraft] = useState<CvDraftState | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const requestKey = playerId || '';

  useEffect(() => {
    if (!playerId) return;
    let cancelled = false;

    fetchPlayerCv(playerId)
      .then((data) => {
        if (!cancelled) {
          setLoadState({ key: requestKey, cv: data, error: null });
          setDraft(buildDraftFromDto(data));
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadState({
            key: requestKey,
            cv: null,
            error: extractBackendError(err).message || 'Failed to load player CV.',
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [playerId, requestKey]);

  const loading = Boolean(playerId) && loadState.key !== requestKey;
  const cv = loadState.cv;

  const handleSave = async (openPrintAfter = false) => {
    if (!playerId || !draft) return;
    setSaving(true);
    try {
      const updated = await savePlayerCv(playerId, {
        joinedDateOverride: draft.joinedDateOverride,
        headline: draft.headline || null,
        secondaryPositions: draft.secondaryPositions,
        playingStyle: draft.playingStyle || null,
        coachEndorsement: draft.coachEndorsement || null,
        keyStrengths: draft.keyStrengths,
        achievements: draft.achievements,
        previousClubs: draft.previousClubs,
        education: draft.education,
        highlightVideos: draft.highlightVideos,
        legacyCaps: draft.legacyCaps,
        legacyGoals: draft.legacyGoals,
        legacyAssists: draft.legacyAssists,
        sectionConfig: draft.sectionConfig,
        templateTheme: draft.templateTheme,
      });
      setLoadState({ key: requestKey, cv: updated, error: null });
      setDraft(buildDraftFromDto(updated));
      message.success('Player CV saved successfully.');
      if (openPrintAfter) {
        openPlayerCvPrintWindow(updated.player.id);
      }
    } catch (err) {
      message.error(extractBackendError(err).message || 'Failed to save player CV.');
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoUpload = async (file: File) => {
    if (!playerId) return;
    setUploadingPhoto(true);
    try {
      const updated = await uploadPlayerCvPhoto(playerId, file);
      setLoadState({ key: requestKey, cv: updated, error: null });
      message.success('CV photo uploaded and linked to player CV.');
    } catch (err) {
      message.error(extractBackendError(err).message || 'Failed to upload CV photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRevertPhoto = async () => {
    if (!playerId) return;
    setUploadingPhoto(true);
    try {
      const updated = await removePlayerCvPhoto(playerId);
      setLoadState({ key: requestKey, cv: updated, error: null });
      message.success('Reverted to registration passport photo.');
    } catch (err) {
      message.error(extractBackendError(err).message || 'Failed to revert CV photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '100px 0' }}>
        <Spin size="large" tip="Loading player CV data..." />
      </div>
    );
  }

  if (loadState.error || !cv || !draft) {
    return (
      <div className="player-cv-page">
        <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/players/cv-builder')} style={{ marginBottom: 16 }}>
          Back to CV Directory
        </Button>
        <Alert type="error" showIcon message="Unable to load player CV" description={loadState.error || 'Player not found.'} />
      </div>
    );
  }

  const previewJoinedLabel = formatPreviewMonthYear(draft.joinedDateOverride, cv.tenure.joinedMonthYear);
  const previewTotalCaps = cv.stats.liveCaps + (draft.legacyCaps || 0);
  const previewTotalGoals = cv.stats.liveGoals + (draft.legacyGoals || 0);
  const previewTotalAssists = cv.stats.liveAssists + (draft.legacyAssists || 0);
  const palette = THEME_STYLES[draft.templateTheme];

  const updateToggle = (key: keyof PlayerCvSectionConfig, value: boolean) => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            sectionConfig: { ...prev.sectionConfig, [key]: value },
          }
        : prev
    );
  };

  return (
    <div className="player-cv-page">
      <div className="cv-page-header">
        <div>
          <Space size={8} style={{ marginBottom: 4 }}>
            <Button size="small" icon={<ArrowLeftOutlined />} onClick={() => navigate('/players/cv-builder')}>
              CV Directory
            </Button>
            <Tag color="geekblue">Ref: {cv.editorial.referenceCode}</Tag>
          </Space>
          <Title level={2} style={{ margin: 0 }}>
            <FileTextOutlined style={{ marginRight: 10, color: '#0a2240' }} />
            {cv.player.fullName} — Football CV Builder
          </Title>
        </div>

        <Space wrap>
          <Button icon={<PrinterOutlined />} onClick={() => openPlayerCvPrintWindow(cv.player.id)}>
            Print Current Saved
          </Button>
          <Button type="primary" icon={<SaveOutlined />} loading={saving} onClick={() => void handleSave(false)}>
            Save CV
          </Button>
          <Button
            type="primary"
            style={{ background: '#0a2240' }}
            icon={<PrinterOutlined />}
            loading={saving}
            onClick={() => void handleSave(true)}
          >
            Save &amp; Print / PDF
          </Button>
        </Space>
      </div>

      <Row gutter={[20, 20]} align="top">
        {/* LEFT COLUMN: Editor */}
        <Col xs={24} xl={11}>
          <Card className="cv-card">
            <Tabs
              defaultActiveKey="profile"
              items={[
                {
                  key: 'profile',
                  label: 'Profile & Tenure',
                  children: (
                    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                      <Card size="small" style={{ background: '#f8fafc', borderRadius: 8 }}>
                        <Space align="center" size={14} wrap>
                          <Avatar
                            src={cv.editorial.effectivePhotoUrl || undefined}
                            icon={<UserOutlined />}
                            size={64}
                            shape="square"
                            style={{ border: '1px solid #cbd5e1' }}
                          />
                          <div>
                            <Text strong style={{ display: 'block' }}>
                              CV Player Photo
                            </Text>
                            <Text type="secondary" style={{ display: 'block', fontSize: 12, marginBottom: 6 }}>
                              {cv.editorial.isCustomPhoto
                                ? 'Using a custom CV photo (overrides registration passport).'
                                : cv.player.passportUrl
                                  ? 'Automatically using the player’s registration passport photo.'
                                  : 'No photo on file yet. Upload a portrait/action photo below.'}
                            </Text>
                            <Space wrap size={8}>
                              <Upload
                                accept="image/jpeg,image/png,image/webp"
                                showUploadList={false}
                                beforeUpload={(file) => {
                                  void handlePhotoUpload(file);
                                  return false;
                                }}
                              >
                                <Button size="small" icon={<CameraOutlined />} loading={uploadingPhoto}>
                                  {cv.editorial.effectivePhotoUrl ? 'Upload / Replace Photo' : 'Upload CV Photo'}
                                </Button>
                              </Upload>
                              {cv.editorial.isCustomPhoto && (
                                <Button
                                  size="small"
                                  icon={<RollbackOutlined />}
                                  loading={uploadingPhoto}
                                  onClick={() => void handleRevertPhoto()}
                                >
                                  Revert to Passport
                                </Button>
                              )}
                            </Space>
                          </div>
                        </Space>
                      </Card>

                      <div className="cv-field-block">
                        <Text strong>Date Joined Academy (Month &amp; Year)</Text>
                        <Text type="secondary" style={{ display: 'block', fontSize: 12, marginBottom: 6 }}>
                          System registration date: <strong>{cv.tenure.registrationDate}</strong> ({formatPreviewMonthYear(cv.tenure.registrationYearMonth, 'N/A')}). Leave override blank to use registration date.
                        </Text>
                        <DatePicker
                          picker="month"
                          format="MMMM YYYY"
                          style={{ width: '100%' }}
                          placeholder="Optional override (e.g., March 2023)"
                          allowClear
                          value={draft.joinedDateOverride ? dayjs(`${draft.joinedDateOverride}-01`) : null}
                          onChange={(val: Dayjs | null) =>
                            setDraft((prev) =>
                              prev ? { ...prev, joinedDateOverride: val ? val.format('YYYY-MM') : null } : prev
                            )
                          }
                        />
                      </div>

                      <div className="cv-field-block">
                        <Text strong>CV Headline / Tagline</Text>
                        <Input
                          maxLength={160}
                          placeholder="e.g. Dynamic Left-Footed Box-to-Box Midfielder"
                          value={draft.headline}
                          onChange={(e) => setDraft((prev) => (prev ? { ...prev, headline: e.target.value } : prev))}
                        />
                      </div>

                      <div className="cv-field-block">
                        <Text strong>Secondary Positions</Text>
                        <Select
                          mode="tags"
                          style={{ width: '100%' }}
                          placeholder="Add secondary positions"
                          value={draft.secondaryPositions}
                          onChange={(vals) =>
                            setDraft((prev) => (prev ? { ...prev, secondaryPositions: vals } : prev))
                          }
                          options={SECONDARY_POSITION_OPTIONS.map((p) => ({ label: p, value: p }))}
                        />
                      </div>

                      <div className="cv-field-block">
                        <Text strong>Key Strengths (Tags)</Text>
                        <Select
                          mode="tags"
                          style={{ width: '100%' }}
                          placeholder="Type a strength and press Enter (e.g. First Touch, Set Pieces, Pace)"
                          value={draft.keyStrengths}
                          onChange={(vals) =>
                            setDraft((prev) => (prev ? { ...prev, keyStrengths: vals } : prev))
                          }
                        />
                      </div>

                      <div className="cv-field-block">
                        <Text strong>Player Profile &amp; Playing Style</Text>
                        <TextArea
                          rows={4}
                          maxLength={1500}
                          placeholder="Describe the player's technical traits, tactical role, mentality, and standout qualities..."
                          value={draft.playingStyle}
                          onChange={(e) => setDraft((prev) => (prev ? { ...prev, playingStyle: e.target.value } : prev))}
                        />
                      </div>
                    </Space>
                  ),
                },
                {
                  key: 'career',
                  label: 'Stats & Career',
                  children: (
                    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                      <Alert
                        type="info"
                        showIcon
                        message="Live Stats + Optional Legacy Overrides"
                        description={`Live system totals: ${cv.stats.liveCaps} Caps, ${cv.stats.liveGoals} Goals, ${cv.stats.liveAssists} Assists. Add optional pre-system figures below if this player featured before digital tracking began.`}
                      />

                      <Row gutter={12}>
                        <Col span={8}>
                          <Text strong style={{ display: 'block', marginBottom: 4 }}>
                            Legacy Caps (+)
                          </Text>
                          <InputNumber
                            min={0}
                            max={10000}
                            style={{ width: '100%' }}
                            value={draft.legacyCaps}
                            onChange={(val) =>
                              setDraft((prev) => (prev ? { ...prev, legacyCaps: Number(val || 0) } : prev))
                            }
                          />
                        </Col>
                        <Col span={8}>
                          <Text strong style={{ display: 'block', marginBottom: 4 }}>
                            Legacy Goals (+)
                          </Text>
                          <InputNumber
                            min={0}
                            max={10000}
                            style={{ width: '100%' }}
                            value={draft.legacyGoals}
                            onChange={(val) =>
                              setDraft((prev) => (prev ? { ...prev, legacyGoals: Number(val || 0) } : prev))
                            }
                          />
                        </Col>
                        <Col span={8}>
                          <Text strong style={{ display: 'block', marginBottom: 4 }}>
                            Legacy Assists (+)
                          </Text>
                          <InputNumber
                            min={0}
                            max={10000}
                            style={{ width: '100%' }}
                            value={draft.legacyAssists}
                            onChange={(val) =>
                              setDraft((prev) => (prev ? { ...prev, legacyAssists: Number(val || 0) } : prev))
                            }
                          />
                        </Col>
                      </Row>

                      <Divider style={{ margin: '8px 0' }} />

                      {/* Achievements */}
                      <div>
                        <div className="cv-list-head">
                          <Text strong>Honours &amp; Achievements</Text>
                          <Button
                            size="small"
                            icon={<PlusOutlined />}
                            onClick={() =>
                              setDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      achievements: [
                                        ...prev.achievements,
                                        { title: '', year: String(new Date().getFullYear()), competition: '', notes: '' },
                                      ],
                                    }
                                  : prev
                              )
                            }
                          >
                            Add Achievement
                          </Button>
                        </div>
                        {draft.achievements.map((item, idx) => (
                          <div key={idx} className="cv-repeater-item">
                            <Row gutter={[8, 8]}>
                              <Col span={16}>
                                <Input
                                  placeholder="Title (e.g. Top Scorer)"
                                  value={item.title}
                                  onChange={(e) => {
                                    const next = [...draft.achievements];
                                    next[idx] = { ...next[idx], title: e.target.value };
                                    setDraft((prev) => (prev ? { ...prev, achievements: next } : prev));
                                  }}
                                />
                              </Col>
                              <Col span={6}>
                                <Input
                                  placeholder="Year"
                                  value={item.year}
                                  onChange={(e) => {
                                    const next = [...draft.achievements];
                                    next[idx] = { ...next[idx], year: e.target.value };
                                    setDraft((prev) => (prev ? { ...prev, achievements: next } : prev));
                                  }}
                                />
                              </Col>
                              <Col span={2}>
                                <Button
                                  danger
                                  icon={<DeleteOutlined />}
                                  onClick={() =>
                                    setDraft((prev) =>
                                      prev
                                        ? { ...prev, achievements: prev.achievements.filter((_, i) => i !== idx) }
                                        : prev
                                    )
                                  }
                                />
                              </Col>
                              <Col span={24}>
                                <Input
                                  placeholder="Competition / Event (optional)"
                                  value={item.competition || ''}
                                  onChange={(e) => {
                                    const next = [...draft.achievements];
                                    next[idx] = { ...next[idx], competition: e.target.value };
                                    setDraft((prev) => (prev ? { ...prev, achievements: next } : prev));
                                  }}
                                />
                              </Col>
                            </Row>
                          </div>
                        ))}
                      </div>

                      {/* Previous Clubs */}
                      <div>
                        <div className="cv-list-head">
                          <Text strong>Previous Clubs / Academies</Text>
                          <Button
                            size="small"
                            icon={<PlusOutlined />}
                            onClick={() =>
                              setDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      previousClubs: [
                                        ...prev.previousClubs,
                                        { clubName: '', startMonthYear: '', endMonthYear: '', role: '' },
                                      ],
                                    }
                                  : prev
                              )
                            }
                          >
                            Add Club
                          </Button>
                        </div>
                        {draft.previousClubs.map((item, idx) => (
                          <div key={idx} className="cv-repeater-item">
                            <Row gutter={[8, 8]}>
                              <Col span={22}>
                                <Input
                                  placeholder="Club / Academy Name"
                                  value={item.clubName}
                                  onChange={(e) => {
                                    const next = [...draft.previousClubs];
                                    next[idx] = { ...next[idx], clubName: e.target.value };
                                    setDraft((prev) => (prev ? { ...prev, previousClubs: next } : prev));
                                  }}
                                />
                              </Col>
                              <Col span={2}>
                                <Button
                                  danger
                                  icon={<DeleteOutlined />}
                                  onClick={() =>
                                    setDraft((prev) =>
                                      prev
                                        ? { ...prev, previousClubs: prev.previousClubs.filter((_, i) => i !== idx) }
                                        : prev
                                    )
                                  }
                                />
                              </Col>
                              <Col span={8}>
                                <Input
                                  placeholder="Start (e.g. Jan 2022)"
                                  value={item.startMonthYear}
                                  onChange={(e) => {
                                    const next = [...draft.previousClubs];
                                    next[idx] = { ...next[idx], startMonthYear: e.target.value };
                                    setDraft((prev) => (prev ? { ...prev, previousClubs: next } : prev));
                                  }}
                                />
                              </Col>
                              <Col span={8}>
                                <Input
                                  placeholder="End (e.g. Dec 2023)"
                                  value={item.endMonthYear || ''}
                                  onChange={(e) => {
                                    const next = [...draft.previousClubs];
                                    next[idx] = { ...next[idx], endMonthYear: e.target.value };
                                    setDraft((prev) => (prev ? { ...prev, previousClubs: next } : prev));
                                  }}
                                />
                              </Col>
                              <Col span={8}>
                                <Input
                                  placeholder="Squad / Role"
                                  value={item.role || ''}
                                  onChange={(e) => {
                                    const next = [...draft.previousClubs];
                                    next[idx] = { ...next[idx], role: e.target.value };
                                    setDraft((prev) => (prev ? { ...prev, previousClubs: next } : prev));
                                  }}
                                />
                              </Col>
                            </Row>
                          </div>
                        ))}
                      </div>

                      {/* Education */}
                      <div>
                        <div className="cv-list-head">
                          <Text strong>Education</Text>
                          <Button
                            size="small"
                            icon={<PlusOutlined />}
                            onClick={() =>
                              setDraft((prev) =>
                                prev
                                  ? { ...prev, education: [...prev.education, { institution: '', level: '', period: '' }] }
                                  : prev
                              )
                            }
                          >
                            Add School
                          </Button>
                        </div>
                        {draft.education.map((item, idx) => (
                          <div key={idx} className="cv-repeater-item">
                            <Row gutter={[8, 8]}>
                              <Col span={22}>
                                <Input
                                  placeholder="School / Institution Name"
                                  value={item.institution}
                                  onChange={(e) => {
                                    const next = [...draft.education];
                                    next[idx] = { ...next[idx], institution: e.target.value };
                                    setDraft((prev) => (prev ? { ...prev, education: next } : prev));
                                  }}
                                />
                              </Col>
                              <Col span={2}>
                                <Button
                                  danger
                                  icon={<DeleteOutlined />}
                                  onClick={() =>
                                    setDraft((prev) =>
                                      prev ? { ...prev, education: prev.education.filter((_, i) => i !== idx) } : prev
                                    )
                                  }
                                />
                              </Col>
                              <Col span={12}>
                                <Input
                                  placeholder="Level / Class"
                                  value={item.level || ''}
                                  onChange={(e) => {
                                    const next = [...draft.education];
                                    next[idx] = { ...next[idx], level: e.target.value };
                                    setDraft((prev) => (prev ? { ...prev, education: next } : prev));
                                  }}
                                />
                              </Col>
                              <Col span={12}>
                                <Input
                                  placeholder="Period (e.g. 2022 – Present)"
                                  value={item.period || ''}
                                  onChange={(e) => {
                                    const next = [...draft.education];
                                    next[idx] = { ...next[idx], period: e.target.value };
                                    setDraft((prev) => (prev ? { ...prev, education: next } : prev));
                                  }}
                                />
                              </Col>
                            </Row>
                          </div>
                        ))}
                      </div>

                      {/* Highlight Videos */}
                      <div>
                        <div className="cv-list-head">
                          <Text strong>Highlight Videos</Text>
                          <Button
                            size="small"
                            icon={<PlusOutlined />}
                            onClick={() =>
                              setDraft((prev) =>
                                prev
                                  ? { ...prev, highlightVideos: [...prev.highlightVideos, { title: '', url: '' }] }
                                  : prev
                              )
                            }
                          >
                            Add Video Link
                          </Button>
                        </div>
                        {draft.highlightVideos.map((item, idx) => (
                          <div key={idx} className="cv-repeater-item">
                            <Row gutter={[8, 8]}>
                              <Col span={10}>
                                <Input
                                  placeholder="Video Title"
                                  value={item.title}
                                  onChange={(e) => {
                                    const next = [...draft.highlightVideos];
                                    next[idx] = { ...next[idx], title: e.target.value };
                                    setDraft((prev) => (prev ? { ...prev, highlightVideos: next } : prev));
                                  }}
                                />
                              </Col>
                              <Col span={12}>
                                <Input
                                  placeholder="https://youtube.com/..."
                                  value={item.url}
                                  onChange={(e) => {
                                    const next = [...draft.highlightVideos];
                                    next[idx] = { ...next[idx], url: e.target.value };
                                    setDraft((prev) => (prev ? { ...prev, highlightVideos: next } : prev));
                                  }}
                                />
                              </Col>
                              <Col span={2}>
                                <Button
                                  danger
                                  icon={<DeleteOutlined />}
                                  onClick={() =>
                                    setDraft((prev) =>
                                      prev
                                        ? { ...prev, highlightVideos: prev.highlightVideos.filter((_, i) => i !== idx) }
                                        : prev
                                    )
                                  }
                                />
                              </Col>
                            </Row>
                          </div>
                        ))}
                      </div>
                    </Space>
                  ),
                },
                {
                  key: 'settings',
                  label: 'Endorsement & Privacy',
                  children: (
                    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                      <div className="cv-field-block">
                        <Text strong>Coach / Academy Endorsement</Text>
                        <TextArea
                          rows={4}
                          maxLength={1500}
                          placeholder="Endorsement quote from Head Coach or Technical Director..."
                          value={draft.coachEndorsement}
                          onChange={(e) =>
                            setDraft((prev) => (prev ? { ...prev, coachEndorsement: e.target.value } : prev))
                          }
                        />
                      </div>

                      <div className="cv-field-block">
                        <Text strong>CV Visual Theme</Text>
                        <Select
                          style={{ width: '100%', marginTop: 4 }}
                          value={draft.templateTheme}
                          onChange={(val) =>
                            setDraft((prev) => (prev ? { ...prev, templateTheme: val } : prev))
                          }
                          options={THEME_OPTIONS}
                        />
                      </div>

                      <Card
                        size="small"
                        className="cv-safeguarding-box"
                        title={
                          <Space size={6}>
                            <SafetyCertificateOutlined style={{ color: '#0a2240' }} />
                            <span>Youth Safeguarding &amp; Section Visibility</span>
                          </Space>
                        }
                      >
                        <Space direction="vertical" style={{ width: '100%' }} size={10}>
                          <div className="cv-toggle-row">
                            <Text>Show Player Photo on CV</Text>
                            <Switch
                              checked={draft.sectionConfig.showPhoto !== false}
                              onChange={(val) => updateToggle('showPhoto', val)}
                            />
                          </div>
                          <div className="cv-toggle-row">
                            <div>
                              <Text strong>Include Player / Guardian Contact Details</Text>
                              <Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
                                Off by default — routes scouting inquiries through the Academy office.
                              </Text>
                            </div>
                            <Switch
                              checked={draft.sectionConfig.showPersonalContact}
                              onChange={(val) => updateToggle('showPersonalContact', val)}
                            />
                          </div>
                          <div className="cv-toggle-row">
                            <Text>Show Physical Profile (Height, Weight, Speed)</Text>
                            <Switch
                              checked={draft.sectionConfig.showPhysicalMetrics}
                              onChange={(val) => updateToggle('showPhysicalMetrics', val)}
                            />
                          </div>
                          <div className="cv-toggle-row">
                            <Text>Show Technical &amp; Tactical Assessments</Text>
                            <Switch
                              checked={draft.sectionConfig.showAssessments}
                              onChange={(val) => updateToggle('showAssessments', val)}
                            />
                          </div>
                          <div className="cv-toggle-row">
                            <Text>Show Training Attendance Rate</Text>
                            <Switch
                              checked={draft.sectionConfig.showTrainingAttendance}
                              onChange={(val) => updateToggle('showTrainingAttendance', val)}
                            />
                          </div>
                          <div className="cv-toggle-row">
                            <Text>Show Disciplinary Record (Cards)</Text>
                            <Switch
                              checked={draft.sectionConfig.showDiscipline}
                              onChange={(val) => updateToggle('showDiscipline', val)}
                            />
                          </div>
                          <div className="cv-toggle-row">
                            <Text>Show Achievements</Text>
                            <Switch
                              checked={draft.sectionConfig.showAchievements}
                              onChange={(val) => updateToggle('showAchievements', val)}
                            />
                          </div>
                          <div className="cv-toggle-row">
                            <Text>Show Club History</Text>
                            <Switch
                              checked={draft.sectionConfig.showPreviousClubs}
                              onChange={(val) => updateToggle('showPreviousClubs', val)}
                            />
                          </div>
                          <div className="cv-toggle-row">
                            <Text>Show Education</Text>
                            <Switch
                              checked={draft.sectionConfig.showEducation}
                              onChange={(val) => updateToggle('showEducation', val)}
                            />
                          </div>
                          <div className="cv-toggle-row">
                            <Text>Show Coach Endorsement</Text>
                            <Switch
                              checked={draft.sectionConfig.showCoachEndorsement}
                              onChange={(val) => updateToggle('showCoachEndorsement', val)}
                            />
                          </div>
                          <div className="cv-toggle-row">
                            <Text>Show Highlight Videos</Text>
                            <Switch
                              checked={draft.sectionConfig.showHighlightVideos}
                              onChange={(val) => updateToggle('showHighlightVideos', val)}
                            />
                          </div>
                        </Space>
                      </Card>
                    </Space>
                  ),
                },
              ]}
            />
          </Card>
        </Col>

        {/* RIGHT COLUMN: Live CV Preview */}
        <Col xs={24} xl={13}>
          <div className="cv-preview-sheet">
            <div
              className="cv-preview-hero"
              style={{
                background: `linear-gradient(135deg, ${palette.primary} 0%, #0f172a 100%)`,
                borderBottom: `4px solid ${palette.accent}`,
              }}
            >
              <div className="cv-preview-hero-top">
                <span className="cv-preview-academy">PIONEERS FOOTBALL ACADEMY</span>
                <span className="cv-preview-ref">OFFICIAL PLAYER CV • {cv.editorial.referenceCode}</span>
              </div>
              <div className="cv-preview-identity">
                {draft.sectionConfig.showPhoto !== false && (
                  <Avatar
                    src={cv.editorial.effectivePhotoUrl || undefined}
                    icon={<UserOutlined />}
                    size={84}
                    shape="square"
                    style={{ border: '2px solid rgba(255,255,255,0.85)', flexShrink: 0 }}
                  />
                )}
                <div>
                  <h2 className="cv-preview-name">{cv.player.fullName}</h2>
                  <p className="cv-preview-headline">
                    {draft.headline ||
                      `${[cv.player.profile.position, ...draft.secondaryPositions].filter(Boolean).join(' • ') || 'Academy Athlete'} • ${cv.player.profile.category}`}
                  </p>
                  <Space wrap size={6}>
                    {cv.player.profile.position && (
                      <Tag color={palette.accent} style={{ border: 'none', color: '#fff' }}>
                        {cv.player.profile.position}
                      </Tag>
                    )}
                    <Tag>{cv.player.profile.category}</Tag>
                    {cv.player.profile.preferredJerseyNumber !== null && (
                      <Tag>#{cv.player.profile.preferredJerseyNumber}</Tag>
                    )}
                    <Tag>{cv.player.profile.dominantFoot} Foot</Tag>
                  </Space>
                </div>
              </div>
            </div>

            <div className="cv-preview-kpis">
              <div className="cv-kpi">
                <div className="cv-kpi-val" style={{ color: palette.primary }}>
                  {previewJoinedLabel}
                </div>
                <div className="cv-kpi-lbl">Joined Academy</div>
              </div>
              <div className="cv-kpi">
                <div className="cv-kpi-val" style={{ color: palette.primary }}>
                  {previewTotalCaps}
                </div>
                <div className="cv-kpi-lbl">Total Caps</div>
              </div>
              <div className="cv-kpi">
                <div className="cv-kpi-val" style={{ color: palette.primary }}>
                  {previewTotalGoals}
                </div>
                <div className="cv-kpi-lbl">Goals</div>
              </div>
              <div className="cv-kpi">
                <div className="cv-kpi-val" style={{ color: palette.primary }}>
                  {previewTotalAssists}
                </div>
                <div className="cv-kpi-lbl">Assists</div>
              </div>
            </div>

            <div className="cv-preview-body">
              <Row gutter={[18, 16]}>
                <Col xs={24} md={9}>
                  <div className="cv-preview-section">
                    <h4 style={{ borderBottomColor: palette.accent, color: palette.primary }}>Athlete Bio</h4>
                    <div className="cv-kv"><span>DOB</span><strong>{cv.player.dateOfBirth}</strong></div>
                    <div className="cv-kv"><span>Age</span><strong>{cv.player.age}</strong></div>
                    <div className="cv-kv"><span>Nationality</span><strong>{cv.player.country || 'Nigeria'}</strong></div>
                    {cv.player.stateOfOrigin && (
                      <div className="cv-kv"><span>State</span><strong>{cv.player.stateOfOrigin}</strong></div>
                    )}
                    <div className="cv-kv"><span>Joined</span><strong>{previewJoinedLabel}</strong></div>
                    <div className="cv-kv"><span>Centre</span><strong>{cv.player.centre?.name || '—'}</strong></div>
                  </div>

                  {draft.sectionConfig.showPhysicalMetrics && (
                    <div className="cv-preview-section">
                      <h4 style={{ borderBottomColor: palette.accent, color: palette.primary }}>Physical Profile</h4>
                      <div className="cv-kv">
                        <span>Height</span>
                        <strong>{cv.physical.heightCm ? `${cv.physical.heightCm} cm` : '—'}</strong>
                      </div>
                      <div className="cv-kv">
                        <span>Weight</span>
                        <strong>{cv.physical.weightKg ? `${cv.physical.weightKg} kg` : '—'}</strong>
                      </div>
                      {cv.physical.peakSpeedKmh && (
                        <div className="cv-kv">
                          <span>Peak Speed</span>
                          <strong>{cv.physical.peakSpeedKmh} km/h</strong>
                        </div>
                      )}
                    </div>
                  )}

                  {draft.sectionConfig.showTrainingAttendance && cv.training.totalSessions > 0 && (
                    <div className="cv-preview-section">
                      <h4 style={{ borderBottomColor: palette.accent, color: palette.primary }}>Training Attendance</h4>
                      <div className="cv-kv">
                        <span>Rate</span>
                        <strong>{cv.training.attendanceRate !== null ? `${cv.training.attendanceRate}%` : '—'}</strong>
                      </div>
                      <div className="cv-kv">
                        <span>Attended</span>
                        <strong>
                          {cv.training.presentCount} / {cv.training.totalSessions}
                        </strong>
                      </div>
                    </div>
                  )}

                  {draft.keyStrengths.length > 0 && (
                    <div className="cv-preview-section">
                      <h4 style={{ borderBottomColor: palette.accent, color: palette.primary }}>Key Strengths</h4>
                      <Space wrap size={4}>
                        {draft.keyStrengths.map((s) => (
                          <Tag key={s}>{s}</Tag>
                        ))}
                      </Space>
                    </div>
                  )}

                  <div className="cv-preview-section">
                    <h4 style={{ borderBottomColor: palette.accent, color: palette.primary }}>Contact</h4>
                    <div className="cv-kv"><span>Office</span><strong>{cv.player.centre?.phone || 'PFA Office'}</strong></div>
                    {draft.sectionConfig.showPersonalContact ? (
                      <>
                        {cv.player.phone && <div className="cv-kv"><span>Player</span><strong>{cv.player.phone}</strong></div>}
                        {cv.player.parentPhone && <div className="cv-kv"><span>Guardian</span><strong>{cv.player.parentPhone}</strong></div>}
                      </>
                    ) : (
                      <Text type="secondary" style={{ fontSize: 11 }}>
                        Personal/guardian contact hidden (safeguarded).
                      </Text>
                    )}
                  </div>
                </Col>

                <Col xs={24} md={15}>
                  {draft.playingStyle && (
                    <div className="cv-preview-section">
                      <h4 style={{ borderBottomColor: palette.accent, color: palette.primary }}>Playing Style</h4>
                      <p className="cv-preview-text">{draft.playingStyle}</p>
                    </div>
                  )}

                  <div className="cv-preview-section">
                    <h4 style={{ borderBottomColor: palette.accent, color: palette.primary }}>Match Breakdown</h4>
                    <Row gutter={[8, 8]}>
                      <Col span={12}>
                        <div className="cv-mini-stat">
                          <strong>{cv.stats.starts} Starts / {cv.stats.subAppearances} Subs</strong>
                          <span>Live Appearances{draft.legacyCaps > 0 ? ` (+${draft.legacyCaps} prior)` : ''}</span>
                        </div>
                      </Col>
                      <Col span={12}>
                        <div className="cv-mini-stat">
                          <strong>{cv.stats.competitiveCaps} Comp / {cv.stats.friendlyCaps} Frnd</strong>
                          <span>Match Competition Split</span>
                        </div>
                      </Col>
                      {draft.sectionConfig.showDiscipline && (
                        <Col span={12}>
                          <div className="cv-mini-stat">
                            <strong>{cv.stats.yellowCards}Y / {cv.stats.redCards}R</strong>
                            <span>Discipline Record</span>
                          </div>
                        </Col>
                      )}
                      <Col span={12}>
                        <div className="cv-mini-stat">
                          <strong>
                            {previewTotalCaps > 0 ? (previewTotalGoals / previewTotalCaps).toFixed(2) : '0.00'}
                          </strong>
                          <span>Goals per Cap</span>
                        </div>
                      </Col>
                    </Row>
                  </div>

                  {draft.sectionConfig.showAssessments && cv.assessments.latest && (
                    <div className="cv-preview-section">
                      <h4 style={{ borderBottomColor: palette.accent, color: palette.primary }}>
                        Technical Evaluation ({cv.assessments.latest.overallAverage.toFixed(1)}/5)
                      </h4>
                      <div style={{ marginBottom: 6 }}>
                        <Text style={{ fontSize: 12 }}>Technique ({cv.assessments.latest.techniqueAvg}/5)</Text>
                        <Progress percent={Math.round((cv.assessments.latest.techniqueAvg / 5) * 100)} showInfo={false} strokeColor={palette.primary} size="small" />
                      </div>
                      <div style={{ marginBottom: 6 }}>
                        <Text style={{ fontSize: 12 }}>Game Insight ({cv.assessments.latest.insightAvg}/5)</Text>
                        <Progress percent={Math.round((cv.assessments.latest.insightAvg / 5) * 100)} showInfo={false} strokeColor={palette.primary} size="small" />
                      </div>
                      <div>
                        <Text style={{ fontSize: 12 }}>Speed &amp; Agility ({cv.assessments.latest.speedAvg}/5)</Text>
                        <Progress percent={Math.round((cv.assessments.latest.speedAvg / 5) * 100)} showInfo={false} strokeColor={palette.accent} size="small" />
                      </div>
                    </div>
                  )}

                  {draft.sectionConfig.showAchievements && draft.achievements.filter((a) => a.title.trim()).length > 0 && (
                    <div className="cv-preview-section">
                      <h4 style={{ borderBottomColor: palette.accent, color: palette.primary }}>Honours &amp; Achievements</h4>
                      {draft.achievements
                        .filter((a) => a.title.trim())
                        .map((a, idx) => (
                          <div key={idx} className="cv-preview-timeline" style={{ borderLeftColor: palette.accent }}>
                            <strong>{a.title}</strong> {a.year ? `(${a.year})` : ''}
                            {a.competition && <div className="cv-preview-meta">{a.competition}</div>}
                          </div>
                        ))}
                    </div>
                  )}

                  {draft.sectionConfig.showCoachEndorsement && draft.coachEndorsement && (
                    <div className="cv-preview-section">
                      <h4 style={{ borderBottomColor: palette.accent, color: palette.primary }}>Coach Endorsement</h4>
                      <div className="cv-preview-quote" style={{ borderLeftColor: palette.primary }}>
                        “{draft.coachEndorsement}”
                      </div>
                    </div>
                  )}
                </Col>
              </Row>
            </div>
          </div>
        </Col>
      </Row>
    </div>
  );
};
