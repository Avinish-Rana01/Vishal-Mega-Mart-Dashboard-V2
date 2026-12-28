import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { liveStockSocket } from '../services/liveStockSocket';

const AuthContext = createContext();

// Master toggle for automatic session expiration (set to `true` to re-enable 1-hour auto-logout)
const ENABLE_AUTO_LOGOUT = false;
// Master toggle for mandatory first-login password change screen
const ENABLE_MANDATORY_PASSWORD_CHANGE = false;
// Session expires after 1 hour (in milliseconds)
const SESSION_DURATION_MS = 60 * 60 * 1000;

/**
 * Custom hook to access authentication context state and dispatchers.
 *
 * @throws {Error} If consumed outside of an <AuthProvider> tree.
 * @returns {Object} The current authentication context value.
 */
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const DASHBOARD_SECTIONS = [
  'overview', 'live_stock', 'cycle_count', 'store_validation', 'sale',
  'void', 'return', 'dc_validation', 'dc_encoding',
  'tag_management', 'vendor_discrepancy'
];

/**
 * Computes the landing default route for a user based on their allowed sections and redirect page.
 * Completely dynamic and section-driven.
 */
export const computeDefaultRoute = (userData) => {
  if (!userData) return '/dashboard';
  const role = userData.userRole ?? userData.UserRole ?? userData.userType ?? userData.UserType;
  if (role === 'Super Admin') return '/dashboard';

  const sections = userData.allowedSections ?? userData.AllowedSections ?? [];
  const redirectPage = userData.redirectPage ?? userData.RedirectPage;

  const hasDash = sections.length > 0
    ? DASHBOARD_SECTIONS.some((k) => sections.includes(k))
    : (role !== 'Tag Admin' && role !== 'Dispatch Admin');

  if (hasDash) return '/dashboard';

  if (redirectPage) {
    const page = redirectPage.toLowerCase().replace(/_/g, '-');
    if (page.includes('dispatch-tracking') || page.includes('dispatch_tracking')) return '/dispatch/master-upload';
    if (page.includes('picklist')) return '/picklist/creation';
    if (page.includes('tag-cleaning') || page.includes('tag_cleaning')) return '/reports/tag-cleaning';
    if (page.includes('stock-take') || page.includes('stock_take')) return '/reports/stock-take';
    if (page.includes('counter-status') || page.includes('counter_status')) return '/stores/counter-status';
    if (page.includes('device')) return '/auth/device-registration';
  }

  if (sections.includes('Devices') || sections.includes('devices') || sections.includes('device_registration')) return '/auth/device-registration';
  if (sections.includes('dispatch_tracking')) return '/dispatch/master-upload';
  if (sections.includes('picklist_creation')) return '/picklist/creation';
  if (sections.includes('tag_cleaning')) return '/reports/tag-cleaning';
  if (sections.includes('get_sap_stock_take')) return '/reports/stock-take';
  if (sections.includes('store_counter_status')) return '/stores/counter-status';
  if (sections.includes('user_registration')) return '/auth/user-registration';

  return '/dashboard';
};

/**
 * Authentication Context Provider that manages user session persistence,
 * socket disconnect on logout, and role-based permissions across the application.
 *
 * @param {Object} props - React component props.
 * @param {React.ReactNode} props.children - Child elements wrapped by the provider.
 */
export const AuthProvider = ({ children }) => {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [loggedInUser, setLoggedInUser] = useState(null);
  const [userId, setUserId] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [storeName, setStoreName] = useState(null);
  const [storeCode, setStoreCode] = useState(null);
  const [warehouseName, setWarehouseName] = useState(null);
  const [warehouseCode, setWarehouseCode] = useState(null);
  const [allowedSections, setAllowedSections] = useState([]);
  const [redirectPage, setRedirectPage] = useState(null);
  const [requirePasswordChange, setRequirePasswordChange] = useState(false);
  const [showLoginReveal, setShowLoginReveal] = useState(false);
  const [loading, setLoading] = useState(true);

  const consumeLoginReveal = useCallback(() => {
    setShowLoginReveal(false);
  }, []);

  const logout = () => {
    try {
      liveStockSocket.disconnect();
    } catch (e) {
      // ignore
    }
    setShowLoginReveal(false);
    setLoggedInUser(null);
    setUserId(null);
    setUserRole(null);
    setStoreName(null);
    setStoreCode(null);
    setWarehouseName(null);
    setWarehouseCode(null);
    setAllowedSections([]);
    setRedirectPage(null);
    setRequirePasswordChange(false);
    setIsLoggedIn(false);
    sessionStorage.removeItem('vmm_user');
    sessionStorage.removeItem('vmm_login_time');
    sessionStorage.removeItem('VMM_DASH_STATE_dashboard_active_tab');
    sessionStorage.removeItem('VMM_DASHBOARD_RETURN_POINT');
    // Also clear any legacy localStorage keys
    localStorage.removeItem('vmm_user');
    localStorage.removeItem('vmm_login_time');
  };

  useEffect(() => {
    // Clear any lingering localStorage from previous versions
    localStorage.removeItem('vmm_user');
    localStorage.removeItem('vmm_login_time');

    const storedUser = sessionStorage.getItem('vmm_user');
    const loginTime = sessionStorage.getItem('vmm_login_time');

    if (storedUser && (!ENABLE_AUTO_LOGOUT || loginTime)) {
      const elapsed = loginTime ? Date.now() - parseInt(loginTime, 10) : 0;
      if (!ENABLE_AUTO_LOGOUT || elapsed < SESSION_DURATION_MS) {
        setIsLoggedIn(true);
        try {
          const parsed = JSON.parse(storedUser);
          setLoggedInUser(parsed.userName || parsed.username || parsed.name || 'User');
          const uid = parsed.userID ?? parsed.userId ?? parsed.UserID ?? parsed.User_Id ?? parsed.USER_ID ?? parsed.user_id ?? parsed.id ?? parsed.Id;
          if (uid) setUserId(uid);
          const role = parsed.userRole ?? parsed.UserRole ?? parsed.userType ?? parsed.UserType ?? parsed.User_Type ?? parsed.role ?? parsed.Role ?? null;
          if (role) setUserRole(role);
          setStoreName(parsed.storeName ?? parsed.StoreName ?? null);
          setStoreCode(parsed.storeCode ?? parsed.StoreCode ?? null);
          setWarehouseName(parsed.warehouseName ?? parsed.WarehouseName ?? null);
          setWarehouseCode(parsed.warehouseCode ?? parsed.WarehouseCode ?? null);
          const sections = parsed.allowedSections ?? parsed.AllowedSections ?? [];
          setAllowedSections(Array.isArray(sections) ? sections : []);
          setRedirectPage(parsed.redirectPage ?? parsed.RedirectPage ?? null);
          const rawStatus = String(parsed.isLoginStatus ?? parsed.IsLoginStatus ?? '').trim();
          const reqChange = ENABLE_MANDATORY_PASSWORD_CHANGE && Boolean(parsed.requirePasswordChange ?? parsed.RequirePasswordChange ?? (rawStatus === '0'));
          setRequirePasswordChange(reqChange);
        } catch (e) {
          setLoggedInUser(storedUser);
        }
      } else {
        // Session expired (older than 1 hour)
        logout();
      }
    } else {
      // Missing timestamp or no stored session
      logout();
    }
    setLoading(false);
  }, []);

  // Periodic check while the page is actively kept open
  useEffect(() => {
    if (!ENABLE_AUTO_LOGOUT || !isLoggedIn) return;

    const checkExpiration = () => {
      const loginTime = sessionStorage.getItem('vmm_login_time');
      if (!loginTime || (Date.now() - parseInt(loginTime, 10)) >= SESSION_DURATION_MS) {
        logout();
      }
    };

    // Check every 30 seconds
    const interval = setInterval(checkExpiration, 30000);
    return () => clearInterval(interval);
  }, [isLoggedIn]);

  const login = (userData, options = {}) => {
    const username = userData?.userName || userData?.username || (typeof userData === 'string' ? userData : 'Admin');
    const uid = userData?.userID ?? userData?.userId ?? userData?.UserID ?? userData?.User_Id ?? userData?.USER_ID ?? userData?.user_id ?? userData?.id ?? userData?.Id;
    const role = userData?.userRole ?? userData?.UserRole ?? userData?.userType ?? userData?.UserType ?? userData?.User_Type ?? userData?.role ?? userData?.Role ?? null;
    const sName = userData?.storeName ?? userData?.StoreName ?? null;
    const sCode = userData?.storeCode ?? userData?.StoreCode ?? null;
    const whName = userData?.warehouseName ?? userData?.WarehouseName ?? null;
    const whCode = userData?.warehouseCode ?? userData?.WarehouseCode ?? null;
    const sections = userData?.allowedSections ?? userData?.AllowedSections ?? [];
    const rPage = userData?.redirectPage ?? userData?.RedirectPage ?? null;
    const rawStatus = String(userData?.isLoginStatus ?? userData?.IsLoginStatus ?? '').trim();
    const reqChange = ENABLE_MANDATORY_PASSWORD_CHANGE && Boolean(userData?.requirePasswordChange ?? userData?.RequirePasswordChange ?? (rawStatus === '0'));

    setLoggedInUser(username);
    if (uid) setUserId(uid);
    if (role) setUserRole(role);
    setStoreName(sName);
    setStoreCode(sCode);
    setWarehouseName(whName);
    setWarehouseCode(whCode);
    setAllowedSections(Array.isArray(sections) ? sections : []);
    setRedirectPage(rPage);
    setRequirePasswordChange(reqChange);
    setShowLoginReveal(!reqChange && options.withReveal !== false);

    setIsLoggedIn(true);
    const sessionPayload = typeof userData === 'object' && userData !== null
      ? { ...userData, userRole: role, userType: role, requirePasswordChange: reqChange, isLoginStatus: reqChange ? '0' : '1' }
      : userData;
    sessionStorage.setItem('vmm_user', typeof sessionPayload === 'string' ? sessionPayload : JSON.stringify(sessionPayload));
    sessionStorage.setItem('vmm_login_time', Date.now().toString());
  };

  const markPasswordChanged = () => {
    setRequirePasswordChange(false);
    const stored = sessionStorage.getItem('vmm_user');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        parsed.requirePasswordChange = false;
        parsed.RequirePasswordChange = false;
        parsed.isLoginStatus = '1';
        parsed.IsLoginStatus = '1';
        sessionStorage.setItem('vmm_user', JSON.stringify(parsed));
      } catch (e) {
        // ignore
      }
    }
  };

  const hasSection = (sectionKey) => {
    if (!sectionKey) return false;
    const role = (userRole || '').trim();

    // Dispatch Tracking and Picklist Creation are strictly exclusive to Dispatch Admin (hidden from Super Admin and all others)
    if (sectionKey === 'dispatch_tracking' || sectionKey === 'picklist_creation') {
      return role === 'Dispatch Admin';
    }

    // Devices is strictly exclusive to Developer (hidden from Super Admin and store/DC operators)
    if (sectionKey === 'Devices' || sectionKey === 'devices' || sectionKey === 'device_registration') {
      return role === 'Developer' || (Array.isArray(allowedSections) && allowedSections.some(s => s === 'Devices' || s === 'devices'));
    }

    // Super Admin has access to all other standard sections
    if (role === 'Super Admin') return true;

    // Explicit Overview section permission (strictly excluded from Dispatch Admin, Tag Admin, Developer)
    if (sectionKey === 'overview') {
      if (role === 'Dispatch Admin' || role === 'Tag Admin' || role === 'Developer') return false;
      if (Array.isArray(allowedSections) && allowedSections.length > 0) {
        if (allowedSections.includes('overview')) return true;
        // Graceful fallback for active sessions created prior to explicit 'overview' key rollout
        return DASHBOARD_SECTIONS.some((k) => k !== 'overview' && allowedSections.includes(k));
      }
      return [
        'Store Admin', 'Store User', 'Store', 'LP', 'ZFM', 'Area Manager',
        'Warehouse Admin', 'WH Admin', 'Warehouse User', 'Warehouse', 'WH', 'WH User'
      ].includes(role);
    }

    if (Array.isArray(allowedSections) && allowedSections.length > 0) {
      return allowedSections.includes(sectionKey);
    }
    // Fallback based on userRole if allowedSections array is not yet present
    if (role === 'Store Admin') {
      return ['overview', 'live_stock', 'cycle_count', 'store_validation', 'sale', 'void', 'return', 'store_counter_status', 'get_sap_stock_take', 'user_registration', 'floor_registration'].includes(sectionKey);
    }
    if (role === 'Store User' || role === 'Store') {
      return ['overview', 'live_stock', 'cycle_count', 'store_validation', 'sale', 'void', 'return', 'store_counter_status'].includes(sectionKey);
    }
    if (role === 'LP' || role === 'ZFM' || role === 'Area Manager') {
      return ['overview', 'live_stock', 'cycle_count', 'store_validation', 'sale', 'void', 'return', 'store_counter_status', 'get_sap_stock_take'].includes(sectionKey);
    }
    if (role === 'Warehouse Admin' || role === 'WH Admin') {
      return ['overview', 'dc_validation', 'dc_encoding', 'tag_management', 'vendor_discrepancy', 'user_registration'].includes(sectionKey);
    }
    if (role === 'Warehouse User' || role === 'Warehouse' || role === 'WH' || role === 'WH User') {
      return ['overview', 'dc_validation', 'dc_encoding'].includes(sectionKey);
    }
    if (role === 'Dispatch Admin') {
      return ['dispatch_tracking', 'picklist_creation'].includes(sectionKey);
    }
    if (role === 'Tag Admin') {
      return ['tag_cleaning', 'get_sap_stock_take'].includes(sectionKey);
    }
    if (role === 'Developer') {
      return ['Devices', 'devices', 'device_registration'].includes(sectionKey);
    }
    return false;
  };

  const hasDashboardAccess = userRole === 'Super Admin' || DASHBOARD_SECTIONS.some((k) => hasSection(k));

  const getDefaultRoute = () => computeDefaultRoute({
    userRole,
    allowedSections,
    redirectPage
  });

  if (loading) {
    // Optionally return a loader here while checking auth status
    return <div className="se-pre-con"></div>;
  }

  const value = {
    isLoggedIn,
    loggedInUser,
    userId,
    userRole,
    userType: userRole,
    storeName,
    storeCode,
    warehouseName,
    warehouseCode,
    allowedSections,
    redirectPage,
    requirePasswordChange,
    showLoginReveal,
    consumeLoginReveal,
    markPasswordChanged,
    hasSection,
    hasDashboardAccess,
    getDefaultRoute,
    login,
    logout
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
