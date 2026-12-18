import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Card,
  Table,
  Button,
  Input,
  Select,
  Space,
  Tag,
  Typography,
  Row,
  Col,
  Statistic,
  Modal,
  Drawer,
  Form,
  DatePicker,
  Radio,
  Popconfirm,
  Tooltip,
  Divider,
  Alert,
  message,
} from 'antd';
import {
  PlusOutlined,
  TableOutlined,
  SearchOutlined,
  ReloadOutlined,
  EditOutlined,
  DeleteOutlined,
  PrinterOutlined,
  BankOutlined,
  TrophyOutlined,
  ClearOutlined,
  EyeOutlined,
} from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import { apiClient } from '../../config/axios';
import { extractBackendError } from '../../config/errorExtractor';
import { useCentre, getCentreTagColor } from '../../context/CentreContext';
import { hasAnyRole } from '../../utils/authRoles';
import pfaLogo from '../../assets/pfa-logo.jpg';
import './AssessmentManagement.scss';

const { Title, Text } = Typography;
const { Option } = Select;

export interface AssessmentRecord {
  id: number;
  playerDbId: number;
  playerId: string;
  playerName: string;
  category: string;
  centreId: number | null;
  centreCode: string | null;
  centreName: string | null;
  termId: number | null;
  termName: string;
  sessionId: number | null;
  sessionName: string;
  termDisplayName: string;
  assessmentDate: string;
  assessorName: string;
  ballControl: number;
  passing: number;
  scanning: number;
  decision: number;
  positionalPlay: number;
  sprint: number;
  agility: number;
  techniqueAvg: number;
  insightAvg: number;
  speedAvg: number;
  totalScore: number;
  maxScore: number;
  overallAverage: number;
  performanceBand: string;
  remarks: string | null;
}

interface EligiblePlayer {
  id: number;
  playerId: string;
  firstName: string;
  lastName: string;
  fullName: string;
  category: string;
  centreId: number | null;
  centreCode: string | null;
  centreName: string | null;
}

interface TermDto {
  id: number;
  name: string;
  isCurrentActive: boolean;
}

interface SessionDto {
  id: number;
  name: string;
  isActive: boolean;
  terms: TermDto[];
}

type ScoreFieldKey = 'ballControl' | 'passing' | 'scanning' | 'decision' | 'positionalPlay' | 'sprint' | 'agility';

interface BatchRowScores {
  ballControl?: number;
  passing?: number;
  scanning?: number;
  decision?: number;
  positionalPlay?: number;
  sprint?: number;
  agility?: number;
  remarks?: string;
}

const SCORE_FIELDS: ScoreFieldKey[] = [
  'ballControl',
  'passing',
  'scanning',
  'decision',
  'positionalPlay',
  'sprint',
  'agility',
];

const SCALE_LABELS: Record<number, { label: string; color: string }> = {
  1: { label: 'Needs Improvement', color: 'red' },
  2: { label: 'Developing', color: 'volcano' },
  3: { label: 'Competent', color: 'blue' },
  4: { label: 'Proficient', color: 'cyan' },
  5: { label: 'Outstanding', color: 'green' },
};

const getScoreTagColor = (score: number): string => {
  return SCALE_LABELS[score]?.color || 'default';
};

const getBandColor = (band: string): string => {
  switch (band) {
    case 'Outstanding':
      return 'green';
    case 'Proficient':
      return 'cyan';
    case 'Competent':
      return 'blue';
    case 'Developing':
      return 'orange';
    default:
      return 'red';
  }
};

const computeLiveSummary = (values: Partial<Record<ScoreFieldKey, number>>) => {
  const nums = SCORE_FIELDS.map((k) => Number(values[k] || 0));
  const allFilled = nums.every((n) => n >= 1 && n <= 5);
  if (!allFilled) return null;
  const [bc, pa, sc, de, pp, sp, ag] = nums;
  const total = bc + pa + sc + de + pp + sp + ag;
  const overall = Math.round((total / 7) * 100) / 100;
  const tech = Math.round(((bc + pa) / 2) * 100) / 100;
  const ins = Math.round(((sc + de + pp) / 3) * 100) / 100;
  const spd = Math.round(((sp + ag) / 2) * 100) / 100;
  const band =
    overall >= 4.5
      ? 'Outstanding'
      : overall >= 3.5
      ? 'Proficient'
      : overall >= 2.5
      ? 'Competent'
      : overall >= 1.5
      ? 'Developing'
      : 'Needs Improvement';
  return { total, overall, tech, ins, spd, band };
};

export const AssessmentManagement: React.FC = () => {
  const { centres, selectedCentreId, setSelectedCentreId, isCrossCentre, userCentreId, userCentreName } = useCentre();

  const currentUser = useMemo(() => {
    try {
      const raw = localStorage.getItem('pfa_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, []);

  const canDelete = useMemo(
    () => hasAnyRole(currentUser?.roles, ['ROLE_ADMIN', 'ROLE_DIRECTOR', 'ADMIN', 'DIRECTOR']),
    [currentUser]
  );

  // Core data
  const [records, setRecords] = useState<AssessmentRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [sessions, setSessions] = useState<SessionDto[]>([]);
  const [eligiblePlayers, setEligiblePlayers] = useState<EligiblePlayer[]>([]);

  // Filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sessionFilter, setSessionFilter] = useState<number | undefined>(undefined);
  const [termFilter, setTermFilter] = useState<number | undefined>(undefined);
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [bandFilter, setBandFilter] = useState<string>('');

  // Single Entry / Edit Drawer
  const [singleDrawerOpen, setSingleDrawerOpen] = useState<boolean>(false);
  const [editingRecord, setEditingRecord] = useState<AssessmentRecord | null>(null);
  const [submittingSingle, setSubmittingSingle] = useState<boolean>(false);
  const [singleForm] = Form.useForm();
  const watchedScores = Form.useWatch(undefined, singleForm);

  // Batch Score Sheet Modal
  const [batchModalOpen, setBatchModalOpen] = useState<boolean>(false);
  const [batchCentreId, setBatchCentreId] = useState<number | undefined>(undefined);
  const [batchCategory, setBatchCategory] = useState<string>('');
  const [batchTermId, setBatchTermId] = useState<number | undefined>(undefined);
  const [batchDate, setBatchDate] = useState<dayjs.Dayjs>(dayjs());
  const [batchAssessorName, setBatchAssessorName] = useState<string>(currentUser?.fullName || currentUser?.username || '');
  const [batchPlayers, setBatchPlayers] = useState<EligiblePlayer[]>([]);
  const [loadingBatchPlayers, setLoadingBatchPlayers] = useState<boolean>(false);
  const [batchScoresMap, setBatchScoresMap] = useState<Record<number, BatchRowScores>>({});
  const [submittingBatch, setSubmittingBatch] = useState<boolean>(false);

  // Detail modal
  const [viewingRecord, setViewingRecord] = useState<AssessmentRecord | null>(null);

  const activeTermId = useMemo(() => {
    for (const s of sessions) {
      const active = (s.terms || []).find((t) => t.isCurrentActive);
      if (active) return active.id;
    }
    return sessions[0]?.terms?.[0]?.id;
  }, [sessions]);

  const availableTermsForFilter = useMemo(() => {
    if (!sessionFilter) {
      return sessions.flatMap((s) =>
        (s.terms || []).map((t) => ({ id: t.id, label: `${s.name} — ${t.name}${t.isCurrentActive ? ' (Active)' : ''}` }))
      );
    }
    const matched = sessions.find((s) => s.id === sessionFilter);
    return (matched?.terms || []).map((t) => ({
      id: t.id,
      label: `${matched?.name} — ${t.name}${t.isCurrentActive ? ' (Active)' : ''}`,
    }));
  }, [sessions, sessionFilter]);

  const fetchSessions = useCallback(async () => {
    try {
      const res = await apiClient.get('/assessments/sessions');
      const data = res.data?.body || [];
      if (Array.isArray(data)) setSessions(data);
    } catch {
      console.error('Failed to load academic sessions for assessments.');
    }
  }, []);

  const fetchEligiblePlayers = useCallback(async (centreId?: number | null) => {
    try {
      const res = await apiClient.get('/assessments/eligible-players', {
        params: centreId ? { centreId } : undefined,
      });
      const data = res.data?.body || [];
      if (Array.isArray(data)) setEligiblePlayers(data);
    } catch {
      console.error('Failed to load eligible players.');
    }
  }, []);

  const fetchAssessments = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = {};
      if (selectedCentreId) params.centreId = selectedCentreId;
      if (sessionFilter) params.sessionId = sessionFilter;
      if (termFilter) params.termId = termFilter;
      if (categoryFilter) params.category = categoryFilter;
      if (searchQuery.trim()) params.search = searchQuery.trim();

      const res = await apiClient.get('/assessments', { params });
      const data = res.data?.body || [];
      setRecords(Array.isArray(data) ? data : []);
    } catch (err) {
      message.error(extractBackendError(err).message || 'Failed to load assessment records.');
    } finally {
      setLoading(false);
    }
  }, [selectedCentreId, sessionFilter, termFilter, categoryFilter, searchQuery]);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  useEffect(() => {
    fetchAssessments();
    fetchEligiblePlayers(selectedCentreId);
  }, [fetchAssessments, fetchEligiblePlayers, selectedCentreId]);

  // Load batch sheet players when batch modal opens or centre/category changes
  useEffect(() => {
    if (!batchModalOpen) return;
    let active = true;
    const loadBatch = async () => {
      setLoadingBatchPlayers(true);
      try {
        const params: Record<string, string | number> = {};
        const effectiveCentre = isCrossCentre ? batchCentreId : userCentreId || undefined;
        if (effectiveCentre) params.centreId = effectiveCentre;
        if (batchCategory) params.category = batchCategory;
        const res = await apiClient.get('/assessments/eligible-players', { params });
        if (active) {
          const list = res.data?.body || [];
          setBatchPlayers(Array.isArray(list) ? list : []);
        }
      } catch {
        if (active) setBatchPlayers([]);
      } finally {
        if (active) setLoadingBatchPlayers(false);
      }
    };
    loadBatch();
    return () => {
      active = false;
    };
  }, [batchModalOpen, batchCentreId, batchCategory, isCrossCentre, userCentreId]);

  const uniqueCategories = useMemo(() => {
    const set = new Set<string>(['U10', 'U13', 'U15']);
    records.forEach((r) => {
      if (r.category) set.add(r.category);
    });
    eligiblePlayers.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [records, eligiblePlayers]);

  const displayedRecords = useMemo(() => {
    if (!bandFilter) return records;
    return records.filter((r) => r.performanceBand === bandFilter);
  }, [records, bandFilter]);

  // Summary KPIs
  const summaryStats = useMemo(() => {
    const count = displayedRecords.length;
    if (count === 0) {
      return { count: 0, avgOverall: 0, avgTech: 0, avgInsight: 0, avgSpeed: 0 };
    }
    const avgOverall = Math.round((displayedRecords.reduce((s, r) => s + r.overallAverage, 0) / count) * 100) / 100;
    const avgTech = Math.round((displayedRecords.reduce((s, r) => s + r.techniqueAvg, 0) / count) * 100) / 100;
    const avgInsight = Math.round((displayedRecords.reduce((s, r) => s + r.insightAvg, 0) / count) * 100) / 100;
    const avgSpeed = Math.round((displayedRecords.reduce((s, r) => s + r.speedAvg, 0) / count) * 100) / 100;
    return { count, avgOverall, avgTech, avgInsight, avgSpeed };
  }, [displayedRecords]);

  /* ─── SINGLE ENTRY / EDIT HANDLERS ─── */
  const openCreateDrawer = () => {
    setEditingRecord(null);
    singleForm.resetFields();
    singleForm.setFieldsValue({
      termId: termFilter || activeTermId,
      assessmentDate: dayjs(),
      assessorName: currentUser?.fullName || currentUser?.username || '',
      ballControl: 3,
      passing: 3,
      scanning: 3,
      decision: 3,
      positionalPlay: 3,
      sprint: 3,
      agility: 3,
    });
    setSingleDrawerOpen(true);
  };

  const openEditDrawer = (record: AssessmentRecord) => {
    setEditingRecord(record);
    singleForm.setFieldsValue({
      playerId: record.playerDbId,
      termId: record.termId,
      assessmentDate: dayjs(record.assessmentDate),
      assessorName: record.assessorName,
      ballControl: record.ballControl,
      passing: record.passing,
      scanning: record.scanning,
      decision: record.decision,
      positionalPlay: record.positionalPlay,
      sprint: record.sprint,
      agility: record.agility,
      remarks: record.remarks || '',
    });
    setSingleDrawerOpen(true);
  };

  const handleSingleSubmit = async (values: any) => {
    setSubmittingSingle(true);
    try {
      const payload = {
        playerId: values.playerId,
        termId: values.termId,
        assessmentDate: values.assessmentDate.format('YYYY-MM-DD'),
        assessorName: values.assessorName,
        ballControl: Number(values.ballControl),
        passing: Number(values.passing),
        scanning: Number(values.scanning),
        decision: Number(values.decision),
        positionalPlay: Number(values.positionalPlay),
        sprint: Number(values.sprint),
        agility: Number(values.agility),
        remarks: values.remarks || '',
      };

      if (editingRecord) {
        await apiClient.put(`/assessments/${editingRecord.id}`, payload);
        message.success(`Updated assessment record for ${editingRecord.playerName}.`);
      } else {
        await apiClient.post('/assessments', payload);
        message.success('Assessment score recorded successfully.');
      }
      setSingleDrawerOpen(false);
      fetchAssessments();
    } catch (err) {
      message.error(extractBackendError(err).message);
    } finally {
      setSubmittingSingle(false);
    }
  };

  const handleDeleteRecord = async (id: number) => {
    try {
      await apiClient.delete(`/assessments/${id}`);
      message.success('Assessment record deleted.');
      fetchAssessments();
    } catch (err) {
      message.error(extractBackendError(err).message);
    }
  };

  /* ─── BATCH SCORE SHEET HANDLERS ─── */
  const openBatchModal = () => {
    setBatchCentreId(isCrossCentre ? (selectedCentreId || centres[0]?.id) : (userCentreId || undefined));
    setBatchCategory('');
    setBatchTermId(termFilter || activeTermId);
    setBatchDate(dayjs());
    setBatchAssessorName(currentUser?.fullName || currentUser?.username || '');
    setBatchScoresMap({});
    setBatchModalOpen(true);
  };

  const updateBatchScore = (playerId: number, field: keyof BatchRowScores, value: number | string | undefined) => {
    setBatchScoresMap((prev) => ({
      ...prev,
      [playerId]: {
        ...(prev[playerId] || {}),
        [field]: value,
      },
    }));
  };

  const batchSummary = useMemo(() => {
    let completed = 0;
    let incomplete = 0;
    for (const player of batchPlayers) {
      const row = batchScoresMap[player.id];
      if (!row) continue;
      const filledCount = SCORE_FIELDS.filter((f) => row[f] !== undefined && row[f] !== null).length;
      if (filledCount === 7) completed++;
      else if (filledCount > 0) incomplete++;
    }
    return { completed, incomplete };
  }, [batchPlayers, batchScoresMap]);

  const handleBatchSubmit = async () => {
    if (!batchTermId) {
      message.warning('Please select an Academic Term.');
      return;
    }
    if (batchSummary.incomplete > 0) {
      message.warning(`There are ${batchSummary.incomplete} partially completed row(s). Please fill all 7 scores or clear partial rows.`);
      return;
    }

    const entries = batchPlayers
      .map((p) => {
        const row = batchScoresMap[p.id];
        if (!row) return null;
        const filledAll = SCORE_FIELDS.every((f) => row[f] !== undefined && row[f] !== null);
        if (!filledAll) return null;
        return {
          playerId: p.id,
          ballControl: Number(row.ballControl),
          passing: Number(row.passing),
          scanning: Number(row.scanning),
          decision: Number(row.decision),
          positionalPlay: Number(row.positionalPlay),
          sprint: Number(row.sprint),
          agility: Number(row.agility),
          remarks: row.remarks || '',
        };
      })
      .filter(Boolean);

    if (entries.length === 0) {
      message.warning('Enter scores for at least one player before submitting the score sheet.');
      return;
    }

    setSubmittingBatch(true);
    try {
      await apiClient.post('/assessments/batch', {
        termId: batchTermId,
        assessmentDate: batchDate.format('YYYY-MM-DD'),
        assessorName: batchAssessorName,
        entries,
      });
      message.success(`Recorded ${entries.length} player assessment(s) from the score sheet.`);
      setBatchModalOpen(false);
      fetchAssessments();
    } catch (err) {
      message.error(extractBackendError(err).message);
    } finally {
      setSubmittingBatch(false);
    }
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setSessionFilter(undefined);
    setTermFilter(undefined);
    setCategoryFilter('');
    setBandFilter('');
    if (isCrossCentre) {
      setSelectedCentreId(null);
    }
  };

  const renderScoreCell = (val: number) => (
    <Tag color={getScoreTagColor(val)} style={{ margin: 0, fontWeight: 700, minWidth: 28, textAlign: 'center' }}>
      {val}
    </Tag>
  );

  /* ─── OFFICIAL GROUPED COLUMNS (MATCHING ATTACHED SCORE SHEET) ─── */
  const columns: ColumnsType<AssessmentRecord> = [
    {
      title: '#',
      key: 'rowIndex',
      width: 48,
      align: 'center',
      fixed: 'left',
      render: (_t, _r, idx) => <Text type="secondary">{idx + 1}</Text>,
    },
    {
      title: 'PLAYER NAME',
      key: 'playerName',
      width: 210,
      fixed: 'left',
      render: (_, rec) => (
        <div>
          <Text strong style={{ display: 'block' }}>{rec.playerName}</Text>
          <Space size={4} wrap style={{ marginTop: 2 }}>
            <Tag color="purple" style={{ margin: 0, fontSize: 11 }}>{rec.category}</Tag>
            {rec.centreName && (
              <Tag color={getCentreTagColor(rec.centreCode || rec.centreName)} style={{ margin: 0, fontSize: 11 }}>
                {rec.centreName}
              </Tag>
            )}
          </Space>
        </div>
      ),
    },
    {
      title: 'TERM / DATE',
      key: 'termDate',
      width: 145,
      render: (_, rec) => (
        <Space direction="vertical" size={0}>
          <Text style={{ fontSize: 12, fontWeight: 600 }}>{rec.sessionName} • {rec.termName}</Text>
          <Text type="secondary" style={{ fontSize: 11.5 }}>{rec.assessmentDate}</Text>
        </Space>
      ),
    },
    {
      title: 'TECHNIQUE',
      className: 'group-header-navy',
      children: [
        {
          title: 'Ball Control',
          dataIndex: 'ballControl',
          key: 'ballControl',
          width: 96,
          align: 'center',
          className: 'sub-header-navy',
          render: renderScoreCell,
        },
        {
          title: 'Passing',
          dataIndex: 'passing',
          key: 'passing',
          width: 82,
          align: 'center',
          className: 'sub-header-navy',
          render: renderScoreCell,
        },
      ],
    },
    {
      title: 'INSIGHT',
      className: 'group-header-navy',
      children: [
        {
          title: 'Scanning',
          dataIndex: 'scanning',
          key: 'scanning',
          width: 88,
          align: 'center',
          className: 'sub-header-navy',
          render: renderScoreCell,
        },
        {
          title: 'Decision',
          dataIndex: 'decision',
          key: 'decision',
          width: 84,
          align: 'center',
          className: 'sub-header-navy',
          render: renderScoreCell,
        },
        {
          title: 'Positional Play',
          dataIndex: 'positionalPlay',
          key: 'positionalPlay',
          width: 112,
          align: 'center',
          className: 'sub-header-navy',
          render: renderScoreCell,
        },
      ],
    },
    {
      title: 'SPEED',
      className: 'group-header-crimson',
      children: [
        {
          title: 'Sprint',
          dataIndex: 'sprint',
          key: 'sprint',
          width: 78,
          align: 'center',
          className: 'sub-header-crimson',
          render: renderScoreCell,
        },
        {
          title: 'Agility',
          dataIndex: 'agility',
          key: 'agility',
          width: 78,
          align: 'center',
          className: 'sub-header-crimson',
          render: renderScoreCell,
        },
      ],
    },
    {
      title: 'SUMMARY',
      children: [
        {
          title: 'Total',
          dataIndex: 'totalScore',
          key: 'totalScore',
          width: 82,
          align: 'center',
          sorter: (a, b) => a.totalScore - b.totalScore,
          render: (val: number) => <Text strong>{val}/35</Text>,
        },
        {
          title: 'Avg',
          dataIndex: 'overallAverage',
          key: 'overallAverage',
          width: 76,
          align: 'center',
          sorter: (a, b) => a.overallAverage - b.overallAverage,
          render: (val: number) => <Text strong>{Number(val).toFixed(2)}</Text>,
        },
        {
          title: 'Rating',
          dataIndex: 'performanceBand',
          key: 'performanceBand',
          width: 128,
          align: 'center',
          render: (band: string) => <Tag color={getBandColor(band)} style={{ fontWeight: 600 }}>{band}</Tag>,
        },
      ],
    },
    {
      title: 'Assessor',
      dataIndex: 'assessorName',
      key: 'assessorName',
      width: 130,
      render: (name: string) => <Text style={{ fontSize: 12.5 }}>{name}</Text>,
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 120,
      align: 'center',
      fixed: 'right',
      className: 'no-print-col',
      render: (_, rec) => (
        <Space size={4}>
          <Tooltip title="View Details">
            <Button type="text" size="small" icon={<EyeOutlined />} onClick={() => setViewingRecord(rec)} />
          </Tooltip>
          <Tooltip title="Edit Scores">
            <Button type="text" size="small" icon={<EditOutlined />} onClick={() => openEditDrawer(rec)} />
          </Tooltip>
          {canDelete && (
            <Popconfirm
              title="Delete this assessment record?"
              onConfirm={() => handleDeleteRecord(rec.id)}
              okText="Delete"
              okButtonProps={{ danger: true }}
            >
              <Tooltip title="Delete">
                <Button type="text" size="small" danger icon={<DeleteOutlined />} />
              </Tooltip>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  const renderMetricRadioRow = (name: ScoreFieldKey, label: string) => (
    <Form.Item
      name={name}
      label={<Text strong>{label}</Text>}
      rules={[{ required: true, message: `Rate ${label} (1–5)` }]}
      style={{ marginBottom: 14 }}
    >
      <Radio.Group buttonStyle="solid" style={{ width: '100%', display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)' }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Radio.Button key={n} value={n} style={{ textAlign: 'center', fontWeight: 700 }}>
            {n}
          </Radio.Button>
        ))}
      </Radio.Group>
    </Form.Item>
  );

  const liveSingleSummary = useMemo(() => computeLiveSummary(watchedScores || {}), [watchedScores]);

  const activeCentreLabel = useMemo(() => {
    if (!isCrossCentre) return userCentreName || 'Assigned Centre';
    if (!selectedCentreId) return 'All Centres (Owutu & Agbede)';
    return centres.find((c) => c.id === selectedCentreId)?.name || 'Selected Centre';
  }, [isCrossCentre, userCentreName, selectedCentreId, centres]);

  return (
    <div className="assessments-page-root">
      {/* Print-Only Official Header (matches attached PFA Performance Score Sheet) */}
      <div className="print-official-header">
        <div className="print-brand-row">
          <div className="print-brand-left">
            <img src={pfaLogo} alt="PFA Logo" className="print-logo" />
            <div>
              <h2>PIONEERS FOOTBALL ACADEMY</h2>
              <p className="print-motto">
                <span>Dedication and Loyalty</span> | Youth Player Development &amp; Technical Evaluation
              </p>
              <p className="print-sheet-sub">OFFICIAL PERFORMANCE SCORE SHEET</p>
            </div>
          </div>
          <div className="print-brand-right">
            <h2>ASSESSMENT RECORD</h2>
            <p>DATE: <strong>{dayjs().format('MMMM YYYY').toUpperCase()}</strong></p>
          </div>
        </div>
        <div className="print-meta-strip">
          <span><strong>SQUAD / AGE GROUP:</strong> {categoryFilter || 'All Squads'}</span>
          <span><strong>PITCH / VENUE:</strong> {activeCentreLabel}</span>
          <span><strong>PRINTED:</strong> {dayjs().format('DD / MMM / YYYY')}</span>
        </div>
      </div>

      {/* Screen Header */}
      <div className="assessments-page-header no-print">
        <div>
          <Title level={3} style={{ margin: 0, color: '#0a2240' }}>
            <TrophyOutlined style={{ marginRight: 10, color: '#d9232a' }} />
            Player Assessment Records
          </Title>
          <Text type="secondary">
            Official Youth Player Development &amp; Technical Evaluation across Technique, Insight, and Speed (Scale 1–5).
          </Text>
        </div>

        <Space wrap>
          <Button icon={<PrinterOutlined />} size="large" onClick={() => window.print()}>
            Print Score Sheet
          </Button>
          <Button icon={<TableOutlined />} size="large" onClick={openBatchModal}>
            Batch Score Sheet
          </Button>
          <Button type="primary" icon={<PlusOutlined />} size="large" onClick={openCreateDrawer}>
            Record Assessment
          </Button>
        </Space>
      </div>

      {/* KPI Strip */}
      <Row gutter={[16, 16]} className="no-print" style={{ marginBottom: 20 }}>
        <Col xs={12} sm={12} md={4} lg={4}>
          <Card bordered={false} className="kpi-card">
            <Statistic title="Records Shown" value={summaryStats.count} valueStyle={{ color: '#0a2240', fontWeight: 700 }} />
          </Card>
        </Col>
        <Col xs={12} sm={12} md={5} lg={5}>
          <Card bordered={false} className="kpi-card">
            <Statistic
              title="Overall Avg (/5)"
              value={summaryStats.avgOverall}
              precision={2}
              valueStyle={{ color: '#1677ff', fontWeight: 700 }}
            />
          </Card>
        </Col>
        <Col xs={8} sm={8} md={5} lg={5}>
          <Card bordered={false} className="kpi-card kpi-navy">
            <Statistic title="Technique Avg" value={summaryStats.avgTech} precision={2} valueStyle={{ color: '#0a2240', fontWeight: 700 }} />
          </Card>
        </Col>
        <Col xs={8} sm={8} md={5} lg={5}>
          <Card bordered={false} className="kpi-card kpi-navy">
            <Statistic title="Insight Avg" value={summaryStats.avgInsight} precision={2} valueStyle={{ color: '#0a2240', fontWeight: 700 }} />
          </Card>
        </Col>
        <Col xs={8} sm={8} md={5} lg={5}>
          <Card bordered={false} className="kpi-card kpi-crimson">
            <Statistic title="Speed Avg" value={summaryStats.avgSpeed} precision={2} valueStyle={{ color: '#d9232a', fontWeight: 700 }} />
          </Card>
        </Col>
      </Row>

      {/* Multi-Parameter Filter Bar */}
      <Card bordered={false} className="filter-bar-card no-print" style={{ marginBottom: 20 }}>
        <Row gutter={[12, 12]} align="middle">
          <Col xs={24} md={6}>
            <Input
              placeholder="Search player name or assessor..."
              prefix={<SearchOutlined style={{ color: '#94a3b8' }} />}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onPressEnter={fetchAssessments}
              allowClear
            />
          </Col>

          {isCrossCentre && (
            <Col xs={12} md={4}>
              <Select
                style={{ width: '100%' }}
                value={selectedCentreId === null ? 'ALL' : selectedCentreId}
                onChange={(val) => setSelectedCentreId(val === 'ALL' ? null : Number(val))}
                suffixIcon={<BankOutlined />}
              >
                <Option value="ALL">All Centres</Option>
                {centres.map((c) => (
                  <Option key={c.id} value={c.id}>{c.name}</Option>
                ))}
              </Select>
            </Col>
          )}

          <Col xs={12} md={3}>
            <Select
              placeholder="Session"
              style={{ width: '100%' }}
              value={sessionFilter}
              onChange={(val) => {
                setSessionFilter(val);
                setTermFilter(undefined);
              }}
              allowClear
            >
              {sessions.map((s) => (
                <Option key={s.id} value={s.id}>{s.name}</Option>
              ))}
            </Select>
          </Col>

          <Col xs={12} md={4}>
            <Select
              placeholder="Academic Term"
              style={{ width: '100%' }}
              value={termFilter}
              onChange={(val) => setTermFilter(val)}
              allowClear
            >
              {availableTermsForFilter.map((t) => (
                <Option key={t.id} value={t.id}>{t.label}</Option>
              ))}
            </Select>
          </Col>

          <Col xs={12} md={3}>
            <Select
              placeholder="Squad / Group"
              style={{ width: '100%' }}
              value={categoryFilter || undefined}
              onChange={(val) => setCategoryFilter(val || '')}
              allowClear
            >
              {uniqueCategories.map((cat) => (
                <Option key={cat} value={cat}>{cat}</Option>
              ))}
            </Select>
          </Col>

          <Col xs={12} md={2}>
            <Select
              placeholder="Rating"
              style={{ width: '100%' }}
              value={bandFilter || undefined}
              onChange={(val) => setBandFilter(val || '')}
              allowClear
            >
              {['Outstanding', 'Proficient', 'Competent', 'Developing', 'Needs Improvement'].map((b) => (
                <Option key={b} value={b}>{b}</Option>
              ))}
            </Select>
          </Col>

          <Col xs={12} md={2} style={{ textAlign: 'right' }}>
            <Space>
              <Tooltip title="Clear filters">
                <Button icon={<ClearOutlined />} onClick={handleClearFilters} />
              </Tooltip>
              <Tooltip title="Refresh">
                <Button icon={<ReloadOutlined />} onClick={fetchAssessments} loading={loading} />
              </Tooltip>
            </Space>
          </Col>
        </Row>
      </Card>

      {/* Main Assessment Score Sheet Table */}
      <Card bordered={false} className="score-sheet-card">
        <Table
          className="official-score-table"
          columns={columns}
          dataSource={displayedRecords}
          rowKey="id"
          loading={loading}
          bordered
          size="middle"
          pagination={{ pageSize: 16, showSizeChanger: true, pageSizeOptions: ['10', '16', '30', '50'] }}
          scroll={{ x: 1320 }}
          locale={{ emptyText: 'No assessment records match the current filters. Click "Record Assessment" or "Batch Score Sheet" to add scores.' }}
        />

        {/* Official 1-5 Scoring Scale Legend */}
        <div className="scoring-scale-legend">
          <strong>SCORING SCALE (1–5):</strong>
          <span><Tag color="red">1</Tag> Needs Improvement</span>
          <span><Tag color="volcano">2</Tag> Developing</span>
          <span><Tag color="blue">3</Tag> Competent</span>
          <span><Tag color="cyan">4</Tag> Proficient</span>
          <span><Tag color="green">5</Tag> Outstanding</span>
        </div>

        {/* Print-Only Signature Strip */}
        <div className="print-signature-strip">
          <div>Assessor / Coach Signature: ___________________________</div>
          <div>Technical Director Approval: ___________________________</div>
          <div>Date Signed: ____ / ____ / {dayjs().format('YYYY')}</div>
        </div>
      </Card>

      {/* ─── SINGLE PLAYER SCORE ENTRY / EDIT DRAWER ─── */}
      <Drawer
        title={editingRecord ? `Edit Assessment — ${editingRecord.playerName}` : 'Record Player Assessment Score'}
        open={singleDrawerOpen}
        onClose={() => setSingleDrawerOpen(false)}
        width={560}
        destroyOnClose
        extra={
          <Space>
            <Button onClick={() => setSingleDrawerOpen(false)}>Cancel</Button>
            <Button type="primary" loading={submittingSingle} onClick={() => singleForm.submit()}>
              {editingRecord ? 'Update Scores' : 'Save Assessment'}
            </Button>
          </Space>
        }
      >
        <Form form={singleForm} layout="vertical" onFinish={handleSingleSubmit}>
          <Form.Item
            name="playerId"
            label="Select Player"
            rules={[{ required: true, message: 'Please select a player to evaluate.' }]}
          >
            <Select
              showSearch
              disabled={Boolean(editingRecord)}
              placeholder="Search player by name, squad, or centre..."
              optionFilterProp="label"
              options={eligiblePlayers.map((p) => ({
                value: p.id,
                label: `${p.fullName} (${p.category}${p.centreName ? ` • ${p.centreName}` : ''})`,
              }))}
            />
          </Form.Item>

          <Row gutter={12}>
            <Col span={14}>
              <Form.Item
                name="termId"
                label="Academic Term"
                rules={[{ required: true, message: 'Academic term is required.' }]}
              >
                <Select placeholder="Select phase">
                  {sessions.flatMap((s) =>
                    (s.terms || []).map((t) => (
                      <Option key={t.id} value={t.id}>
                        {s.name} — {t.name} {t.isCurrentActive ? '(Active)' : ''}
                      </Option>
                    ))
                  )}
                </Select>
              </Form.Item>
            </Col>
            <Col span={10}>
              <Form.Item
                name="assessmentDate"
                label="Assessment Date"
                rules={[{ required: true, message: 'Date is required.' }]}
              >
                <DatePicker style={{ width: '100%' }} format="YYYY-MM-DD" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item name="assessorName" label="Coach / Assessor Name">
            <Input placeholder="Name of evaluating coach" />
          </Form.Item>

          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
            message="Scoring Scale: 1 = Needs Improvement · 2 = Developing · 3 = Competent · 4 = Proficient · 5 = Outstanding"
          />

          <Card size="small" className="domain-entry-card domain-navy" title="TECHNIQUE (1–5)" style={{ marginBottom: 14 }}>
            {renderMetricRadioRow('ballControl', 'Ball Control')}
            {renderMetricRadioRow('passing', 'Passing')}
          </Card>

          <Card size="small" className="domain-entry-card domain-navy" title="INSIGHT (1–5)" style={{ marginBottom: 14 }}>
            {renderMetricRadioRow('scanning', 'Scanning')}
            {renderMetricRadioRow('decision', 'Decision')}
            {renderMetricRadioRow('positionalPlay', 'Positional Play')}
          </Card>

          <Card size="small" className="domain-entry-card domain-crimson" title="SPEED (1–5)" style={{ marginBottom: 16 }}>
            {renderMetricRadioRow('sprint', 'Sprint')}
            {renderMetricRadioRow('agility', 'Agility')}
          </Card>

          {liveSingleSummary && (
            <Card size="small" style={{ background: '#f8fafc', marginBottom: 16, borderColor: '#cbd5e1' }}>
              <Row gutter={8} style={{ textAlign: 'center' }}>
                <Col span={6}>
                  <Text type="secondary" style={{ fontSize: 11, display: 'block' }}>TECHNIQUE</Text>
                  <Text strong>{liveSingleSummary.tech}</Text>
                </Col>
                <Col span={6}>
                  <Text type="secondary" style={{ fontSize: 11, display: 'block' }}>INSIGHT</Text>
                  <Text strong>{liveSingleSummary.ins}</Text>
                </Col>
                <Col span={6}>
                  <Text type="secondary" style={{ fontSize: 11, display: 'block' }}>SPEED</Text>
                  <Text strong style={{ color: '#d9232a' }}>{liveSingleSummary.spd}</Text>
                </Col>
                <Col span={6}>
                  <Text type="secondary" style={{ fontSize: 11, display: 'block' }}>TOTAL / AVG</Text>
                  <Tag color={getBandColor(liveSingleSummary.band)} style={{ fontWeight: 700, margin: 0 }}>
                    {liveSingleSummary.total}/35 ({liveSingleSummary.overall})
                  </Tag>
                </Col>
              </Row>
            </Card>
          )}

          <Form.Item name="remarks" label="Coach Remarks / Recommendations (Optional)">
            <Input.TextArea rows={3} placeholder="Key strengths, areas for improvement, training focus..." />
          </Form.Item>
        </Form>
      </Drawer>

      {/* ─── BATCH SCORE SHEET ENTRY MODAL (OFFICIAL SHEET FORMAT) ─── */}
      <Modal
        title={
          <Space>
            <TableOutlined style={{ color: '#0a2240' }} />
            <span>Batch Assessment Score Sheet Entry</span>
          </Space>
        }
        open={batchModalOpen}
        onCancel={() => setBatchModalOpen(false)}
        width="95%"
        style={{ maxWidth: 1220, top: 24 }}
        destroyOnClose
        footer={
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <Space>
              <Tag color="green" style={{ fontWeight: 600 }}>Completed Rows: {batchSummary.completed}</Tag>
              {batchSummary.incomplete > 0 && (
                <Tag color="warning">Incomplete Rows: {batchSummary.incomplete}</Tag>
              )}
            </Space>
            <Space>
              <Button onClick={() => setBatchModalOpen(false)}>Cancel</Button>
              <Button
                type="primary"
                loading={submittingBatch}
                disabled={batchSummary.completed === 0}
                onClick={handleBatchSubmit}
              >
                Submit {batchSummary.completed} Assessment{batchSummary.completed === 1 ? '' : 's'}
              </Button>
            </Space>
          </div>
        }
      >
        <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
          {isCrossCentre && (
            <Col xs={24} sm={12} md={6}>
              <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>Centre / Pitch</Text>
              <Select
                style={{ width: '100%' }}
                value={batchCentreId}
                onChange={(val) => {
                  setBatchCentreId(val);
                  setBatchScoresMap({});
                }}
                placeholder="Select Centre"
              >
                {centres.map((c) => (
                  <Option key={c.id} value={c.id}>{c.name}</Option>
                ))}
              </Select>
            </Col>
          )}
          <Col xs={24} sm={12} md={5}>
            <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>Squad / Age Group (Optional)</Text>
            <Select
              style={{ width: '100%' }}
              value={batchCategory || undefined}
              onChange={(val) => setBatchCategory(val || '')}
              placeholder="All Squads"
              allowClear
            >
              {uniqueCategories.map((c) => (
                <Option key={c} value={c}>{c}</Option>
              ))}
            </Select>
          </Col>
          <Col xs={24} sm={12} md={5}>
            <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>Academic Term</Text>
            <Select
              style={{ width: '100%' }}
              value={batchTermId}
              onChange={setBatchTermId}
              placeholder="Select Term"
            >
              {sessions.flatMap((s) =>
                (s.terms || []).map((t) => (
                  <Option key={t.id} value={t.id}>
                    {s.name} — {t.name}
                  </Option>
                ))
              )}
            </Select>
          </Col>
          <Col xs={12} sm={6} md={4}>
            <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>Session Date</Text>
            <DatePicker
              style={{ width: '100%' }}
              value={batchDate}
              onChange={(d) => d && setBatchDate(d)}
              format="YYYY-MM-DD"
            />
          </Col>
          <Col xs={12} sm={6} md={4}>
            <Text type="secondary" style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>Coach / Assessor</Text>
            <Input value={batchAssessorName} onChange={(e) => setBatchAssessorName(e.target.value)} placeholder="Assessor name" />
          </Col>
        </Row>

        <Table
          className="official-score-table batch-entry-table"
          dataSource={batchPlayers}
          rowKey="id"
          loading={loadingBatchPlayers}
          bordered
          size="small"
          pagination={false}
          scroll={{ x: 1080, y: 420 }}
          columns={[
            {
              title: '#',
              width: 44,
              align: 'center',
              render: (_v, _r, idx) => idx + 1,
            },
            {
              title: 'PLAYER NAME',
              width: 190,
              fixed: 'left',
              render: (_, p) => (
                <div>
                  <Text strong>{p.fullName}</Text>
                  <div style={{ fontSize: 11, color: '#64748b' }}>
                    {p.category}{p.centreName ? ` • ${p.centreName}` : ''}
                  </div>
                </div>
              ),
            },
            {
              title: 'TECHNIQUE',
              className: 'group-header-navy',
              children: (['ballControl', 'passing'] as ScoreFieldKey[]).map((field) => ({
                title: field === 'ballControl' ? 'Ball Control' : 'Passing',
                width: 96,
                align: 'center' as const,
                className: 'sub-header-navy',
                render: (_: any, p: EligiblePlayer) => (
                  <Select
                    size="small"
                    placeholder="—"
                    allowClear
                    style={{ width: 64 }}
                    value={batchScoresMap[p.id]?.[field]}
                    onChange={(v) => updateBatchScore(p.id, field, v)}
                    options={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: String(n) }))}
                  />
                ),
              })),
            },
            {
              title: 'INSIGHT',
              className: 'group-header-navy',
              children: (['scanning', 'decision', 'positionalPlay'] as ScoreFieldKey[]).map((field) => ({
                title: field === 'scanning' ? 'Scanning' : field === 'decision' ? 'Decision' : 'Positional Play',
                width: 98,
                align: 'center' as const,
                className: 'sub-header-navy',
                render: (_: any, p: EligiblePlayer) => (
                  <Select
                    size="small"
                    placeholder="—"
                    allowClear
                    style={{ width: 64 }}
                    value={batchScoresMap[p.id]?.[field]}
                    onChange={(v) => updateBatchScore(p.id, field, v)}
                    options={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: String(n) }))}
                  />
                ),
              })),
            },
            {
              title: 'SPEED',
              className: 'group-header-crimson',
              children: (['sprint', 'agility'] as ScoreFieldKey[]).map((field) => ({
                title: field === 'sprint' ? 'Sprint' : 'Agility',
                width: 86,
                align: 'center' as const,
                className: 'sub-header-crimson',
                render: (_: any, p: EligiblePlayer) => (
                  <Select
                    size="small"
                    placeholder="—"
                    allowClear
                    style={{ width: 64 }}
                    value={batchScoresMap[p.id]?.[field]}
                    onChange={(v) => updateBatchScore(p.id, field, v)}
                    options={[1, 2, 3, 4, 5].map((n) => ({ value: n, label: String(n) }))}
                  />
                ),
              })),
            },
            {
              title: 'TOTAL',
              width: 90,
              align: 'center',
              render: (_, p) => {
                const summary = computeLiveSummary(batchScoresMap[p.id] || {});
                if (!summary) return <Text type="secondary">—</Text>;
                return (
                  <Tag color={getBandColor(summary.band)} style={{ margin: 0, fontWeight: 700 }}>
                    {summary.total}/35
                  </Tag>
                );
              },
            },
          ]}
        />
      </Modal>

      {/* ─── VIEW RECORD DETAILS MODAL ─── */}
      <Modal
        open={Boolean(viewingRecord)}
        onCancel={() => setViewingRecord(null)}
        footer={[
          <Button key="close" onClick={() => setViewingRecord(null)}>Close</Button>,
          viewingRecord && (
            <Button
              key="edit"
              type="primary"
              icon={<EditOutlined />}
              onClick={() => {
                const rec = viewingRecord;
                setViewingRecord(null);
                openEditDrawer(rec);
              }}
            >
              Edit Scores
            </Button>
          ),
        ]}
        title={viewingRecord ? `Assessment Report — ${viewingRecord.playerName}` : ''}
        width={620}
      >
        {viewingRecord && (
          <div>
            <Space wrap style={{ marginBottom: 14 }}>
              {viewingRecord.centreName && (
                <Tag color={getCentreTagColor(viewingRecord.centreCode || viewingRecord.centreName)} icon={<BankOutlined />}>
                  {viewingRecord.centreName}
                </Tag>
              )}
              <Tag color="purple">{viewingRecord.category}</Tag>
              <Tag color="blue">{viewingRecord.termDisplayName}</Tag>
              <Tag>{viewingRecord.assessmentDate}</Tag>
            </Space>

            <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
              <Col span={8}>
                <Card size="small" title="TECHNIQUE" headStyle={{ background: '#0a2240', color: '#fff', fontSize: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span>Ball Control</span>{renderScoreCell(viewingRecord.ballControl)}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Passing</span>{renderScoreCell(viewingRecord.passing)}
                  </div>
                  <Divider style={{ margin: '8px 0' }} />
                  <Text strong>Avg: {viewingRecord.techniqueAvg} / 5</Text>
                </Card>
              </Col>
              <Col span={8}>
                <Card size="small" title="INSIGHT" headStyle={{ background: '#0a2240', color: '#fff', fontSize: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span>Scanning</span>{renderScoreCell(viewingRecord.scanning)}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span>Decision</span>{renderScoreCell(viewingRecord.decision)}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Positional Play</span>{renderScoreCell(viewingRecord.positionalPlay)}
                  </div>
                  <Divider style={{ margin: '8px 0' }} />
                  <Text strong>Avg: {viewingRecord.insightAvg} / 5</Text>
                </Card>
              </Col>
              <Col span={8}>
                <Card size="small" title="SPEED" headStyle={{ background: '#d9232a', color: '#fff', fontSize: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span>Sprint</span>{renderScoreCell(viewingRecord.sprint)}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Agility</span>{renderScoreCell(viewingRecord.agility)}
                  </div>
                  <Divider style={{ margin: '8px 0' }} />
                  <Text strong style={{ color: '#d9232a' }}>Avg: {viewingRecord.speedAvg} / 5</Text>
                </Card>
              </Col>
            </Row>

            <Card size="small" style={{ background: '#f8fafc', marginBottom: 12 }}>
              <Row justify="space-between" align="middle">
                <Col>
                  <Text type="secondary">Assessed By: </Text>
                  <Text strong>{viewingRecord.assessorName}</Text>
                </Col>
                <Col>
                  <Space>
                    <Text strong>Total: {viewingRecord.totalScore} / 35</Text>
                    <Tag color={getBandColor(viewingRecord.performanceBand)} style={{ fontWeight: 700 }}>
                      {viewingRecord.overallAverage.toFixed(2)} — {viewingRecord.performanceBand}
                    </Tag>
                  </Space>
                </Col>
              </Row>
            </Card>

            {viewingRecord.remarks && (
              <div>
                <Text type="secondary" strong>Coach Remarks:</Text>
                <p style={{ margin: '4px 0 0', color: '#334155' }}>{viewingRecord.remarks}</p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
