import React, { useEffect, useState } from 'react';
import { Modal, Button, Spin, Alert, Space, Divider, Tag, Avatar, message } from 'antd';
import { PrinterOutlined, UserOutlined, CheckCircleOutlined, CloseCircleOutlined } from '@ant-design/icons';
import { extractBackendError } from '../../config/errorExtractor';
import {
  fetchConsentFormById,
  fetchConsentFormByPlayer,
  openConsentFormPrintWindow,
  type ConsentFormDetailDto,
} from './consentFormApi';
import './ParentOnboarding.scss';

interface ConsentFormModalProps {
  visible: boolean;
  formId?: number | null;
  playerId?: string | number | null;
  onClose: () => void;
}

interface ConsentFormFetchState {
  key: string | null;
  data: ConsentFormDetailDto | null;
  errorMessage: string | null;
  notFound: boolean;
}

export const ConsentFormModal: React.FC<ConsentFormModalProps> = ({
  visible,
  formId,
  playerId,
  onClose,
}) => {
  const hasFormId = formId !== undefined && formId !== null;
  const hasPlayerId =
    playerId !== undefined && playerId !== null && String(playerId).trim() !== '';
  const requestKey = visible
    ? hasFormId
      ? `id:${formId}`
      : hasPlayerId
        ? `player:${String(playerId).trim()}`
        : null
    : null;

  const [fetchState, setFetchState] = useState<ConsentFormFetchState>({
    key: null,
    data: null,
    errorMessage: null,
    notFound: false,
  });

  useEffect(() => {
    if (!requestKey) {
      return;
    }

    let cancelled = false;
    const request = hasFormId
      ? fetchConsentFormById(formId as number)
      : fetchConsentFormByPlayer(playerId as string | number);

    request
      .then((detail) => {
        if (!cancelled) {
          setFetchState({
            key: requestKey,
            data: detail,
            errorMessage: null,
            notFound: false,
          });
        }
      })
      .catch((err) => {
        if (cancelled) return;
        const extracted = extractBackendError(err);
        if (extracted.code === 404) {
          setFetchState({
            key: requestKey,
            data: null,
            errorMessage:
              extracted.message ||
              'No consent form has been generated for this child yet. Consent forms are created automatically when a parent registers a child via the Parent Portal.',
            notFound: true,
          });
        } else {
          setFetchState({
            key: requestKey,
            data: null,
            errorMessage: extracted.message,
            notFound: false,
          });
          message.error(extracted.message);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [requestKey, hasFormId, formId, playerId]);

  const loading = Boolean(requestKey) && fetchState.key !== requestKey;
  const data = fetchState.key === requestKey ? fetchState.data : null;
  const errorMessage = fetchState.key === requestKey ? fetchState.errorMessage : null;
  const notFound = fetchState.key === requestKey ? fetchState.notFound : false;

  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '—';
    try {
      const parsed = new Date(dateStr);
      if (isNaN(parsed.getTime())) return dateStr;
      return parsed.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  const renderMediaConsent = (mediaConsent: boolean | null) => {
    if (mediaConsent === true) {
      return (
        <Tag color="green" icon={<CheckCircleOutlined />}>
          Yes — Permission Granted
        </Tag>
      );
    }
    if (mediaConsent === false) {
      return (
        <Tag color="volcano" icon={<CloseCircleOutlined />}>
          No — Permission Declined
        </Tag>
      );
    }
    return <Tag>Not Selected (Tick Yes / No on Hardcopy)</Tag>;
  };

  const handlePrint = () => {
    if (!data) return;
    openConsentFormPrintWindow({ formId: data.id });
  };

  const child = data?.child;
  const parent = data?.parent;

  const profileSummary = child?.profile
    ? [
        child.profile.category ? `Category: ${child.profile.category}` : null,
        child.profile.dominantFoot ? `Foot: ${child.profile.dominantFoot}` : null,
        child.profile.position ? `Position: ${child.profile.position}` : null,
      ]
        .filter(Boolean)
        .join(' • ') || '—'
    : '—';

  const originSummary = child
    ? [child.stateOfOrigin, child.country].filter((p) => Boolean(p && p.trim())).join(', ') || '—'
    : '—';

  const childContact = child
    ? [child.phone, child.email].filter((p) => Boolean(p && p.trim())).join(' / ') || '—'
    : '—';

  const childRows: { label: string; value: string }[] = child
    ? [
        { label: 'Full Name', value: child.fullName || '—' },
        {
          label: 'Date of Birth / Age',
          value: `${formatDate(child.dateOfBirth)}${child.age ? ` (${child.age})` : ''}`,
        },
        { label: 'Training Centre', value: child.centre?.name || '—' },
        { label: 'Registration Date', value: formatDate(child.registrationDate) },
        { label: 'Player Account ID', value: child.accountId || child.playerId || '—' },
        { label: 'State / Country', value: originSummary },
        { label: 'Phone / Email', value: childContact },
        { label: 'Football Profile', value: profileSummary },
        { label: 'Residential Address', value: child.address || parent?.address || '—' },
      ]
    : [];

  const parentRows: { label: string; value: string }[] = parent
    ? [
        { label: 'Full Name', value: parent.fullName || '—' },
        { label: 'Relationship to Child', value: parent.relationship || '—' },
        { label: 'Phone Number', value: parent.phone || '—' },
        { label: 'Email Address', value: parent.email || '—' },
        { label: 'Occupation', value: parent.occupation || '—' },
        { label: 'Portal Username', value: parent.username || '—' },
        { label: 'Residential Address', value: parent.address || '—' },
      ]
    : [];

  return (
    <Modal
      title="Parental Consent & Child Registration Form"
      open={visible}
      onCancel={onClose}
      width={780}
      destroyOnClose
      footer={
        <Space className="no-print">
          <Button onClick={onClose}>Close</Button>
          <Button
            type="primary"
            icon={<PrinterOutlined />}
            onClick={handlePrint}
            disabled={!data}
          >
            Print A4 Form
          </Button>
        </Space>
      }
    >
      {loading ? (
        <div style={{ textAlign: 'center', padding: '60px 0' }}>
          <Spin size="large" tip="Loading consent form data..." />
        </div>
      ) : !data || !child || !parent ? (
        <Alert
          type={notFound ? 'info' : 'warning'}
          message={notFound ? 'Consent Form Not Found' : 'Unable to Load Consent Form'}
          description={errorMessage || 'No consent form data available.'}
          showIcon
        />
      ) : (
        <div className="consent-form-print-area">
          {/* Header */}
          <div className="consent-header">
            <h2>Parental Consent &amp; Child Registration Form</h2>
            <p>
              Pioneers Football Academy &nbsp;|&nbsp; Ref: <strong>{data.referenceNumber}</strong>
              &nbsp;|&nbsp; Generated: {formatDate(data.generatedAt)}
            </p>
          </div>

          {/* Section 1: Child Details */}
          <div className="consent-section">
            <h3 className="consent-section-title">1. Child / Player Details</h3>
            <div className="consent-child-header">
              <div className="consent-data-grid" style={{ flex: 1, marginBottom: 0 }}>
                {childRows.map((row) => (
                  <React.Fragment key={row.label}>
                    <div className="data-label">{row.label}</div>
                    <div className="data-value">{row.value}</div>
                  </React.Fragment>
                ))}
              </div>
              <div className="consent-passport-wrap">
                <Avatar
                  shape="square"
                  size={104}
                  src={child.passportUrl || undefined}
                  icon={<UserOutlined />}
                  className="consent-passport-avatar"
                />
              </div>
            </div>

            <Alert
              style={{ marginTop: 12 }}
              type={child.healthy ? 'success' : 'error'}
              showIcon
              message={
                child.healthy
                  ? 'Medical / Health Declaration: Healthy — No declared medical concerns'
                  : `Medical / Health Declaration: Medical concern declared — ${
                      child.healthConcernDescription || 'Details not provided'
                    }`
              }
            />
          </div>

          {/* Section 2: Parent Details */}
          <div className="consent-section">
            <h3 className="consent-section-title">2. Parent / Guardian Details</h3>
            <div className="consent-data-grid">
              {parentRows.map((row) => (
                <React.Fragment key={row.label}>
                  <div className="data-label">{row.label}</div>
                  <div className="data-value">{row.value}</div>
                </React.Fragment>
              ))}
            </div>
          </div>

          <Divider style={{ borderColor: '#d9d9d9', margin: '18px 0' }} />

          {/* Section 3: Consent statement */}
          <div className="consent-declaration">
            <h3>3. Parental Consent &amp; Declaration</h3>
            <p className="consent-lead-line">
              I, <strong>{parent.fullName}</strong>, as the{' '}
              <strong>{parent.relationship || 'Parent / Guardian'}</strong> of{' '}
              <strong>{child.fullName}</strong>, hereby declare and confirm:
            </p>
            <blockquote>{data.consent.statement}</blockquote>
            <div className="consent-media-row">
              <span>Photography / Video Permission:</span>
              {renderMediaConsent(data.consent.mediaConsent)}
            </div>
          </div>

          {/* Signature lines */}
          <div className="consent-signature">
            <div className="sig-line">
              <div className="sig-prefill">{data.signatureSection.parentFullName}</div>
              <div>{data.signatureSection.parentSignatureLabel}</div>
            </div>
            <div className="sig-line">
              <div className="sig-prefill">&nbsp;</div>
              <div>{data.signatureSection.dateLabel} (DD / MM / YYYY)</div>
            </div>
          </div>
          <div className="consent-signature" style={{ marginTop: 20, paddingTop: 12 }}>
            <div className="sig-line">
              <div className="sig-prefill">&nbsp;</div>
              <div>{data.signatureSection.officialSignatureLabel}</div>
            </div>
            <div className="sig-line">
              <div className="sig-prefill">&nbsp;</div>
              <div>{data.signatureSection.officialDateLabel} (DD / MM / YYYY)</div>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
};
