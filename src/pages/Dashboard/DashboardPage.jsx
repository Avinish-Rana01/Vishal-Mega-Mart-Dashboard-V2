import React, { Suspense, startTransition, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { beginTabDrag } from './dashboardTabDrag';
import AppLayout from '../../components/layout/AppLayout';
import { ChevronLeft, ChevronRight, ListFilter, Pin, PinOff } from 'lucide-react';
import useMobileViewport from '../../hooks/useMobileViewport';
import WorkInProgress from '../../components/common/WorkInProgress';
import DashboardShimmer from '../../components/common/DashboardShimmer';
import { useAuth } from '../../context/AuthContext';
import { liveStockSocket } from '../../services/liveStockSocket';
import { getDashboardReturnPoint, clearDashboardReturnPoint, getDashboardScrollContainer } from '../../utils/dashboardNavigationMemory';
import OverviewSection from './sections/OverviewSection';
import LiveStockSection from './sections/LiveStockSection';
import CycleCountSection from './sections/CycleCountSection';
import StoreValidationSection from './sections/StoreValidationSection';
import SaleDashboardSection from './sections/SaleDashboardSection';
import VoidDashboardSection from './sections/VoidDashboardSection';
import ReturnDashboardSection from './sections/ReturnDashboardSection';
import DcValidationSection from './sections/DcValidationSection';
import DcEncodingSection from './sections/DcEncodingSection';
import TagManagementSection from './sections/TagManagementSection';
import VendorDiscrepancySection from './sections/VendorDiscrepancySection';

const LossPreventionModule = React.lazy(() => import('../../modules/loss-prevention/LossPreventionModule'));

import './Dashboard-core.css'; // Core layout styles (decoupled)
import './Dashboard.css'; // V2 specific layout overrides

const SECTION_COMPONENTS = {
  live_stock: LiveStockSection,
  cycle_count: CycleCountSection,
  store_validation: StoreValidationSection,
  sale: SaleDashboardSection,
  void: VoidDashboardSection,
  return: ReturnDashboardSection,
  dc_validation: DcValidationSection,
  dc_encoding: DcEncodingSection,
  tag_management: TagManagementSection,
  vendor_discrepancy: VendorDiscrepancySection,
};

// Keep expensive section renders independent of tab bar interactions and live badges.
const DashboardTabContent = React.memo(function DashboardTabContent({ tab, hasSection, onJumpToSection }) {
  if (tab.isOverview) {
    return (
      <div id="section-overview" className="vmm-dashboard-stack">
        <OverviewSection onJumpToSection={onJumpToSection} />
      </div>
    );
  }
  if (tab.isLossPrevention) {
    return (
      <div id="section-loss-prevention" className="vmm-dashboard-stack">
        <Suspense fallback={<DashboardShimmer title={tab.label} />}>
          <LossPreventionModule />
        </Suspense>
      </div>
    );
  }
  if (tab.sections.length === 0) {
    return (
      <div className="vmm-dash-empty-tab">
        <WorkInProgress title={tab.placeholderTitle} message={tab.placeholderMessage} />
      </div>
    );
  }
  return tab.sections.filter(hasSection).map((sectionKey) => {
    const SectionComponent = SECTION_COMPONENTS[sectionKey];
    return (
      <div key={sectionKey} id={`section-${sectionKey}`} className="vmm-dashboard-stack">
        <SectionComponent />
      </div>
    );
  });
});

const OVERVIEW_SECTIONS = [
  'live_stock',
  'cycle_count',
  'store_validation',
  'sale',
  'void',
  'return',
  'dc_validation',
  'dc_encoding',
];

// Crisp 15x15 monochrome favicons per tab (inherits tab color: grey idle, blue active)
const TAB_FAVICONS = {
  overview: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="3" width="8" height="8" rx="2" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="2" />
      <rect x="13" y="3" width="8" height="8" rx="2" fill="currentColor" fillOpacity="0.08" stroke="currentColor" strokeWidth="2" />
      <rect x="3" y="13" width="8" height="8" rx="2" fill="currentColor" fillOpacity="0.08" stroke="currentColor" strokeWidth="2" />
      <rect x="13" y="13" width="8" height="8" rx="2" stroke="currentColor" strokeWidth="2" />
    </svg>
  ),
  stock_cycle: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 2.5L20.5 7.2v9.6L12 21.5l-8.5-4.7V7.2L12 2.5z"
        fill="currentColor"
        fillOpacity="0.12"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M3.5 7.2L12 12l8.5-4.8M12 12v9.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M7.8 4.8l8.4 4.7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  ),
  sales_checkout: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6.5 6.5h14l-1.5 7.8a1.8 1.8 0 0 1-1.8 1.5H9.3a1.8 1.8 0 0 1-1.8-1.5L6.5 6.5z"
        fill="currentColor"
        fillOpacity="0.14"
      />
      <path
        d="M3 3.5h2.4l2.1 10.8a1.8 1.8 0 0 0 1.8 1.5h7.9a1.8 1.8 0 0 0 1.8-1.5L20.5 6.5H6.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="9.8" cy="20" r="1.6" fill="currentColor" />
      <circle cx="17.2" cy="20" r="1.6" fill="currentColor" />
    </svg>
  ),
  validation_void_return: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 2.5l7.5 3.2v5.8c0 5-3.2 8.9-7.5 10.2-4.3-1.3-7.5-5.2-7.5-10.2V5.7L12 2.5z"
        fill="currentColor"
        fillOpacity="0.12"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M8.8 12.2l2.2 2.2 4.4-4.4"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  dc_encoding: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M11.6 3.5H4.8A1.8 1.8 0 0 0 3 5.3v6.8c0 .5.2 1 .5 1.3l7.9 7.9a1.8 1.8 0 0 0 2.6 0l6.6-6.6a1.8 1.8 0 0 0 0-2.6l-7.7-8.1a1.8 1.8 0 0 0-1.3-.5z"
        fill="currentColor"
        fillOpacity="0.12"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="7.8" cy="8.2" r="1.4" fill="currentColor" />
    </svg>
  ),
  vendors: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M3 6.5A1.5 1.5 0 0 1 4.5 5H14v11.5H3V6.5z"
        fill="currentColor"
        fillOpacity="0.12"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M14 9h4.2l2.8 3.2v4.3H14V9z"
        fill="currentColor"
        fillOpacity="0.06"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="7.5" cy="18.2" r="2.1" fill="#ffffff" stroke="currentColor" strokeWidth="2" />
      <circle cx="17.5" cy="18.2" r="2.1" fill="#ffffff" stroke="currentColor" strokeWidth="2" />
    </svg>
  ),
  loss_prevention: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 2.5l7.5 3.2v5.8c0 5-3.2 8.9-7.5 10.2-4.3-1.3-7.5-5.2-7.5-10.2V5.7L12 2.5z"
        fill="currentColor"
        fillOpacity="0.14"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M12 8v4.2" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
      <circle cx="12" cy="15.8" r="1.2" fill="currentColor" />
    </svg>
  ),
};

const DASHBOARD_TABS = [
  {
    id: 'overview',
    label: 'Overview',
    sections: [],
    isOverview: true,
    requiredAny: OVERVIEW_SECTIONS,
  },
  {
    id: 'stock_cycle',
    label: 'Stock & Cycle Count',
    sections: ['live_stock', 'cycle_count'],
  },
  {
    id: 'sales_checkout',
    label: 'Sales & Checkout',
    sections: ['sale'],
  },
  {
    id: 'validation_void_return',
    label: 'Validation, Void & Return',
    sections: ['store_validation', 'void', 'return'],
  },
  {
    id: 'dc_encoding',
    label: 'Tag, DC Encoding & Validate',
    sections: ['tag_management', 'dc_encoding', 'dc_validation'],
  },
  {
    id: 'vendors',
    label: 'Vendor Discrepancy',
    sections: ['vendor_discrepancy'],
  },
  {
    id: 'loss_prevention',
    label: 'Loss Prevention',
    sections: [],
    isLossPrevention: true,
  },
];

const SECTION_TO_TAB = DASHBOARD_TABS.reduce((acc, tab) => {
  tab.sections.forEach((sec) => {
    acc[sec] = tab.id;
  });
  return acc;
}, {});

const DEFAULT_TAB_IDS = DASHBOARD_TABS.map((t) => t.id);
const ENABLE_TAB_REORDER = false;

const loadTabPrefs = (storageKey) => {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return { order: DEFAULT_TAB_IDS, pinned: [] };
    const parsed = JSON.parse(raw);
    const validOrder = Array.isArray(parsed?.order)
      ? parsed.order.filter((id) => DEFAULT_TAB_IDS.includes(id))
      : [];
    const mergedOrder = [...new Set([...validOrder, ...DEFAULT_TAB_IDS])];
    const validPinned = Array.isArray(parsed?.pinned)
      ? [...new Set(parsed.pinned.filter((id) => DEFAULT_TAB_IDS.includes(id)))]
      : [];
    return { order: mergedOrder, pinned: validPinned };
  } catch {
    return { order: DEFAULT_TAB_IDS, pinned: [] };
  }
};

// Preserve last tab indicator position & target tab across /dashboard <-> /loss-prevention/* route transitions
let lastTabIndicatorRect = null;
let pendingDashboardTab = null;

export default function DashboardPage() {
  const isMobile = useMobileViewport();
  const { hasSection, userId, loggedInUser } = useAuth();
  const tabPrefsKey = useMemo(
    () => `vmm_tab_prefs_${userId || loggedInUser || 'default'}`,
    [userId, loggedInUser]
  );
  const [tabPrefs, setTabPrefs] = useState(() => loadTabPrefs(tabPrefsKey));
  const [contextMenu, setContextMenu] = useState(null); // { tabId, x, y }
  const [updatedTabs, setUpdatedTabs] = useState({});
  const [visitedTabs, setVisitedTabs] = useState({});
  const [tabOverflow, setTabOverflow] = useState({ hasOverflow: false, canLeft: false, canRight: false });
  const justDraggedRef = useRef(false);
  const tabDragRef = useRef(null);
  const settleRef = useRef(null);
  const reorderingRef = useRef(false);
  const cancelWarmupRef = useRef(null);
  const contextMenuRef = useRef(null);
  const activeTabRef = useRef(null);
  const pendingSectionJumpRef = useRef(null);
  const stopReturnRestoreRef = useRef(null);

  const location = useLocation();
  const navigate = useNavigate();
  const isLossPreventionRoute = location.pathname.startsWith('/loss-prevention');
  const lastLpRouteRef = useRef('/loss-prevention/dashboard');
  const initialPendingTabRef = useRef(isLossPreventionRoute ? null : pendingDashboardTab);

  // Sync tab preferences if user identity changes
  useEffect(() => {
    setTabPrefs(loadTabPrefs(tabPrefsKey));
  }, [tabPrefsKey]);

  const updateTabPrefs = useCallback((updater) => {
    setTabPrefs((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      try {
        localStorage.setItem(tabPrefsKey, JSON.stringify(next));
      } catch {
        // ignore storage quota / privacy mode errors
      }
      return next;
    });
  }, [tabPrefsKey]);

  useEffect(() => {
    if (!isLossPreventionRoute && pendingDashboardTab) {
      pendingDashboardTab = null;
    }
  }, [isLossPreventionRoute]);

  useEffect(() => {
    if (isLossPreventionRoute) {
      lastLpRouteRef.current = location.pathname;
    }
  }, [isLossPreventionRoute, location.pathname]);

  const permittedTabs = useMemo(
    () => DASHBOARD_TABS.filter((tab) => {
      if (tab.isOverview) {
        return hasSection('overview') && tab.requiredAny.some((sec) => hasSection(sec));
      }
      if (tab.requiredAny) return tab.requiredAny.some((sec) => hasSection(sec));
      if (tab.sections.length === 0) return true;
      return tab.sections.some((sec) => hasSection(sec));
    }),
    [hasSection]
  );

  // When drag-reorder is disabled, keep unpinned tabs in their exact original DEFAULT_TAB_IDS order
  // so pinning & unpinning a tab always returns it to its original position with zero shuffling.
  const visibleTabs = useMemo(() => {
    const byId = new Map(permittedTabs.map((t) => [t.id, t]));
    const pinnedSet = new Set(tabPrefs.pinned);
    const baseOrder = ENABLE_TAB_REORDER
      ? [...new Set([...tabPrefs.order, ...permittedTabs.map((t) => t.id)])]
      : [...new Set([...DEFAULT_TAB_IDS, ...permittedTabs.map((t) => t.id)])];
    const pinned = [];
    const unpinned = [];
    for (const id of baseOrder) {
      const tab = byId.get(id);
      if (!tab) continue;
      if (pinnedSet.has(id)) pinned.push(tab);
      else unpinned.push(tab);
    }
    return [...pinned, ...unpinned];
  }, [permittedTabs, tabPrefs]);

  const pinnedSet = useMemo(() => new Set(tabPrefs.pinned), [tabPrefs.pinned]);

  const defaultTabId = useMemo(() => {
    const firstPinned = visibleTabs.find((tab) => pinnedSet.has(tab.id));
    if (firstPinned) return firstPinned.id;
    const firstLive = visibleTabs.find((tab) => tab.isOverview || tab.sections.length > 0);
    return firstLive?.id || visibleTabs[0]?.id || 'overview';
  }, [visibleTabs, pinnedSet]);

  const [storedTab, setStoredTab] = useState(defaultTabId);
  const tabListRef = useRef(null);
  const scrollAreaRef = useRef(null);
  const tabRefs = useRef({});
  const indicatorRef = useRef(null);
  const indicatorAnimationRef = useRef(null);
  const indicatorRectRef = useRef(null);

  // Resolve active tab: /loss-prevention/* route > pending cross-route tab > report return point > permitted session tab > first live tab
  const activeTab = useMemo(() => {
    if (isLossPreventionRoute && visibleTabs.some((t) => t.id === 'loss_prevention')) {
      return 'loss_prevention';
    }
    const pendingTab = initialPendingTabRef.current;
    if (pendingTab && pendingTab !== 'loss_prevention' && visibleTabs.some((t) => t.id === pendingTab)) {
      return pendingTab;
    }
    const returnPoint = getDashboardReturnPoint();
    const returnTabId = returnPoint?.sectionId ? SECTION_TO_TAB[returnPoint.sectionId] : null;
    if (returnTabId && visibleTabs.some((t) => t.id === returnTabId)) {
      return returnTabId;
    }
    if (visibleTabs.some((t) => t.id === storedTab) && storedTab !== 'loss_prevention') {
      return storedTab;
    }
    return defaultTabId;
  }, [isLossPreventionRoute, visibleTabs, storedTab, defaultTabId]);

  // The selection updates immediately. Only the first mount of a new tab may be deferred.
  const unvisitedTab = visitedTabs[activeTab] ? null : activeTab;
  const deferredTab = useDeferredValue(unvisitedTab);
  const isActiveContentReady = unvisitedTab === null || deferredTab === activeTab;

  useEffect(() => {
    if (unvisitedTab !== null && deferredTab === activeTab) {
      setVisitedTabs((prev) => (prev[activeTab] ? prev : { ...prev, [activeTab]: true }));
    }
  }, [activeTab, deferredTab, unvisitedTab]);

  // Clear the live update badge when the user views its tab.
  useEffect(() => {
    setUpdatedTabs((prev) => {
      if (!prev[activeTab]) return prev;
      const next = { ...prev };
      delete next[activeTab];
      return next;
    });
  }, [activeTab]);

  // Listen for SignalR patches to show subtle live update dots on background tabs
  useEffect(() => {
    const markUpdated = (tabId) => {
      if (!tabId || activeTabRef.current === tabId) return;
      setUpdatedTabs((prev) => (prev[tabId] ? prev : { ...prev, [tabId]: true }));
    };

    const unsubs = [
      liveStockSocket.onOverviewPatch(() => markUpdated('overview')),
      liveStockSocket.onPatch(() => markUpdated('stock_cycle')),
      liveStockSocket.onCycleCountPatch(() => markUpdated('stock_cycle')),
      liveStockSocket.onStoreValidationPatch(() => markUpdated('validation_void_return')),
      liveStockSocket.onDcEncodingPatch(() => markUpdated('dc_encoding')),
      liveStockSocket.onTagManagementPatch(() => markUpdated('dc_encoding')),
      liveStockSocket.onDcValidationPatch(() => markUpdated('dc_encoding')),
      liveStockSocket.onVendorDiscrepancyPatch(() => markUpdated('vendors')),
    ];

    return () => {
      unsubs.forEach((fn) => fn && fn());
    };
  }, []);

  // Measure tab bar horizontal overflow for left/right scroll chevrons (with hysteresis to avoid button-width feedback loop)
  const updateTabOverflow = useCallback(() => {
    const el = tabListRef.current;
    if (!el) return;
    if (el.hasAttribute('data-sorting')) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setTabOverflow((prev) => {
      const effectiveClientWidth = el.clientWidth + (prev.hasOverflow ? 60 : 0);
      const hasOverflow = el.scrollWidth > effectiveClientWidth + 2;
      const canLeft = hasOverflow && el.scrollLeft > 2;
      const canRight = hasOverflow && el.scrollLeft < maxScroll - 2;
      if (prev.hasOverflow === hasOverflow && prev.canLeft === canLeft && prev.canRight === canRight) {
        return prev;
      }
      return { hasOverflow, canLeft, canRight };
    });
  }, []);

  useEffect(() => {
    updateTabOverflow();
    const el = tabListRef.current;
    if (!el) return undefined;
    el.addEventListener('scroll', updateTabOverflow, { passive: true });
    let ro = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(updateTabOverflow);
      ro.observe(el);
    }
    window.addEventListener('resize', updateTabOverflow);
    return () => {
      el.removeEventListener('scroll', updateTabOverflow);
      if (ro) ro.disconnect();
      window.removeEventListener('resize', updateTabOverflow);
    };
  }, [visibleTabs, tabPrefs.pinned, updateTabOverflow]);

  // Close right-click context menu on outside click, escape, scroll, or resize
  useEffect(() => {
    if (!contextMenu) return undefined;
    const close = () => setContextMenu(null);
    const onMouseDown = (e) => {
      if (contextMenuRef.current && !contextMenuRef.current.contains(e.target)) {
        close();
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [contextMenu]);

  // Single-default pin: pinning a tab sets it as the default tab at the front of the bar
  // without mutating base tab order, so unpinning restores its exact original position.
  const handleTogglePin = useCallback((tabId) => {
    setContextMenu(null);
    updateTabPrefs((prev) => {
      const isPinned = prev.pinned.includes(tabId);
      const nextPinned = isPinned ? [] : [tabId];
      return { order: prev.order, pinned: nextPinned };
    });
  }, [updateTabPrefs]);

  const handleTabContextMenu = useCallback((e, tabId) => {
    if (isMobile) return;
    e.preventDefault();
    const menuWidth = 176;
    const menuHeight = 52;
    const x = Math.min(e.clientX, window.innerWidth - menuWidth - 8);
    const y = Math.min(e.clientY, window.innerHeight - menuHeight - 8);
    setContextMenu({ tabId, x: Math.max(8, x), y: Math.max(8, y) });
  }, [isMobile]);

  const reorderTab = useCallback((sourceId, { id: targetId, position }) => {
    updateTabPrefs((prev) => {
      const currentOrder = [...new Set([...prev.order, ...DEFAULT_TAB_IDS])];
      const fromIdx = currentOrder.indexOf(sourceId);
      if (fromIdx === -1) return prev;
      currentOrder.splice(fromIdx, 1);
      const targetIdx = currentOrder.indexOf(targetId);
      if (targetIdx === -1) return prev;
      const insertIdx = position === 'after' ? targetIdx + 1 : targetIdx;
      currentOrder.splice(insertIdx, 0, sourceId);
      return { ...prev, order: currentOrder };
    });
  }, [updateTabPrefs]);

  // Warm only the permitted tab the user pauses over. Skip route modules,
  // data saver and drag gestures, and reuse the same mount on selection.
  const cancelWarmup = useCallback(() => {
    cancelWarmupRef.current?.();
    cancelWarmupRef.current = null;
  }, []);

  const scheduleWarmup = (tab) => {
    cancelWarmup();
    if (isMobile || isLossPreventionRoute || tab.isLossPrevention || tabDragRef.current ||
        visitedTabs[tab.id] || tab.id === activeTab || navigator.connection?.saveData) return;
    const warm = () => {
      cancelWarmupRef.current = null;
      if (document.hidden || tabDragRef.current) return;
      startTransition(() => {
        setVisitedTabs(prev => prev[tab.id] ? prev : { ...prev, [tab.id]: true });
      });
    };
    const timer = setTimeout(() => {
      if (!window.requestIdleCallback) return warm();
      const idle = window.requestIdleCallback(warm);
      cancelWarmupRef.current = () => window.cancelIdleCallback(idle);
    }, 220);
    cancelWarmupRef.current = () => clearTimeout(timer);
  };

  const handleTabPointerDown = (e) => {
    if (!e.isPrimary || e.button !== 0 || tabDragRef.current) return;
    cancelWarmup();
    justDraggedRef.current = false;
    settleRef.current?.();
    settleRef.current = null;
    if (!ENABLE_TAB_REORDER || isMobile || e.pointerType === 'touch') return;
    setContextMenu(null);
    tabDragRef.current = beginTabDrag(e, (source, target) => {
      reorderingRef.current = true;
      reorderTab(source, target);
    }, (dragged, cleanup) => {
      tabDragRef.current = null;
      justDraggedRef.current = dragged;
      settleRef.current = cleanup;
      if (dragged) updateTabOverflow();
    });
  };

  useLayoutEffect(() => () => {
    cancelWarmup();
    tabDragRef.current?.();
  }, [activeTab, visibleTabs, isMobile, cancelWarmup]);

  useLayoutEffect(() => () => settleRef.current?.(), []);

  const handleTabSelect = useCallback((tabId) => {
    stopReturnRestoreRef.current?.();
    clearDashboardReturnPoint();
    pendingSectionJumpRef.current = null;
    initialPendingTabRef.current = null;
    if (tabId === 'loss_prevention') {
      if (!isLossPreventionRoute) {
        navigate(lastLpRouteRef.current || '/loss-prevention/dashboard');
      }
    } else {
      setStoredTab(tabId);
      if (isLossPreventionRoute) {
        pendingDashboardTab = tabId;
        navigate('/dashboard');
      }
    }
    const container = scrollAreaRef.current;
    if (container && container.scrollTop !== 0) container.scrollTop = 0;
  }, [isLossPreventionRoute, navigate, setStoredTab]);

  const handleStepTab = useCallback((dir) => {
    if (visibleTabs.length <= 1) return;
    const idx = visibleTabs.findIndex((t) => t.id === activeTab);
    const nextIdx = (idx + dir + visibleTabs.length) % visibleTabs.length;
    const nextTab = visibleTabs[nextIdx];
    if (nextTab) {
      handleTabSelect(nextTab.id);
      tabRefs.current[nextTab.id]?.focus({ preventScroll: true });
    }
  }, [visibleTabs, activeTab, handleTabSelect]);

  const handleTabKeyDown = useCallback((e) => {
    if (e.defaultPrevented || e.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey ||
        contextMenu || tabDragRef.current || visibleTabs.length < 2) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleStepTab(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handleStepTab(-1);
    } else if (e.key === 'Home' && visibleTabs.length > 0) {
      e.preventDefault();
      handleTabSelect(visibleTabs[0].id);
      tabRefs.current[visibleTabs[0].id]?.focus({ preventScroll: true });
    } else if (e.key === 'End' && visibleTabs.length > 0) {
      e.preventDefault();
      const last = visibleTabs[visibleTabs.length - 1];
      handleTabSelect(last.id);
      tabRefs.current[last.id]?.focus({ preventScroll: true });
    }
  }, [handleStepTab, visibleTabs, handleTabSelect, contextMenu]);

  // Keep Left/Right arrow tab switching working even after clicking inside a section,
  // while still respecting text inputs, selections, modals, and the tablist's own handler.
  useEffect(() => {
    const onPageArrow = (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const target = e.target;
      if (!target || !(target instanceof Element)) return;
      if (target.closest('input, textarea, select, [contenteditable="true"], [role="tablist"]')) return;
      if (target.isContentEditable || window.getSelection()?.isCollapsed === false) return;
      if (document.querySelector('dialog[open], [aria-modal="true"], .vmm-pw-backdrop, .vmm-modal-overlay')) return;
      handleTabKeyDown(e);
    };
    window.addEventListener('keydown', onPageArrow);
    return () => window.removeEventListener('keydown', onPageArrow);
  }, [handleTabKeyDown]);

  const handleScrollTabs = useCallback((dir) => {
    const el = tabListRef.current;
    if (!el) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({ left: dir * 220, behavior: reduced ? 'instant' : 'smooth' });
  }, []);

  const handleJumpToSection = useCallback((sectionKey) => {
    const targetTab = SECTION_TO_TAB[sectionKey];
    if (!targetTab || !permittedTabs.some((t) => t.id === targetTab)) return;
    stopReturnRestoreRef.current?.();
    clearDashboardReturnPoint();
    initialPendingTabRef.current = null;
    pendingSectionJumpRef.current = { tabId: targetTab, sectionKey };
    setStoredTab(targetTab);
    if (isLossPreventionRoute) {
      pendingDashboardTab = targetTab;
      navigate('/dashboard');
    }
  }, [permittedTabs, setStoredTab, isLossPreventionRoute, navigate]);

  // Wait for the destination to mount before scrolling to an Overview shortcut.
  useLayoutEffect(() => {
    const jump = pendingSectionJumpRef.current;
    if (!isActiveContentReady || jump?.tabId !== activeTab) return;
    const frame = requestAnimationFrame(() => {
      if (pendingSectionJumpRef.current !== jump) return;
      const el = document.getElementById(`section-${jump.sectionKey}`);
      if (!el) return;
      pendingSectionJumpRef.current = null;
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'start' });
    });
    return () => cancelAnimationFrame(frame);
  }, [activeTab, isActiveContentReady]);

  // Force scroll container to recalculate overflow/scrollbar when switching from short to tall tabs
  useLayoutEffect(() => {
    if (!isActiveContentReady) return;
    const scroller = scrollAreaRef.current;
    if (!scroller) return;
    if (!pendingSectionJumpRef.current || pendingSectionJumpRef.current.tabId !== activeTab) {
      scroller.scrollTop = 0;
    }
    const frame = requestAnimationFrame(() => {
      const el = scrollAreaRef.current;
      if (!el) return;
      el.style.overflowY = 'hidden';
      void el.offsetHeight;
      el.style.overflowY = '';
    });
    return () => cancelAnimationFrame(frame);
  }, [activeTab, isActiveContentReady]);

  // Update the indicator directly so measuring a tab doesn't trigger another dashboard render.
  const updateIndicator = useCallback((animate = true) => {
    const btn = tabRefs.current[activeTabRef.current];
    const el = indicatorRef.current;
    if (!btn || !el) return;
    const next = { left: btn.offsetLeft, width: btn.offsetWidth };
    let previous = indicatorRectRef.current ?? lastTabIndicatorRect;
    const unchanged = previous?.left === next.left && previous?.width === next.width;
    if (indicatorRectRef.current && unchanged) return;

    // On a rapid second click start at the on-screen position, even mid-slide.
    const animation = indicatorAnimationRef.current;
    if (animation?.playState === 'running') {
      const list = tabListRef.current;
      const rect = el.getBoundingClientRect();
      previous = { left: rect.left - list.getBoundingClientRect().left + list.scrollLeft, width: rect.width };
    }
    animation?.cancel();
    const transform = `translate3d(${next.left}px,0,0)`;
    el.style.transform = transform;
    el.style.width = `${next.width}px`;
    el.dataset.positioned = 'true';
    // Set the real width once. Only the transform changes during the slide.
    if (animate && !unchanged && previous && next.width && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      indicatorAnimationRef.current = el.animate([
        { transform: `translate3d(${previous.left}px,0,0) scaleX(${previous.width / next.width})` },
        { transform },
      ], { duration: 165, easing: 'cubic-bezier(.22,1,.36,1)' });
    }
    indicatorRectRef.current = next;
    lastTabIndicatorRect = next;
  }, []);

  useLayoutEffect(() => {
    activeTabRef.current = activeTab;
    const btn = tabRefs.current[activeTab];
    const list = tabListRef.current;
    if (!btn || !list) return;
    const reordered = reorderingRef.current;
    reorderingRef.current = false;
    // The drag animation already carries the indicator to its destination.
    updateIndicator(!reordered);
    if (reordered) return;

    // Adjust only the horizontal rail, and only when the selected tab is outside its viewport.
    const left = btn.offsetLeft;
    const right = left + btn.offsetWidth;
    if (left < list.scrollLeft || right > list.scrollLeft + list.clientWidth) {
      const nextLeft = left < list.scrollLeft ? left : right - list.clientWidth;
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      list.scrollTo({ left: nextLeft, behavior: reducedMotion ? 'instant' : 'smooth' });
    }
  }, [activeTab, visibleTabs, updateIndicator]);

  useEffect(() => {
    const list = tabListRef.current;
    if (!list || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => updateIndicator(false));
    observer.observe(list);
    // Labels and live badges can change tab widths without resizing the rail.
    Object.values(tabRefs.current).filter(Boolean).forEach((tab) => observer.observe(tab));
    return () => observer.disconnect();
  }, [visibleTabs, updateIndicator]);

  // Keep session tab aligned when returning from a detail report or when role permissions change
  useEffect(() => {
    if (activeTab && activeTab !== 'loss_prevention' && storedTab !== activeTab) {
      setStoredTab(activeTab);
    }
  }, [activeTab, storedTab, setStoredTab]);

  // Restore scroll position (or section anchor) when returning from detail reports
  useEffect(() => {
    const returnPoint = getDashboardReturnPoint();
    if (!returnPoint) return;

    let isUserInteracting = false;
    let attempts = 0;
    const maxAttempts = 50; // Watch for up to 3.5 seconds across async data renders
    let interval = null;
    let resizeObserver = null;

    const stopRestoring = () => {
      isUserInteracting = true;
      clearInterval(interval);
      resizeObserver?.disconnect();
    };
    stopReturnRestoreRef.current = stopRestoring;

    const restoreScroll = () => {
      if (isUserInteracting) return;

      const container = getDashboardScrollContainer();

      // 1. Element anchor restoration (guarantees section is brought directly to top)
      if (returnPoint.sectionId) {
        const el = document.getElementById(`section-${returnPoint.sectionId}`);
        if (el && !el.closest('[aria-hidden="true"]') && el.offsetParent !== null) {
          el.scrollIntoView({ behavior: 'instant', block: 'start' });
          return;
        }
      }

      // 2. Exact coordinate restoration fallback (when no specific sectionId is known)
      if (typeof returnPoint.scrollTop === 'number' && returnPoint.scrollTop > 0) {
        if (container) {
          container.scrollTop = returnPoint.scrollTop;
        }
        window.scrollTo({ top: returnPoint.scrollTop, behavior: 'instant' });
        document.documentElement.scrollTop = returnPoint.scrollTop;
        document.body.scrollTop = returnPoint.scrollTop;
      }
    };

    // User interaction listeners: if user touches, wheels, or presses keys to scroll, release anchoring
    const handleUserInteraction = () => {
      stopRestoring();
      clearDashboardReturnPoint();
    };

    const container = getDashboardScrollContainer() || window;
    container.addEventListener('wheel', handleUserInteraction, { passive: true });
    container.addEventListener('touchmove', handleUserInteraction, { passive: true });
    container.addEventListener('keydown', handleUserInteraction, { passive: true });

    // Immediate attempt
    restoreScroll();
    requestAnimationFrame(restoreScroll);

    // Watchdog loop that re-anchors during async data loading and chart layout expansion
    interval = setInterval(() => {
      if (isUserInteracting) {
        stopRestoring();
        return;
      }

      attempts++;
      restoreScroll();

      if (attempts >= maxAttempts) {
        stopRestoring();
        clearDashboardReturnPoint();
      }
    }, 70);

    // ResizeObserver on the container to immediately snap section back if height shifts
    const scrollContainer = getDashboardScrollContainer();
    if (scrollContainer && typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        if (!isUserInteracting) {
          restoreScroll();
        }
      });
      resizeObserver.observe(scrollContainer);
    }

    return () => {
      stopRestoring();
      stopReturnRestoreRef.current = null;
      container.removeEventListener('wheel', handleUserInteraction);
      container.removeEventListener('touchmove', handleUserInteraction);
      container.removeEventListener('keydown', handleUserInteraction);
    };
  }, []);


  return (
    <AppLayout mainClassName="vmm-dashboard-body-v2">
      {/* Sticky Chrome-like Top Tab Bar */}
      <nav className="vmm-dash-tabs-bar" aria-label="Dashboard sections">
        {!isMobile && tabOverflow.hasOverflow && (
          <button
            type="button"
            className="vmm-tab-chevron-btn vmm-tab-chevron-btn--left"
            onClick={() => handleScrollTabs(-1)}
            disabled={!tabOverflow.canLeft}
            aria-label="Scroll tabs left"
            title="Scroll tabs left"
          >
            <ChevronLeft size={16} strokeWidth={2.3} />
          </button>
        )}

        <div className="vmm-dash-tabs-list" role="tablist" ref={tabListRef}>
          {visibleTabs.map((tab, idx) => {
            const isActive = activeTab === tab.id;
            const isPinned = pinnedSet.has(tab.id);
            const isLastPinned = isPinned && (idx === visibleTabs.length - 1 || !pinnedSet.has(visibleTabs[idx + 1]?.id));
            const hasLiveUpdate = Boolean(updatedTabs[tab.id]) && !isActive;

            const classes = [
              'vmm-dash-tab-btn',
              isActive && 'is-active',
              isPinned && 'is-pinned',
              isLastPinned && 'is-last-pinned',
            ].filter(Boolean).join(' ');

            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                type="button"
                role="tab"
                id={`dash-tab-${tab.id}`}
                aria-selected={isActive}
                aria-controls={`dash-panel-${tab.id}`}
                title={isPinned ? `${tab.label} (Pinned default — right-click to unpin)` : (ENABLE_TAB_REORDER ? 'Drag to reorder · Right-click to pin' : 'Right-click to pin as default')}
                className={classes}
                data-dashboard-tab={tab.id}
                draggable={false}
                onPointerEnter={e => { if (e.pointerType === 'mouse' && !e.buttons) scheduleWarmup(tab); }}
                onPointerLeave={cancelWarmup}
                onPointerDown={handleTabPointerDown}
                onContextMenu={(e) => handleTabContextMenu(e, tab.id)}
                onKeyDown={handleTabKeyDown}
                onClick={(e) => {
                  if (e.detail > 0 && justDraggedRef.current) {
                    justDraggedRef.current = false;
                    return;
                  }
                  handleTabSelect(tab.id);
                }}
              >
                {TAB_FAVICONS[tab.id] && (
                  <span className="vmm-dash-tab-icon">{TAB_FAVICONS[tab.id]}</span>
                )}
                <span className="vmm-dash-tab-label">{tab.label}</span>
                {isPinned && (
                  <Pin size={11.5} strokeWidth={2.3} className="vmm-dash-tab-pin-icon" aria-hidden="true" />
                )}
                {hasLiveUpdate && (
                  <span
                    className="vmm-dash-tab-live-dot"
                    aria-label="New data available"
                    title="Updated data available"
                  />
                )}
              </button>
            );
          })}
          <span
            ref={indicatorRef}
            aria-hidden="true"
            className="vmm-dash-tab-indicator"
          />
        </div>

        {!isMobile && tabOverflow.hasOverflow && (
          <button
            type="button"
            className="vmm-tab-chevron-btn vmm-tab-chevron-btn--right"
            onClick={() => handleScrollTabs(1)}
            disabled={!tabOverflow.canRight}
            aria-label="Scroll tabs right"
            title="Scroll tabs right"
          >
            <ChevronRight size={16} strokeWidth={2.3} />
          </button>
        )}

        {isMobile && visibleTabs.length > 1 && (
          <label className="vmm-section-picker">
            <ListFilter size={21} aria-hidden="true" />
            <select
              aria-label="Jump to dashboard section"
              value={activeTab}
              onChange={event => handleTabSelect(event.target.value)}
            >
              {visibleTabs.map(tab => <option key={tab.id} value={tab.id}>{tab.label}</option>)}
            </select>
          </label>
        )}
      </nav>

      {contextMenu && createPortal(
        <div
          ref={contextMenuRef}
          className="vmm-tab-context-menu"
          role="menu"
          style={{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }}
        >
          <button
            type="button"
            role="menuitem"
            className="vmm-tab-context-item"
            onClick={() => handleTogglePin(contextMenu.tabId)}
          >
            {pinnedSet.has(contextMenu.tabId) ? (
              <>
                <PinOff size={14} aria-hidden="true" />
                <span>Unpin tab</span>
              </>
            ) : (
              <>
                <Pin size={14} aria-hidden="true" />
                <span>Pin tab</span>
              </>
            )}
          </button>
        </div>,
        document.body
      )}

      {/* Scrollable Content Below Fixed Tab Header (keeps vertical scrollbar below the tab bar) */}
      <div className="vmm-dash-scroll-area" ref={scrollAreaRef}>
        <div className="vmm-dash-panels">
          {/* Mount on demand and retain state and chart dimensions after visiting. */}
          {permittedTabs.map((tab) => {
            const isActive = activeTab === tab.id;
            const isMounted = (isActive && isActiveContentReady) || Boolean(visitedTabs[tab.id]);
            return (
              <div
                key={tab.id}
                role="tabpanel"
                id={`dash-panel-${tab.id}`}
                aria-labelledby={`dash-tab-${tab.id}`}
                aria-hidden={!isActive}
                aria-busy={isActive && !isMounted}
                className="vmm-dash-tab-panel"
              >
                {isMounted && (!tab.isLossPrevention || isActive) ? (
                  <DashboardTabContent
                    tab={tab}
                    hasSection={hasSection}
                    onJumpToSection={tab.isOverview ? handleJumpToSection : undefined}
                  />
                ) : isActive ? (
                  <div className="vmm-dashboard-stack">
                    <DashboardShimmer title={tab.label} />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </AppLayout>
  );
}


