import React, { useMemo } from 'react';
import StatCard from '../../modules/loss-prevention/components/common/StatCard';
import '../../modules/loss-prevention/lossPrevention.css';
import './KpiCard2.css';

const SUPPORTED_VARIANTS = ['blue', 'green', 'purple', 'amber', 'gray', 'rose'];

const BADGE_VARIANT_MAP = {
  success: 'green',
  warning: 'amber',
  danger: 'rose',
  info: 'blue',
  purple: 'purple',
};

const DEFAULT_TITLE_VARIANT_MAP = {
  'stores reported': 'gray',
  'total dpos sale': 'gray',
  'total sap stock': 'gray',
  'total tags': 'gray',
  'total expected qty': 'gray',
  'total void qty': 'gray',
  'counted today': 'green',
  'total rfid scanned': 'green',
  'average encoding / hour': 'green',
  'avg duration': 'blue',
  'peak encoding hour': 'blue',
  'longest audit': 'amber',
  'peak hour volume': 'amber',
  'in progress': 'purple',
  'tags encoded': 'purple',
  'rfid sales share': 'purple',
};

/**
 * Resolves a pastel StatCard variant from an explicit variant, legacy badgeVariant,
 * semantic card title, or a deterministic title hash.
 */
function resolveCardVariant(variant, badgeVariant, title) {
  if (typeof variant === 'string') {
    const normalizedVariant = variant.trim().toLowerCase();
    if (SUPPORTED_VARIANTS.includes(normalizedVariant)) {
      return normalizedVariant;
    }
  }

  if (typeof badgeVariant === 'string') {
    const normalizedBadge = badgeVariant.trim().toLowerCase();
    if (BADGE_VARIANT_MAP[normalizedBadge]) {
      return BADGE_VARIANT_MAP[normalizedBadge];
    }
    if (SUPPORTED_VARIANTS.includes(normalizedBadge)) {
      return normalizedBadge;
    }
  }

  const normalizedTitle = typeof title === 'string' ? title.trim().toLowerCase() : '';
  if (normalizedTitle && DEFAULT_TITLE_VARIANT_MAP[normalizedTitle]) {
    return DEFAULT_TITLE_VARIANT_MAP[normalizedTitle];
  }
  if (!normalizedTitle) {
    return 'blue';
  }

  let hash = 0;
  for (let i = 0; i < normalizedTitle.length; i += 1) {
    hash = (hash * 31 + normalizedTitle.charCodeAt(i)) >>> 0;
  }
  return SUPPORTED_VARIANTS[hash % SUPPORTED_VARIANTS.length];
}

/**
 * Shared dashboard KPI card delegating visual presentation to Overview's compact StatCard.
 */
export default function KpiCard2({
  title,
  value,
  badgeVariant = 'default',
  icon,
  variant,
  iconSize = 36,
  loading = false,
  shimmer = false,
  className = '',
}) {
  const resolvedVariant = useMemo(
    () => resolveCardVariant(variant, badgeVariant, title),
    [variant, badgeVariant, title]
  );

  const tooltipText = typeof title === 'string' ? title : undefined;

  return (
    <div className="lp-module-root vmm-kpi2-host" title={tooltipText}>
      <StatCard
        title={title}
        value={value}
        icon={icon}
        iconSize={iconSize}
        variant={resolvedVariant}
        loading={loading}
        shimmer={shimmer}
        className={className}
        compact
      />
    </div>
  );
}
