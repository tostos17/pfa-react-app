import React, { useMemo, useState } from 'react';
import { Card, Table, Tag, Space, Typography, Row, Col, Statistic, Select, Empty, Modal, Button, Divider } from 'antd';
import { TrophyOutlined, EyeOutlined, BankOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { getCentreTagColor } from '../../context/CentreContext';
import './AssessmentManagement.scss';

const { Text } = Typography;

export interface PortalAssessmentItem {
  id: number;
  playerDbId: number | null;
  playerId: string | null;
  playerName: string;
  category: string;
  centreId: number | null;
  centreCode: string | null;
  centreName: string | null;
  termId: number | null;
  termName: string;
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

interface ChildFilterOption {
  id: number;
  firstName: string;
  lastName: string;
  centreName?: string | null;
}

interface PortalAssessmentsPanelProps {
  assessments: PortalAssessmentItem[];
  title?: string;
  showPlayerColumn?: boolean;
  childrenOptions?: ChildFilterOption[];
  defaultChildId?: number | null;
  emptyDescription?: string;
}

const getScoreColor = (score: number): string => {
  switch (score) {
    case 5:
      return 'green';
    case 4:
      return 'cyan';
    case 3:
      return 'blue';
    case 2:
      return 'volcano';
    default:
      return 'red';
  }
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

export const PortalAssessmentsPanel: React.FC<PortalAssessmentsPanelProps> = ({
  assessments,
  title = 'Technical Assessment Scores',
  showPlayerColumn = false,
  childrenOptions,
  defaultChildId = null,
  emptyDescription = 'No assessment scores have been recorded yet.',
}) => {
  const [selectedChildFilter, setSelectedChildFilter] = useState<number | 'ALL'>(defaultChildId ?? 'ALL');
  const [selectedTermFilter, setSelectedTermFilter] = useState<string>('ALL');
  const [viewingRecord, setViewingRecord] = useState<PortalAssessmentItem | null>(null);

  const uniqueTerms = useMemo(() => {
    const terms = Array.from(new Set(assessments.map((a) => a.termDisplayName).filter(Boolean)));
    return terms;
  }, [assessments]);

  const filtered = useMemo(() => {
    return assessments.filter((a) => {
      if (selectedChildFilter !== 'ALL' && Number(a.playerDbId) !== Number(selectedChildFilter)) {
        return false;
      }
      if (selectedTermFilter !== 'ALL' && a.termDisplayName !== selectedTermFilter) {
        return false;
      }
      return true;
    });
  }, [assessments, selectedChildFilter, selectedTermFilter]);

  const latestRecord = filtered[0] || null;

  const renderScore = (val: number) => (
    <Tag color={getScoreColor(val)} style={{ margin: 0, fontWeight: 700, minWidth: 26, textAlign: 'center' }}>
      {val}
    </Tag>
  );

  const columns: ColumnsType<PortalAssessmentItem> = [
    ...(showPlayerColumn
      ? [
          {
            title: 'ATHLETE',
            key: 'playerName',
            width: 170,
            fixed: 'left' as const,
            render: (_: any, rec: PortalAssessmentItem) => (
              <div>
                <Text strong style={{ display: 'block' }}>{rec.playerName}</Text>
                {rec.centreName && (
                  <Tag color={getCentreTagColor(rec.centreCode || rec.centreName)} style={{ margin: '2px 0 0', fontSize: 11 }}>
                    {rec.centreName}
                  </Tag>
                )}
              </div>
            ),
          },
        ]
      : []),
    {
      title: 'TERM / DATE',
      key: 'termDate',
      width: 145,
      render: (_, rec) => (
        <Space direction="vertical" size={0}>
          <Text strong style={{ fontSize: 12 }}>{rec.sessionName} • {rec.termName}</Text>
          <Text type="secondary" style={{ fontSize: 11 }}>{rec.assessmentDate}</Text>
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
          width: 92,
          align: 'center',
          className: 'sub-header-navy',
          render: renderScore,
        },
        {
          title: 'Passing',
          dataIndex: 'passing',
          key: 'passing',
          width: 78,
          align: 'center',
          className: 'sub-header-navy',
          render: renderScore,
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
          width: 84,
          align: 'center',
          className: 'sub-header-navy',
          render: renderScore,
        },
        {
          title: 'Decision',
          dataIndex: 'decision',
          key: 'decision',
          width: 82,
          align: 'center',
          className: 'sub-header-navy',
          render: renderScore,
        },
        {
          title: 'Positional Play',
          dataIndex: 'positionalPlay',
          key: 'positionalPlay',
          width: 108,
          align: 'center',
          className: 'sub-header-navy',
          render: renderScore,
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
          width: 74,
          align: 'center',
          className: 'sub-header-crimson',
          render: renderScore,
        },
        {
          title: 'Agility',
          dataIndex: 'agility',
          key: 'agility',
          width: 74,
          align: 'center',
          className: 'sub-header-crimson',
          render: renderScore,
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
          width: 76,
          align: 'center',
          render: (val: number) => <Text strong>{val}/35</Text>,
        },
        {
          title: 'Rating',
          dataIndex: 'performanceBand',
          key: 'performanceBand',
          width: 124,
          align: 'center',
          render: (band: string, rec) => (
            <Tag color={getBandColor(band)} style={{ fontWeight: 600 }}>
              {Number(rec.overallAverage).toFixed(2)} • {band}
            </Tag>
          ),
        },
      ],
    },
    {
      title: 'Report',
      key: 'view',
      width: 84,
      align: 'center',
      fixed: 'right',
      render: (_, rec) => (
        <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => setViewingRecord(rec)}>
          View
        </Button>
      ),
    },
  ];

  return (
    <div className="assessments-page-root" style={{ padding: 0 }}>
      <Card
        className="portal-premium-card"
        title={
          <Space wrap>
            <TrophyOutlined style={{ color: '#d9232a' }} />
            <span>{title}</span>
          </Space>
        }
        extra={
          assessments.length > 0 && (
            <Space wrap>
              {childrenOptions && childrenOptions.length > 1 && (
                <Select
                  size="middle"
                  style={{ minWidth: 180 }}
                  value={selectedChildFilter}
                  onChange={(v) => setSelectedChildFilter(v)}
                >
                  <Select.Option value="ALL">All Children</Select.Option>
                  {childrenOptions.map((c) => (
                    <Select.Option key={c.id} value={c.id}>
                      {c.firstName} {c.lastName}
                    </Select.Option>
                  ))}
                </Select>
              )}
              {uniqueTerms.length > 0 && (
                <Select
                  size="middle"
                  style={{ minWidth: 190 }}
                  value={selectedTermFilter}
                  onChange={(v) => setSelectedTermFilter(v)}
                >
                  <Select.Option value="ALL">All Terms</Select.Option>
                  {uniqueTerms.map((t) => (
                    <Select.Option key={t} value={t}>{t}</Select.Option>
                  ))}
                </Select>
              )}
            </Space>
          )
        }
      >
        {filtered.length === 0 ? (
          <Empty description={emptyDescription} image={Empty.PRESENTED_IMAGE_SIMPLE} />
        ) : (
          <>
            {latestRecord && (
              <Row gutter={[12, 12]} style={{ marginBottom: 18 }}>
                <Col xs={12} sm={6}>
                  <Card size="small" style={{ background: '#f0f5ff', borderColor: '#adc6ff' }}>
                    <Statistic
                      title="Latest Overall Avg"
                      value={latestRecord.overallAverage}
                      precision={2}
                      suffix="/ 5"
                      valueStyle={{ color: '#0a2240', fontSize: 18, fontWeight: 700 }}
                    />
                    <Tag color={getBandColor(latestRecord.performanceBand)} style={{ marginTop: 4, fontWeight: 600 }}>
                      {latestRecord.performanceBand}
                    </Tag>
                  </Card>
                </Col>
                <Col xs={12} sm={6}>
                  <Card size="small" style={{ background: '#f8fafc', borderTop: '3px solid #0a2240' }}>
                    <Statistic
                      title="Technique Avg"
                      value={latestRecord.techniqueAvg}
                      precision={2}
                      suffix="/ 5"
                      valueStyle={{ color: '#0a2240', fontSize: 18, fontWeight: 700 }}
                    />
                    <Text type="secondary" style={{ fontSize: 11 }}>Ball Control &amp; Passing</Text>
                  </Card>
                </Col>
                <Col xs={12} sm={6}>
                  <Card size="small" style={{ background: '#f8fafc', borderTop: '3px solid #0a2240' }}>
                    <Statistic
                      title="Insight Avg"
                      value={latestRecord.insightAvg}
                      precision={2}
                      suffix="/ 5"
                      valueStyle={{ color: '#0a2240', fontSize: 18, fontWeight: 700 }}
                    />
                    <Text type="secondary" style={{ fontSize: 11 }}>Scanning, Decision, Position</Text>
                  </Card>
                </Col>
                <Col xs={12} sm={6}>
                  <Card size="small" style={{ background: '#fff1f0', borderTop: '3px solid #d9232a' }}>
                    <Statistic
                      title="Speed Avg"
                      value={latestRecord.speedAvg}
                      precision={2}
                      suffix="/ 5"
                      valueStyle={{ color: '#d9232a', fontSize: 18, fontWeight: 700 }}
                    />
                    <Text type="secondary" style={{ fontSize: 11 }}>Sprint &amp; Agility</Text>
                  </Card>
                </Col>
              </Row>
            )}

            <Table
              className="official-score-table"
              columns={columns}
              dataSource={filtered}
              rowKey="id"
              bordered
              size="small"
              pagination={{ pageSize: 8 }}
              scroll={{ x: 960 }}
            />

            <div className="scoring-scale-legend">
              <strong>SCORING SCALE (1–5):</strong>
              <span><Tag color="red">1</Tag> Needs Improvement</span>
              <span><Tag color="volcano">2</Tag> Developing</span>
              <span><Tag color="blue">3</Tag> Competent</span>
              <span><Tag color="cyan">4</Tag> Proficient</span>
              <span><Tag color="green">5</Tag> Outstanding</span>
            </div>
          </>
        )}
      </Card>

      <Modal
        open={Boolean(viewingRecord)}
        onCancel={() => setViewingRecord(null)}
        footer={[<Button key="close" type="primary" onClick={() => setViewingRecord(null)}>Close</Button>]}
        title={viewingRecord ? `Performance Evaluation Report — ${viewingRecord.playerName}` : ''}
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
              <Col xs={24} sm={8}>
                <Card size="small" title="TECHNIQUE" headStyle={{ background: '#0a2240', color: '#fff', fontSize: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span>Ball Control</span>{renderScore(viewingRecord.ballControl)}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Passing</span>{renderScore(viewingRecord.passing)}
                  </div>
                  <Divider style={{ margin: '8px 0' }} />
                  <Text strong>Avg: {viewingRecord.techniqueAvg} / 5</Text>
                </Card>
              </Col>
              <Col xs={24} sm={8}>
                <Card size="small" title="INSIGHT" headStyle={{ background: '#0a2240', color: '#fff', fontSize: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span>Scanning</span>{renderScore(viewingRecord.scanning)}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span>Decision</span>{renderScore(viewingRecord.decision)}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Positional Play</span>{renderScore(viewingRecord.positionalPlay)}
                  </div>
                  <Divider style={{ margin: '8px 0' }} />
                  <Text strong>Avg: {viewingRecord.insightAvg} / 5</Text>
                </Card>
              </Col>
              <Col xs={24} sm={8}>
                <Card size="small" title="SPEED" headStyle={{ background: '#d9232a', color: '#fff', fontSize: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span>Sprint</span>{renderScore(viewingRecord.sprint)}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Agility</span>{renderScore(viewingRecord.agility)}
                  </div>
                  <Divider style={{ margin: '8px 0' }} />
                  <Text strong style={{ color: '#d9232a' }}>Avg: {viewingRecord.speedAvg} / 5</Text>
                </Card>
              </Col>
            </Row>

            <Card size="small" style={{ background: '#f8fafc', marginBottom: 12 }}>
              <Row justify="space-between" align="middle">
                <Col>
                  <Text type="secondary">Coach / Assessor: </Text>
                  <Text strong>{viewingRecord.assessorName}</Text>
                </Col>
                <Col>
                  <Space>
                    <Text strong>Total: {viewingRecord.totalScore} / 35</Text>
                    <Tag color={getBandColor(viewingRecord.performanceBand)} style={{ fontWeight: 700 }}>
                      {Number(viewingRecord.overallAverage).toFixed(2)} — {viewingRecord.performanceBand}
                    </Tag>
                  </Space>
                </Col>
              </Row>
            </Card>

            {viewingRecord.remarks && (
              <div>
                <Text type="secondary" strong>Coach Remarks &amp; Recommendations:</Text>
                <p style={{ margin: '4px 0 0', color: '#334155', whiteSpace: 'pre-line' }}>{viewingRecord.remarks}</p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};
