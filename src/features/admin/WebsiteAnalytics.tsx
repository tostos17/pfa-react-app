import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Card,
  Row,
  Col,
  Statistic,
  Segmented,
  Button,
  Tag,
  Progress,
  Table,
  Space,
  Typography,
  Spin,
  Empty,
  Tooltip,
  Badge,
} from 'antd';
import {
  ReloadOutlined,
  UserOutlined,
  EyeOutlined,
  TeamOutlined,
  LoginOutlined,
  MobileOutlined,
  DesktopOutlined,
  TabletOutlined,
  GlobalOutlined,
  ThunderboltOutlined,
  LineChartOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { apiClient } from '../../config/axios';
import './WebsiteAnalytics.scss';

const { Title, Text } = Typography;

interface DailyTrendPoint {
  date: string;
  uniqueVisitors: number;
  activeUsers: number;
  pageViews: number;
  logins: number;
}

interface AnalyticsSummary {
  range: { days: number; startDate: string; endDate: string };
  onlineNow: number;
  today: { uniqueVisitors: number; pageViews: number; activeUsers: number; logins: number };
  totals: {
    uniqueVisitors: number;
    authenticatedActiveUsers: number;
    pageViews: number;
    logins: number;
    totalEvents: number;
  };
  dailyTrend: DailyTrendPoint[];
  roleBreakdown: Array<{ role: string; activeUsers: number; logins: number }>;
  deviceBreakdown: Array<{ device: string; count: number; percentage: number }>;
  topPages: Array<{ path: string; views: number }>;
  topReferrers: Array<{ referrer: string; visitors: number }>;
  events: Array<{ event: string; count: number }>;
}

const ROLE_COLORS: Record<string, string> = {
  PARENT: 'blue',
  PLAYER: 'green',
  COACH: 'purple',
  ADMIN: 'volcano',
  DIRECTOR: 'gold',
};

const formatPageLabel = (path: string): string => {
  if (path === '/') return 'Public Website (/)';
  if (path === '/login') return 'Portal Login (/login)';
  if (path === '/onboarding/parent') return 'Parent Onboarding';
  if (path === '/portal/parent') return 'Parent Portal';
  if (path === '/portal/player') return 'Player Portal';
  if (path === '/players/view') return 'Players Roster';
  if (path === '/matches/dashboard') return 'Match Center';
  if (path === '/rankings') return 'Termly Rankings';
  if (path === '/finance/ledger') return 'Finance Ledger';
  if (path === '/info/carousel') return 'Website Carousel Manager';
  return path;
};

const formatEventLabel = (event: string): string => {
  return event
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
};

const getDeviceIcon = (device: string) => {
  if (device === 'MOBILE') return <MobileOutlined />;
  if (device === 'TABLET') return <TabletOutlined />;
  return <DesktopOutlined />;
};

export const WebsiteAnalytics: React.FC = () => {
  const [days, setDays] = useState<number>(30);
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  const fetchSummary = useCallback(async (targetDays: number) => {
    setLoading(true);
    try {
      const res = await apiClient.get('/admin/analytics/summary', { params: { days: targetDays } });
      setData(res.data?.body ?? null);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSummary(days);
  }, [days, fetchSummary]);

  const maxTrendValue = useMemo(() => {
    if (!data?.dailyTrend?.length) return 1;
    const maxVal = Math.max(
      ...data.dailyTrend.map((d) => Math.max(d.uniqueVisitors, d.pageViews, d.logins)),
      1
    );
    return maxVal;
  }, [data]);

  return (
    <div className="website-analytics-page">
      <div className="wa-header">
        <div>
          <Title level={2} style={{ margin: 0 }}>
            <LineChartOutlined style={{ marginRight: 10, color: '#0a2240' }} />
            Website &amp; Portal Usage Analytics
          </Title>
          <Text type="secondary">
            Privacy-friendly, built-in tracking for public website visitors, logged-in portal users, logins, devices, and key actions.
          </Text>
        </div>
        <Space wrap>
          <Segmented
            value={days}
            onChange={(val) => setDays(Number(val))}
            options={[
              { label: 'Today', value: 1 },
              { label: '7 Days', value: 7 },
              { label: '30 Days', value: 30 },
              { label: '90 Days', value: 90 },
            ]}
          />
          <Button icon={<ReloadOutlined />} onClick={() => fetchSummary(days)} loading={loading}>
            Refresh
          </Button>
        </Space>
      </div>

      <Spin spinning={loading}>
        {!data ? (
          <Card className="wa-card">
            <Empty description="No analytics data available yet. Visit the website or portal to start recording activity." />
          </Card>
        ) : (
          <>
            {/* Top KPI Cards */}
            <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
              <Col xs={12} sm={12} lg={6}>
                <Card className="wa-kpi-card">
                  <Statistic
                    title={`Unique Visitors (${days === 1 ? 'Today' : `${days}d`})`}
                    value={data.totals.uniqueVisitors}
                    prefix={<UserOutlined style={{ color: '#0a2240' }} />}
                  />
                  <Text type="secondary" className="wa-kpi-sub">
                    Today: {data.today.uniqueVisitors}
                  </Text>
                </Card>
              </Col>
              <Col xs={12} sm={12} lg={6}>
                <Card className="wa-kpi-card">
                  <Statistic
                    title={`Page Views (${days === 1 ? 'Today' : `${days}d`})`}
                    value={data.totals.pageViews}
                    prefix={<EyeOutlined style={{ color: '#2563eb' }} />}
                  />
                  <Text type="secondary" className="wa-kpi-sub">
                    Today: {data.today.pageViews}
                  </Text>
                </Card>
              </Col>
              <Col xs={12} sm={12} lg={6}>
                <Card className="wa-kpi-card">
                  <Statistic
                    title={`Active Portal Users (${days === 1 ? 'Today' : `${days}d`})`}
                    value={data.totals.authenticatedActiveUsers}
                    prefix={<TeamOutlined style={{ color: '#16a34a' }} />}
                  />
                  <Text type="secondary" className="wa-kpi-sub">
                    Logins: {data.totals.logins} (Today: {data.today.logins})
                  </Text>
                </Card>
              </Col>
              <Col xs={12} sm={12} lg={6}>
                <Card className="wa-kpi-card wa-live-card">
                  <Statistic
                    title={
                      <Space size={6}>
                        <Badge status="processing" color="#16a34a" />
                        <span>Active Sessions Now</span>
                      </Space>
                    }
                    value={data.onlineNow}
                    prefix={<LoginOutlined style={{ color: '#d9232a' }} />}
                  />
                  <Text type="secondary" className="wa-kpi-sub">
                    Active within last 5 minutes
                  </Text>
                </Card>
              </Col>
            </Row>

            {/* Daily Traffic Trend Chart */}
            <Card
              className="wa-card"
              style={{ marginBottom: 20 }}
              title={
                <Space>
                  <span>Daily Traffic Trend</span>
                  <Tag color="blue">Page Views</Tag>
                  <Tag color="green">Unique Visitors</Tag>
                </Space>
              }
            >
              <div className="wa-bar-chart" role="img" aria-label="Daily page views and unique visitors chart">
                {data.dailyTrend.map((point) => {
                  const viewsHeight = Math.max(
                    point.pageViews > 0 ? 4 : 0,
                    Math.round((point.pageViews / maxTrendValue) * 100)
                  );
                  const visitorsHeight = Math.max(
                    point.uniqueVisitors > 0 ? 4 : 0,
                    Math.round((point.uniqueVisitors / maxTrendValue) * 100)
                  );
                  const showLabel =
                    data.dailyTrend.length <= 14 ||
                    point.date === data.range.startDate ||
                    point.date === data.range.endDate ||
                    dayjs(point.date).date() % 5 === 1;

                  return (
                    <Tooltip
                      key={point.date}
                      title={
                        <div style={{ fontSize: 12 }}>
                          <div style={{ fontWeight: 700, marginBottom: 4 }}>
                            {dayjs(point.date).format('MMM D, YYYY')}
                          </div>
                          <div>Page Views: {point.pageViews}</div>
                          <div>Unique Visitors: {point.uniqueVisitors}</div>
                          <div>Active Portal Users: {point.activeUsers}</div>
                          <div>Logins: {point.logins}</div>
                        </div>
                      }
                    >
                      <div className="wa-bar-col">
                        <div className="wa-bar-pair">
                          <div className="wa-bar views" style={{ height: `${viewsHeight}%` }} />
                          <div className="wa-bar visitors" style={{ height: `${visitorsHeight}%` }} />
                        </div>
                        <span className="wa-bar-label">
                          {showLabel ? dayjs(point.date).format('M/D') : ''}
                        </span>
                      </div>
                    </Tooltip>
                  );
                })}
              </div>
            </Card>

            {/* Role Breakdown + Device Split */}
            <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
              <Col xs={24} lg={14}>
                <Card className="wa-card" title="Portal Activity by Role">
                  {data.roleBreakdown.length === 0 ? (
                    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No logged-in portal activity recorded in this period." />
                  ) : (
                    <Table
                      size="small"
                      pagination={false}
                      rowKey="role"
                      dataSource={data.roleBreakdown}
                      columns={[
                        {
                          title: 'Role',
                          dataIndex: 'role',
                          render: (role: string) => (
                            <Tag color={ROLE_COLORS[role] || 'default'} style={{ fontWeight: 600 }}>
                              {role}
                            </Tag>
                          ),
                        },
                        {
                          title: 'Active Users',
                          dataIndex: 'activeUsers',
                          align: 'right',
                        },
                        {
                          title: 'Total Logins',
                          dataIndex: 'logins',
                          align: 'right',
                        },
                      ]}
                    />
                  )}
                </Card>
              </Col>

              <Col xs={24} lg={10}>
                <Card className="wa-card" title="Devices">
                  {data.deviceBreakdown.length === 0 ? (
                    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No device data recorded yet." />
                  ) : (
                    <Space direction="vertical" style={{ width: '100%' }} size="middle">
                      {data.deviceBreakdown.map((item) => (
                        <div key={item.device}>
                          <div className="wa-device-row">
                            <Space size={6}>
                              {getDeviceIcon(item.device)}
                              <Text strong>{item.device}</Text>
                            </Space>
                            <Text type="secondary">
                              {item.count} ({item.percentage}%)
                            </Text>
                          </div>
                          <Progress
                            percent={item.percentage}
                            showInfo={false}
                            strokeColor={item.device === 'MOBILE' ? '#16a34a' : item.device === 'TABLET' ? '#d97706' : '#0a2240'}
                          />
                        </div>
                      ))}
                    </Space>
                  )}
                </Card>
              </Col>
            </Row>

            {/* Top Pages + Referrers + Key Events */}
            <Row gutter={[16, 16]}>
              <Col xs={24} lg={10}>
                <Card className="wa-card" title="Top Pages & Routes">
                  {data.topPages.length === 0 ? (
                    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No page views yet." />
                  ) : (
                    <Table
                      size="small"
                      pagination={false}
                      rowKey="path"
                      dataSource={data.topPages}
                      columns={[
                        {
                          title: 'Page',
                          dataIndex: 'path',
                          render: (path: string) => <Text strong>{formatPageLabel(path)}</Text>,
                        },
                        {
                          title: 'Views',
                          dataIndex: 'views',
                          align: 'right',
                        },
                      ]}
                    />
                  )}
                </Card>
              </Col>

              <Col xs={24} lg={7}>
                <Card
                  className="wa-card"
                  title={
                    <Space size={6}>
                      <GlobalOutlined />
                      <span>Traffic Sources</span>
                    </Space>
                  }
                >
                  {data.topReferrers.length === 0 ? (
                    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Direct traffic only so far." />
                  ) : (
                    <Table
                      size="small"
                      pagination={false}
                      rowKey="referrer"
                      dataSource={data.topReferrers}
                      columns={[
                        { title: 'Referrer', dataIndex: 'referrer' },
                        { title: 'Visitors', dataIndex: 'visitors', align: 'right' },
                      ]}
                    />
                  )}
                </Card>
              </Col>

              <Col xs={24} lg={7}>
                <Card
                  className="wa-card"
                  title={
                    <Space size={6}>
                      <ThunderboltOutlined style={{ color: '#d97706' }} />
                      <span>Key Interactions</span>
                    </Space>
                  }
                >
                  {data.events.length === 0 ? (
                    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No custom interaction events yet." />
                  ) : (
                    <Table
                      size="small"
                      pagination={false}
                      rowKey="event"
                      dataSource={data.events}
                      columns={[
                        {
                          title: 'Event',
                          dataIndex: 'event',
                          render: (e: string) => <Text strong>{formatEventLabel(e)}</Text>,
                        },
                        { title: 'Count', dataIndex: 'count', align: 'right' },
                      ]}
                    />
                  )}
                </Card>
              </Col>
            </Row>
          </>
        )}
      </Spin>
    </div>
  );
};
