import React from 'react';
import { AlertTriangle, Check, ChevronRight, Store } from 'lucide-react';
import MobileRecordSort from '../../../components/common/MobileRecordSort';
import { formatIn } from './overviewHelpers';

const percent = value => value == null ? null : `${value.toFixed(1)}%`;

export default function MobileScorecard({
  rows, permissions, warehouseOnly, sortConfig, onSort, onJump, onReasons, highlightedStore,
}) {
  const fields = [
    { key: 'store', label: 'Store' },
    { key: 'status', label: 'Status' },
    !warehouseOnly && { key: 'score', label: 'Score' },
    permissions.live_stock && { key: 'coverage', label: 'Coverage' },
    permissions.sale && { key: 'checkout', label: 'Checkout' },
    permissions.store_validation && { key: 'validation', label: 'Validation pending' },
    (permissions.void || permissions.return) && { key: 'voidReturn', label: 'Void / return' },
    warehouseOnly && permissions.dc_validation && { key: 'dcProcessed', label: 'Processed HUs' },
    permissions.dc_validation && { key: 'dcUnprocessed', label: 'Unprocessed HUs' },
    warehouseOnly && permissions.dc_validation && { key: 'dcArticles', label: 'Processed articles' },
    permissions.cycle_count && { key: 'cycleCount', label: 'Cycle count' },
  ].filter(Boolean);

  return (
    <div className="vmm-record-list">
      <MobileRecordSort fields={fields} active={sortConfig.key} direction={sortConfig.dir} onSort={onSort} />
      {!rows.length && <p className="vmm-record-empty">No store records available yet.</p>}
      {rows.map(row => {
        const covTier = row.coveragePct == null ? 'neutral' : row.coverageTier || 'neutral';
        const chkTier = row.checkoutPct == null ? 'neutral' : row.checkoutPct < 50 ? 'red' : row.checkoutPct < 80 ? 'amber' : 'green';
        const valTier = !row.hasStoreValidation ? 'neutral' : row.huWrong > 0 ? 'red' : row.validationPending > 0 ? 'amber' : 'green';
        const voidTier = !row.hasVoid ? 'neutral' : row.voidPending > 0 ? 'amber' : 'green';
        const retTier = !row.hasReturn ? 'neutral' : row.returnPending > 0 ? 'amber' : 'green';
        const dcUnpTier = !row.hasDcValidation ? 'neutral' : row.dcUnprocessed > 0 ? 'amber' : 'green';

        const metrics = [
          !warehouseOnly && ['Score', row.score == null ? null : `${row.score}/100`, null, row.score == null ? 'neutral' : 'blue'],
          permissions.live_stock && ['Coverage', percent(row.coveragePct), 'live_stock', covTier],
          permissions.sale && ['Checkout', percent(row.checkoutPct), 'sale', chkTier],
          permissions.store_validation && ['Val. Pending', row.hasStoreValidation ? formatIn(row.validationPending) : null, 'store_validation', valTier],
          permissions.void && ['Void Pending', row.hasVoid ? formatIn(row.voidPending) : null, 'void', voidTier],
          permissions.return && ['Return Pending', row.hasReturn ? formatIn(row.returnPending) : null, 'return', retTier],
          warehouseOnly && permissions.dc_validation && ['Processed HUs', row.hasDcValidation ? formatIn(row.dcProcessed) : null, 'dc_validation', 'blue'],
          permissions.dc_validation && ['DC Unproc.', row.hasDcValidation ? formatIn(row.dcUnprocessed) : null, 'dc_validation', dcUnpTier],
          warehouseOnly && permissions.dc_validation && ['Articles', row.hasDcValidation ? formatIn(row.dcProcessedArticleQty) : null, null, 'neutral'],
          permissions.cycle_count && ['Cycle Count', row.hasCycleCount ? row.lastCycleCount : null, 'cycle_count', 'neutral'],
        ].filter(Boolean);

        const firstSection = metrics.find(([, value, section]) => section && value != null)?.[2];
        const primary = row.reasons[0];
        const extra = row.reasons.filter(reason => reason !== primary && reason.severity !== 'green').length;
        const primaryText = primary
          ? (primary.severity === 'green' && primary.text === 'All tracked RFID metrics within target thresholds'
            ? 'All metrics within target'
            : primary.text)
          : '';
        const name = row.storeName || row.storeCode;
        const showCode = !name.toUpperCase().startsWith(row.storeCode);

        return (
          <article key={row.storeCode} className={`vmm-record ${highlightedStore === row.storeCode ? 'is-updated' : ''}`}>
            <div className="vmm-record-heading">
              <button className="vmm-record-store" type="button" disabled={!firstSection}
                onClick={event => onJump(event, firstSection, row.storeCode)}>
                <span className="vmm-record-store-icon" aria-hidden="true">
                  <Store size={15} />
                </span>
                <span className="vmm-record-store-text">
                  {showCode && <small>{row.storeCode}</small>}
                  <span className="vmm-record-store-name">{name}</span>
                </span>
              </button>
              <button type="button" className={`vmm-ov-status-pill vmm-ov-status-pill--${row.statusTier}`}
                disabled={!primary} onClick={() => onReasons(row)}>
                {row.statusLabel}{primary && <ChevronRight size={13} />}
              </button>
            </div>
            <div className="vmm-record-metrics">
              {metrics.map(([label, value, section, tier]) => (
                <button key={label} type="button" disabled={!section || value == null}
                  className={`vmm-metric-tile vmm-metric-tile--${tier}${label === 'Cycle Count' ? ' wide' : ''}`}
                  onClick={event => onJump(event, section, row.storeCode)}>
                  <span>{label}</span>
                  <strong>{value ?? '—'}</strong>
                </button>
              ))}
            </div>
            {primary && (
              <button type="button"
                className={`vmm-record-reason vmm-record-reason--${primary.severity}`}
                onClick={() => onReasons(row)}>
                <span className="vmm-record-reason-icon" aria-hidden="true">
                  {primary.severity === 'green' ? <Check size={12} strokeWidth={2.75} /> : <AlertTriangle size={12} strokeWidth={2.4} />}
                </span>
                <span className="vmm-record-reason-text">{primaryText}</span>
                <span className="vmm-record-reason-end">
                  {extra > 0 && <b>+{extra}</b>}
                  <ChevronRight size={14} />
                </span>
              </button>
            )}
          </article>
        );
      })}
    </div>
  );
}
