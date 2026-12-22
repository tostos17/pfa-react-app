import React, { useEffect, useMemo, useState } from 'react';
import {
  Drawer,
  Form,
  Select,
  DatePicker,
  InputNumber,
  Input,
  Button,
  Space,
  Alert,
  Row,
  Col,
  Typography,
  Switch,
  message,
} from 'antd';
import { ThunderboltOutlined, CalculatorOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { apiClient } from '../../config/axios';
import { extractBackendError } from '../../config/errorExtractor';
import { getAuthUser } from '../../utils/authSession';
import type { EligiblePhysicalPlayer, PhysicalRecordDto } from './types';

const { Text } = Typography;

interface RecordMeasurementDrawerProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  editingRecord?: PhysicalRecordDto | null;
  lockedPlayer?: { id: number | string; name: string } | null;
  eligiblePlayers?: EligiblePhysicalPlayer[];
  loadingPlayers?: boolean;
}

export const RecordMeasurementDrawer: React.FC<RecordMeasurementDrawerProps> = ({
  open,
  onClose,
  onSuccess,
  editingRecord = null,
  lockedPlayer = null,
  eligiblePlayers = [],
  loadingPlayers = false,
}) => {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [showSprintCalc, setShowSprintCalc] = useState(false);
  const [sprintDistanceM, setSprintDistanceM] = useState<number | null>(30);
  const [sprintTimeSec, setSprintTimeSec] = useState<number | null>(null);

  const currentUser = useMemo(() => getAuthUser(), []);

  useEffect(() => {
    if (!open) return;
    setShowSprintCalc(false);
    setSprintDistanceM(30);
    setSprintTimeSec(null);

    if (editingRecord) {
      form.setFieldsValue({
        playerId: editingRecord.playerDbId ?? editingRecord.playerId,
        recordedDate: dayjs(editingRecord.recordedDate),
        recordedByName: editingRecord.recordedByName,
        weightKg: editingRecord.weightKg ?? undefined,
        heightCm: editingRecord.heightCm ?? undefined,
        speedKmh: editingRecord.speedKmh ?? undefined,
        notes: editingRecord.notes ?? '',
      });
    } else {
      form.resetFields();
      form.setFieldsValue({
        playerId: lockedPlayer ? lockedPlayer.id : undefined,
        recordedDate: dayjs(),
        recordedByName: currentUser?.fullName || currentUser?.username || '',
      });
    }
  }, [open, editingRecord, lockedPlayer, form, currentUser]);

  const computedSprintKmh = useMemo(() => {
    if (!sprintDistanceM || !sprintTimeSec || sprintDistanceM <= 0 || sprintTimeSec <= 0) return null;
    const kmh = (sprintDistanceM / sprintTimeSec) * 3.6;
    if (!Number.isFinite(kmh) || kmh <= 0 || kmh > 50) return null;
    return Math.round(kmh * 100) / 100;
  }, [sprintDistanceM, sprintTimeSec]);

  const applySprintCalc = () => {
    if (computedSprintKmh === null) {
      message.warning('Enter a valid sprint distance (m) and time (s) that yields 0–50 km/h.');
      return;
    }
    form.setFieldValue('speedKmh', computedSprintKmh);
    const existingNotes: string = form.getFieldValue('notes') || '';
    const sprintTag = `${sprintDistanceM}m sprint: ${sprintTimeSec}s`;
    if (!existingNotes.trim()) {
      form.setFieldValue('notes', sprintTag);
    } else if (!existingNotes.includes('sprint:')) {
      form.setFieldValue('notes', `${existingNotes.trim()} | ${sprintTag}`);
    }
    message.success(`Applied speed: ${computedSprintKmh} km/h`);
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const hasWeight = values.weightKg !== undefined && values.weightKg !== null && values.weightKg !== '';
      const hasHeight = values.heightCm !== undefined && values.heightCm !== null && values.heightCm !== '';
      const hasSpeed = values.speedKmh !== undefined && values.speedKmh !== null && values.speedKmh !== '';

      if (!hasWeight && !hasHeight && !hasSpeed) {
        message.error('Please enter at least one measurement: Weight, Height, or Speed.');
        return;
      }

      setSubmitting(true);
      const payload = {
        playerId: lockedPlayer ? lockedPlayer.id : values.playerId,
        recordedDate: values.recordedDate.format('YYYY-MM-DD'),
        recordedByName: values.recordedByName?.trim() || undefined,
        weightKg: hasWeight ? Number(values.weightKg) : null,
        heightCm: hasHeight ? Number(values.heightCm) : null,
        speedKmh: hasSpeed ? Number(values.speedKmh) : null,
        notes: values.notes?.trim() || null,
      };

      if (editingRecord) {
        await apiClient.put(`/physical-metrics/${editingRecord.id}`, payload);
        message.success('Physical measurement updated.');
      } else {
        await apiClient.post('/physical-metrics', payload);
        message.success('Physical measurement recorded.');
      }
      onSuccess();
    } catch (err: any) {
      if (err?.errorFields) return;
      message.error(extractBackendError(err).message || 'Failed to save physical measurement.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Drawer
      title={
        editingRecord
          ? `Edit Measurement — ${editingRecord.playerName}`
          : lockedPlayer
          ? `Record Measurement — ${lockedPlayer.name}`
          : 'Record Physical Measurement'
      }
      open={open}
      onClose={onClose}
      width={500}
      destroyOnClose
      extra={
        <Space>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="primary" loading={submitting} onClick={handleSubmit}>
            {editingRecord ? 'Save Changes' : 'Save Record'}
          </Button>
        </Space>
      }
    >
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message="Flexible Periodic Entry"
        description="Fill in only the measurement(s) taken today — weight, height, and speed can be recorded independently on different days or together."
      />

      <Form form={form} layout="vertical">
        {!lockedPlayer && !editingRecord && (
          <Form.Item
            name="playerId"
            label="Player"
            rules={[{ required: true, message: 'Please select a player' }]}
          >
            <Select
              showSearch
              loading={loadingPlayers}
              placeholder={loadingPlayers ? 'Loading players...' : 'Search and select a player'}
              optionFilterProp="label"
              filterOption={(input, option) =>
                String(option?.label ?? '').toLowerCase().includes(input.toLowerCase())
              }
              notFoundContent={
                loadingPlayers ? 'Loading players...' : 'No active players found for this centre'
              }
              options={eligiblePlayers.map((p) => ({
                value: p.id,
                label: `${p.fullName} (${p.category}${p.centreName ? ` • ${p.centreName}` : ''})`,
              }))}
            />
          </Form.Item>
        )}

        <Row gutter={12}>
          <Col xs={24} sm={12}>
            <Form.Item
              name="recordedDate"
              label="Measurement Date"
              rules={[{ required: true, message: 'Date is required' }]}
            >
              <DatePicker style={{ width: '100%' }} format="YYYY-MM-DD" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="recordedByName" label="Recorded By">
              <Input placeholder="Coach / Staff name" />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={12}>
          <Col xs={24} sm={8}>
            <Form.Item
              name="weightKg"
              label="Weight (kg)"
              tooltip="Optional — leave blank if not measured today"
            >
              <InputNumber
                style={{ width: '100%' }}
                min={1}
                max={250}
                step={0.1}
                precision={2}
                placeholder="e.g. 48.5"
              />
            </Form.Item>
          </Col>
          <Col xs={24} sm={8}>
            <Form.Item
              name="heightCm"
              label="Height (cm)"
              tooltip="Optional — leave blank if not measured today"
            >
              <InputNumber
                style={{ width: '100%' }}
                min={40}
                max={260}
                step={0.5}
                precision={2}
                placeholder="e.g. 156.0"
              />
            </Form.Item>
          </Col>
          <Col xs={24} sm={8}>
            <Form.Item
              name="speedKmh"
              label="Speed (km/h)"
              tooltip="Optional — top/sprint speed in km/h"
            >
              <InputNumber
                style={{ width: '100%' }}
                min={1}
                max={50}
                step={0.1}
                precision={2}
                placeholder="e.g. 24.8"
              />
            </Form.Item>
          </Col>
        </Row>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <Space size={6}>
            <CalculatorOutlined style={{ color: '#ea580c' }} />
            <Text style={{ fontSize: 12.5 }}>Calculate speed from stopwatch sprint time?</Text>
          </Space>
          <Switch size="small" checked={showSprintCalc} onChange={setShowSprintCalc} />
        </div>

        {showSprintCalc && (
          <div className="sprint-calc-box">
            <Row gutter={8} align="bottom">
              <Col span={8}>
                <Text type="secondary" style={{ fontSize: 11, display: 'block', marginBottom: 4 }}>
                  Distance (m)
                </Text>
                <InputNumber
                  style={{ width: '100%' }}
                  size="small"
                  min={5}
                  max={200}
                  value={sprintDistanceM}
                  onChange={(v) => setSprintDistanceM(v)}
                  placeholder="30"
                />
              </Col>
              <Col span={8}>
                <Text type="secondary" style={{ fontSize: 11, display: 'block', marginBottom: 4 }}>
                  Time (sec)
                </Text>
                <InputNumber
                  style={{ width: '100%' }}
                  size="small"
                  min={0.5}
                  max={60}
                  step={0.01}
                  precision={2}
                  value={sprintTimeSec}
                  onChange={(v) => setSprintTimeSec(v)}
                  placeholder="4.50"
                />
              </Col>
              <Col span={8}>
                <Button
                  size="small"
                  type="primary"
                  block
                  icon={<ThunderboltOutlined />}
                  disabled={computedSprintKmh === null}
                  onClick={applySprintCalc}
                >
                  {computedSprintKmh !== null ? `Use ${computedSprintKmh}` : 'Apply'}
                </Button>
              </Col>
            </Row>
            <Text type="secondary" style={{ fontSize: 11, display: 'block', marginTop: 6 }}>
              Formula: (Distance ÷ Time) × 3.6 = Speed in km/h
            </Text>
          </div>
        )}

        <Form.Item name="notes" label="Notes / Test Conditions">
          <Input.TextArea
            rows={3}
            placeholder="e.g. Morning weigh-in, 30m sprint on grass pitch, bare-foot height check..."
          />
        </Form.Item>
      </Form>
    </Drawer>
  );
};
