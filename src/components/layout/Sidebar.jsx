import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Building2, Tag, Settings, Truck, ClipboardList, Smartphone, X, ChevronRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { clearDashboardReturnPoint, getDashboardScrollContainer } from '../../utils/dashboardNavigationMemory';
import { DiwaliSidebarDecorations } from '../festive/DiwaliTheme';
import { NewYearSidebarDecorations } from '../festive/NewYearTheme';
import './Sidebar.css';

const standaloneReportPaths = ['/reports/tag-cleaning', '/reports/stock-take'];

// A native modal keeps focus and touch interaction inside the open navigation.
function MobileNavigation({ menus, setIsOpen }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const phone = window.matchMedia('(max-width: 767px)');
    const dialog = dialogRef.current;
    const close = () => setIsOpen(false);
    if (!phone.matches) {
      close();
      return;
    }
    dialog.showModal();
    phone.addEventListener('change', close);
    return () => {
      phone.removeEventListener('change', close);
      dialog.close();
    };
  }, [setIsOpen]);

  return (
    <dialog
      ref={dialogRef}
      className="vmm-mobile-nav"
      aria-label="Main menu"
      onCancel={() => setIsOpen(false)}
      onClick={event => {
        if (event.target === event.currentTarget) setIsOpen(false);
      }}
    >
      <nav aria-label="Main">
        <header>
          Menu
          <button type="button" aria-label="Close menu" onClick={() => setIsOpen(false)}>
            <X size={22} />
          </button>
        </header>
        {menus.map(({ id, icon: Icon, title, items }) => (
          <section key={id}>
            {items.length > 1 && <h2><Icon size={17} />{title}</h2>}
            {items.map(item => (
              <NavLink key={item.to} to={item.to} onClick={event => {
                setIsOpen(false);
                item.onClick?.(event);
              }}>
                {items.length === 1 && <Icon size={19} />}
                {item.label}
                <ChevronRight size={16} />
              </NavLink>
            ))}
          </section>
        ))}
      </nav>
    </dialog>
  );
}

export default function Sidebar({ isOpen, setIsOpen }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { hasSection, hasDashboardAccess } = useAuth();
  const [hoveredMenuId, setHoveredMenuId] = useState(null);

  // Close tooltip whenever the sidebar closes on mobile
  useEffect(() => {
    if (!isOpen) {
      setHoveredMenuId(null);
    }
  }, [isOpen]);

  const handleDashboardClick = useCallback(() => {
    clearDashboardReturnPoint();
    setHoveredMenuId(null);
    if (location.pathname !== '/dashboard') {
      navigate('/dashboard');
    } else {
      const container = getDashboardScrollContainer();
      if (container) {
        container.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  }, [location.pathname, navigate]);

  const menuConfig = useMemo(() => {
    const list = [];

    // Dashboard Module: dynamically shown only if user has access to at least 1 dashboard section
    if (hasDashboardAccess) {
      list.push({
        id: 'dashboard',
        title: 'Home',
        icon: LayoutDashboard,
        tooltipTitle: 'Home',
        defaultTo: '/dashboard',
        isActive: (pathname) => {
          if (pathname.startsWith('/dashboard')) return true;
          if (pathname.startsWith('/stores')) return false;
          if (pathname.startsWith('/dispatch')) return false;
          if (pathname.startsWith('/picklist')) return false;
          if (pathname.startsWith('/auth') || pathname.startsWith('/settings')) return false;
          if (standaloneReportPaths.some(p => pathname.startsWith(p))) return false;
          return pathname.startsWith('/reports') || pathname.startsWith('/tags') || pathname.startsWith('/tag-management');
        },
        onIconClick: handleDashboardClick,
        items: [
          { label: 'Dashboard', to: '/dashboard', onClick: handleDashboardClick }
        ]
      });
    }

    // Store Module: dynamically shown if user has store counter status permission
    if (hasSection('store_counter_status')) {
      list.push({
        id: 'store',
        title: 'Store',
        icon: Building2,
        tooltipTitle: 'Store',
        defaultTo: '/stores/counter-status',
        isActive: (pathname) => pathname.startsWith('/stores'),
        items: [
          { label: 'Store Counter Status', to: '/stores/counter-status' }
        ]
      });
    }

    // Reports Module: dynamically populated based on section permissions
    const reportItems = [];
    if (hasSection('tag_cleaning')) {
      reportItems.push({ label: 'Tag Cleaning', to: '/reports/tag-cleaning' });
    }
    if (hasSection('get_sap_stock_take')) {
      reportItems.push({ label: 'Stock Take', to: '/reports/stock-take' });
    }

    if (reportItems.length > 0) {
      list.push({
        id: 'reports',
        title: 'Reports',
        icon: Tag,
        tooltipTitle: 'Reports',
        defaultTo: reportItems[0].to,
        isActive: (pathname) => standaloneReportPaths.some(p => pathname.startsWith(p)),
        items: reportItems
      });
    }

    // Dispatch Tracking Module: Master Upload & View Report
    if (hasSection('dispatch_tracking')) {
      list.push({
        id: 'dispatch',
        title: 'Dispatch Tracking',
        icon: Truck,
        tooltipTitle: 'Dispatch Tracking',
        defaultTo: '/dispatch/master-upload',
        isActive: (pathname) => pathname.startsWith('/dispatch'),
        items: [
          { label: 'Master Upload', to: '/dispatch/master-upload' },
          { label: 'View Report', to: '/dispatch/view-report' }
        ]
      });
    }

    // Picklist Creation Module
    if (hasSection('picklist_creation')) {
      list.push({
        id: 'picklist',
        title: 'Picklist Creation',
        icon: ClipboardList,
        tooltipTitle: 'Picklist Creation',
        defaultTo: '/picklist/creation',
        isActive: (pathname) => pathname.startsWith('/picklist'),
        items: [
          { label: 'Picklist Creation', to: '/picklist/creation' }
        ]
      });
    }

    
    // Devices Module (Hardware & RFID Terminals)
    if (hasSection('Devices') || hasSection('devices') || hasSection('device_registration')) {
      list.push({
        id: 'devices',
        title: 'Devices',
        icon: Smartphone,
        tooltipTitle: 'Device Registration',
        defaultTo: '/auth/device-registration',
        isActive: (pathname) => pathname.includes('device'),
        items: [
          { label: 'Device Registration', to: '/auth/device-registration' }
        ]
      });
    }

    // Authentication / Master Registration Module: dynamically shown based on registration permissions
    const authItems = [];
    if (hasSection('user_registration')) {
      authItems.push({ label: 'User Registration', to: '/auth/user-registration' });
    }
    if (hasSection('store_registration')) {
      authItems.push({ label: 'Store Registration', to: '/auth/store-registration' });
    }
    if (hasSection('floor_registration') || hasSection('store_registration')) {
      authItems.push({ label: 'Floor Registration', to: '/auth/floor-registration' });
    }
    if (hasSection('warehouse_registration')) {
      authItems.push({ label: 'Warehouse Registration', to: '/auth/warehouse-registration' });
    }


    if (authItems.length > 0) {
      list.push({
        id: 'auth',
        title: 'Authentication',
        icon: Settings,
        tooltipTitle: 'Authentication',
        defaultTo: authItems[0].to,
        isActive: (pathname) => pathname.startsWith('/auth') || pathname.startsWith('/settings'),
        items: authItems
      });
    }

    return list;
  }, [hasSection, hasDashboardAccess, handleDashboardClick]);

  // Smooth Up/Down arrow-key switching between sidebar modules (matching Dashboard Left/Right tab switching)
  useEffect(() => {
    if (isOpen || menuConfig.length < 2) return;

    const handleSidebarArrow = (e) => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      if (e.defaultPrevented || e.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;

      const target = e.target;
      if (target && target instanceof Element) {
        if (target.closest('input, textarea, select, [contenteditable="true"], [role="listbox"], [role="menu"], [role="combobox"]')) {
          return;
        }
        if (target.isContentEditable) return;
      }
      if (window.getSelection()?.isCollapsed === false) return;
      if (document.querySelector('dialog[open], [aria-modal="true"], .vmm-pw-backdrop, .vmm-modal-overlay')) return;

      const currentIdx = menuConfig.findIndex((m) => m.isActive(location.pathname));
      const step = e.key === 'ArrowDown' ? 1 : -1;
      const baseIdx = currentIdx >= 0 ? currentIdx : (step === 1 ? -1 : 0);
      const nextIdx = (baseIdx + step + menuConfig.length) % menuConfig.length;
      const nextMenu = menuConfig[nextIdx];
      if (!nextMenu) return;

      e.preventDefault();
      setHoveredMenuId(null);
      if (nextMenu.onIconClick) {
        nextMenu.onIconClick(e);
      } else if (nextMenu.defaultTo) {
        navigate(nextMenu.defaultTo);
      }
    };

    window.addEventListener('keydown', handleSidebarArrow);
    return () => window.removeEventListener('keydown', handleSidebarArrow);
  }, [isOpen, menuConfig, location.pathname, navigate]);

  if (isOpen) return <MobileNavigation menus={menuConfig} setIsOpen={setIsOpen} />;

  return (
    <aside className="vmm-sidebar">
      <DiwaliSidebarDecorations />
      <NewYearSidebarDecorations />
      <nav className="vmm-sidebar-nav">
        {menuConfig.map((menu) => {
          const Icon = menu.icon;
          const isHovered = hoveredMenuId === menu.id;
          const isParentActive = menu.isActive(location.pathname);

          return (
            <div
              key={menu.id}
              className="vmm-nav-dropdown"
              onMouseEnter={() => setHoveredMenuId(menu.id)}
              onMouseLeave={() => setHoveredMenuId(null)}
            >
              <div
                className={`vmm-nav-item ${isParentActive ? 'active' : ''} ${isHovered ? 'hovered' : ''}`}
                aria-label={menu.title}
                style={{ cursor: 'pointer' }}
                onClick={(e) => {
                  if (menu.onIconClick) {
                    menu.onIconClick(e);
                  } else if (menu.defaultTo) {
                    setHoveredMenuId(null);
                    navigate(menu.defaultTo);
                  }
                }}
                tabIndex="0"
                role="button"
              >
                <Icon size={20} strokeWidth={2} />
              </div>

              <div className={`vmm-nav-tooltip ${isHovered ? 'hover-visible' : ''}`}>
                <h4 className="vmm-nav-tooltip-title">{menu.tooltipTitle}</h4>
                <ul>
                  {menu.items.map((item) => (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        className={({ isActive }) =>
                          `vmm-nav-tooltip-link ${isActive ? 'active' : ''}`
                        }
                        onClick={(e) => {
                          setHoveredMenuId(null);
                          if (item.onClick) item.onClick(e);
                        }}
                      >
                        {item.label}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
