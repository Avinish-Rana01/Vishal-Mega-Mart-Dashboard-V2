import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion, MotionConfig } from 'framer-motion';
import { useAuth, computeDefaultRoute } from '../../context/AuthContext';
import { APP_INFO } from '../../config/constants';
import { loginUser, requestPasswordReset, changePassword } from '../../services/authService';
import { LoaderCircle, ArrowRight, UserRound, LockKeyhole, Eye, EyeOff, ShieldCheck, ArrowLeft, Key, AlertTriangle, Store, Sparkles, X, ShieldAlert } from 'lucide-react';
import './LoginPage.css';
import Storefront from './Storefront';

function SignInBrand({ verifying }) {
  return (
    <div className="mart-brand">
      <span key={verifying ? 'shield' : 'bags'} className="mart-emblem" data-verifying={verifying} aria-hidden="true">
        <Sparkles size={20} strokeWidth={1.7} />
      </span>
    </div>
  );
}

function SubmitButton({ loading, verifying = false }) {
  const title = verifying ? 'Verify and sign in' : 'Sign in';
  const pending = verifying ? 'Verifying…' : 'Signing in…';
  return (
    <button type="submit" className="login-btn" disabled={loading}>
      {loading ? pending : title}
      {loading ? <LoaderCircle className="mart-spinner" size={16} aria-hidden="true" /> : <ArrowRight size={16} aria-hidden="true" />}
    </button>
  );
}

// One native input supports keyboard editing, password managers and full-code paste.
// The six cells underneath are only a visual aid.
function AuthenticatorCode({ value, loading, error, onChange }) {
  const input = useRef(null);
  const [cursor, setCursor] = useState(0);

  useEffect(() => {
    if (error) input.current?.focus();
  }, [error]);

  return (
    <div className="mart-code-field">
      <label htmlFor="otpCode" className="login-input-wrapper-label">Authenticator code</label>
      <div className="mart-code" data-invalid={!!error}>
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} aria-hidden="true" className="mart-cell"
            data-filled={i < value.length}
            data-current={i === Math.min(cursor, value.length, 5)}
          />
        ))}
        <input
          ref={input}
          id="otpCode"
          name="otpCode"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          enterKeyHint="done"
          autoFocus
          maxLength={6}
          readOnly={loading}
          value={value}
          aria-invalid={!!error}
          aria-describedby={error ? 'verify-hint verify-error' : 'verify-hint'}
          onSelect={e => setCursor(e.currentTarget.selectionStart)}
          onChange={e => {
            const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
            setCursor(Math.min(digits.length, e.target.selectionStart));
            onChange(digits);
          }}
          onPaste={e => {
            const code = e.clipboardData.getData('text').replace(/[\s-]/g, '');
            if (!loading && /^\d{6}$/.test(code)) {
              e.preventDefault();
              onChange(code);
              setCursor(6);
            }
          }}
        />
      </div>
      <div id="verify-error" role="alert" className="login-error-text">{error}</div>
    </div>
  );
}

export default function LoginPage() {
  const [view, setView] = useState('login');
  
  // Login State
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const requiresOtp = view === 'verify';
  const reduceMotion = useReducedMotion();
  const usernameRef = useRef(null);
  const passwordRef = useRef(null);
  
  // Forgot Password State
  const [forgotUsername, setForgotUsername] = useState('');
  
  // Change Password State
  const [changeUsername, setChangeUsername] = useState('');
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  
  // Shared State
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [successMsg, setSuccessMsg] = useState('');

  // Status Notification Modal State
  const [modalConfig, setModalConfig] = useState({
    isOpen: false,
    type: 'warning', // 'warning' | 'welcome'
    title: '',
    badge: '',
    message: '',
    tipText: '',
    buttonText: ''
  });

  const navigate = useNavigate();
  const location = useLocation();
  const { login, isLoggedIn, getDefaultRoute } = useAuth();

  useEffect(() => {
    if (isLoggedIn) {
      navigate(getDefaultRoute(), { replace: true });
    }
  }, [isLoggedIn, getDefaultRoute, navigate]);

  useEffect(() => {
    if (location.state?.prefillUsername) {
      setUsername(location.state.prefillUsername);
    }
    if (location.state?.successMessage) {
      setSuccessMsg(location.state.successMessage);
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  const handleFocus = (field) => {
    setErrors((prev) => ({ ...prev, [field]: '' }));
  };

  const backToLogin = () => {
    setOtpCode('');
    setPassword('');
    setShowPassword(false);
    setErrors({});
    setView('login');
  };

  // The login API can issue the challenge in a response or an error payload.
  const handleChallenge = data => {
    const code = data?.errorCode || data?.ErrorCode;
    if (!data?.requiresOtp && !data?.RequiresOtp && code !== 'OTP_REQUIRED' && code !== 'INVALID_OTP') {
      return false;
    }
    setShowPassword(false);
    setView('verify');
    setOtpCode('');
    if (code === 'INVALID_OTP') {
      setErrors({ otpCode: data.message || data.Message || 'Invalid code. Enter a new code from your app.' });
    }
    return true;
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (isLoading) return;
    if (!username.trim()) {
      setErrors({ username: 'Please enter your email or username' });
      usernameRef.current?.focus();
      return;
    }
    if (!password) {
      setErrors({ password: 'Password is required' });
      passwordRef.current?.focus();
      return;
    }
    if (requiresOtp && otpCode.trim().length !== 6) {
      setErrors({ otpCode: 'Please enter the 6-digit authenticator code' });
      return;
    }

    setIsLoading(true);
    setErrors({});
    setSuccessMsg('');
    try {
      const response = await loginUser(username, password, requiresOtp ? otpCode.trim() : null);
      if (handleChallenge(response)) return;
      login(response);
      const targetRoute = computeDefaultRoute(response);
      navigate(targetRoute, { replace: true });
    } catch (err) {
      const errData = err.response?.data;
      if (handleChallenge(errData)) return;
      const errorCode = errData?.errorCode || errData?.ErrorCode;
      const serverMsg = errData?.message || errData?.Message || '';
      const userType = (errData?.userType || errData?.UserType || '').trim();

      const isManagerialRole = ['store admin', 'zfm', 'area manager', 'lp', 'warehouse admin', 'wh admin'].includes(userType.toLowerCase());
      const isWarehouseRole = ['warehouse', 'warehouse user'].includes(userType.toLowerCase());
      const contactTarget = isManagerialRole 
        ? 'the Super Admin' 
        : (isWarehouseRole ? 'your Warehouse Admin' : 'your Store Admin');
      const locationType = isWarehouseRole ? 'warehouse' : 'store';

      if (errorCode === 'ACCOUNT_DEACTIVATED' || serverMsg.toLowerCase().includes('deactivated')) {
        setModalConfig({
          isOpen: true,
          type: 'warning',
          title: 'Account Deactivated',
          badge: 'Access Restricted',
          message: `You are deactivated. Contact ${contactTarget} for your access.`,
          tipText: `Contact ${contactTarget} for your access.`,
          buttonText: 'Understood'
        });
      } else if (errorCode === 'NO_STORE_ASSIGNED' || serverMsg.toLowerCase().includes('no store or warehouse') || serverMsg.toLowerCase().includes('not assigned')) {
        setModalConfig({
          isOpen: true,
          type: 'welcome',
          title: 'Welcome to Vishal Mega Mart!',
          badge: isWarehouseRole ? 'Warehouse Assignment Pending' : 'Store Assignment Pending',
          message: `Welcome to the Vishal Mega Mart, You haven't assigned any ${locationType} yet. Try contacting ${contactTarget} for ${locationType} assignment.`,
          tipText: `Try contacting ${contactTarget} for ${locationType} assignment.`,
          buttonText: 'Got It, Thanks'
        });
      } else {
        const fallback = err.response
          ? 'Invalid username or password. Please try again.'
          : 'Unable to connect. Check your connection and try again.';
        setErrors({ form: serverMsg || fallback });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    if (!forgotUsername.trim()) {
      setErrors({ forgotUsername: 'Please Enter User Name or Email' });
      return;
    }
    setIsLoading(true);
    setErrors({});
    try {
      await requestPasswordReset(forgotUsername);
      setSuccessMsg('A password reset link has been sent.');
      setTimeout(() => setView('login'), 3000);
    } catch {
      setErrors({ form: 'Failed to request password reset.' });
    } finally {
      setIsLoading(false);
    }
  };

  const handleChangePassSubmit = async (e) => {
    e.preventDefault();
    if (!changeUsername.trim() || !oldPassword || !newPassword) {
      setErrors({ form: 'All fields are required.' });
      return;
    }
    setIsLoading(true);
    setErrors({});
    try {
      await changePassword(changeUsername, oldPassword, newPassword);
      setSuccessMsg('Password changed successfully! Please log in with your new credentials.');
      setUsername(changeUsername);
      setPassword('');
      setOldPassword('');
      setNewPassword('');
      setTimeout(() => setView('login'), 1200);
    } catch {
      setErrors({ form: 'Failed to change password.' });
    } finally {
      setIsLoading(false);
    }
  };

  const formVariants = {
    hidden: { opacity: 0, x: reduceMotion ? 0 : (requiresOtp ? 18 : -12) },
    visible: { opacity: 1, x: 0, transition: { duration: reduceMotion ? 0 : 0.34, ease: [0.22, 1, 0.36, 1] } },
    exit: { opacity: 0, x: reduceMotion ? 0 : (requiresOtp ? 12 : -12), transition: { duration: reduceMotion ? 0 : 0.16 } }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="login-page-container">
        <Storefront verifying={requiresOtp} />
        <main className="login-right-panel">
          <div className="login-form-container">
            <SignInBrand verifying={requiresOtp} />
            <AnimatePresence initial={false} mode="wait">
              {view === 'login' && (
                <motion.form key="login" className="mart-stage" variants={formVariants} initial="hidden" animate="visible" exit="exit"
                  noValidate onSubmit={handleLoginSubmit} aria-labelledby="login-title" aria-busy={isLoading}>
                  <h1 className="login-title-header" id="login-title">
                    Welcome back <span className="mart-wave" aria-hidden="true">👋</span>
                  </h1>
                  <p className="login-subtitle">Sign in to your Vishal Mega Mart account.</p>

                  <div className="mart-form-body">
                    {successMsg && (
                      <div className="mart-success" role="status">
                        <ShieldCheck size={18} aria-hidden="true" />
                        {successMsg}
                      </div>
                    )}

                    <div className="login-form-group mart-enter-item">
                      <div className="login-input-wrapper">
                        <label className="login-input-wrapper-label" htmlFor="username">Username</label>
                        <UserRound className="mart-field-icon" size={16} aria-hidden="true" />
                        <input ref={usernameRef} id="username" name="username" autoComplete="username"
                          type="text"
                          required
                          className="login-input"
                          placeholder="Enter your username"
                          value={username}
                          autoCorrect="off"
                          autoCapitalize="none"
                          spellCheck={false}
                          enterKeyHint="next"
                          readOnly={isLoading}
                          aria-invalid={!!errors.username}
                          aria-describedby={errors.username ? 'username-error' : undefined}
                          onChange={e => {
                            setUsername(e.target.value);
                            if (errors.username) handleFocus('username');
                          }}
                          onFocus={() => handleFocus('username')}
                        />
                      </div>
                      {errors.username && <span id="username-error" role="alert" className="login-error-text">{errors.username}</span>}
                    </div>

                    <div className="login-form-group mart-enter-item">
                      <div className="login-input-wrapper">
                        <label className="login-input-wrapper-label" htmlFor="password">Password</label>
                        <LockKeyhole className="mart-field-icon" size={16} aria-hidden="true" />
                        <input ref={passwordRef} id="password" name="password" autoComplete="current-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          className="login-input"
                          placeholder="Enter your password"
                          autoFocus={Boolean(username)}
                          enterKeyHint="done"
                          value={password}
                          readOnly={isLoading}
                          aria-invalid={!!errors.password}
                          aria-describedby={errors.password ? 'password-error' : undefined}
                          onChange={e => {
                            setPassword(e.target.value);
                            if (errors.password) handleFocus('password');
                          }}
                          onFocus={() => handleFocus('password')}
                        />
                        <button className="mart-eye" type="button" aria-pressed={showPassword} aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)}>
                          {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                      {errors.password && <span id="password-error" role="alert" className="login-error-text">{errors.password}</span>}
                    </div>

                    {errors.form && <div role="alert" className="login-error-text">{errors.form}</div>}
                    <div className="login-action-row mart-enter-item">
                      <SubmitButton loading={isLoading} />
                    </div>
                    <p className="mart-auth-note mart-enter-item">
                      <LockKeyhole size={12} aria-hidden="true" />
                      Authorized personnel only · Role-based access
                    </p>
                  </div>
                </motion.form>
              )}

              {requiresOtp && (
                <motion.form key="verify" className="mart-stage" variants={formVariants} initial="hidden" animate="visible" exit="exit"
                  onSubmit={handleLoginSubmit} aria-labelledby="verify-title" aria-busy={isLoading}>
                  <h1 className="login-title-header" id="verify-title">Verify your identity</h1>
                  <p className="login-subtitle" id="verify-hint">
                    Enter the 6-digit code from your authenticator app for <strong>{username.trim()}</strong>.
                  </p>
                  <div className="mart-form-body">
                    <AuthenticatorCode
                      value={otpCode}
                      loading={isLoading}
                      error={errors.otpCode || errors.form}
                      onChange={code => {
                        setOtpCode(code);
                        if (errors.otpCode || errors.form) setErrors({});
                      }}
                    />
                    <SubmitButton loading={isLoading} verifying />
                    <button className="mart-back" type="button" disabled={isLoading} onClick={backToLogin}>
                      <ArrowLeft size={16} aria-hidden="true" /> Back to sign in
                    </button>
                  </div>
                </motion.form>
              )}

              {view === 'forgot' && (
                <motion.div key="forgot" className="mart-stage" variants={formVariants} initial="hidden" animate="visible" exit="exit">
                  <div className="login-title-header">Reset <span>Password</span></div>
                  
                  <form className="mart-form-body" onSubmit={handleForgotSubmit}>
                    <div className="login-form-group">
                      <div className="login-input-wrapper">
                        <span className="login-input-wrapper-label">Email / User Name</span>
                        <input
                          type="text"
                          className="login-input"
                          placeholder="Enter your email address"
                          value={forgotUsername}
                          onChange={(e) => setForgotUsername(e.target.value)}
                          onFocus={() => handleFocus('forgotUsername')}
                        />
                        <ShieldCheck size={16} className="input-icon" />
                      </div>
                      {errors.forgotUsername && <span role="alert" className="login-error-text">{errors.forgotUsername}</span>}
                    </div>

                    {errors.form && <div role="alert" className="login-error-text" style={{ marginBottom: '16px' }}>{errors.form}</div>}
                    {successMsg && <div style={{ color: '#10B981', fontSize: '13px', marginBottom: '16px' }}>{successMsg}</div>}
                    
                    <div className="login-action-row" style={{ justifyContent: 'flex-end' }}>
                      <button type="submit" className="login-btn" disabled={isLoading}>
                        {isLoading ? 'Sending...' : 'Send Reset Link'}
                      </button>
                    </div>

                    <div style={{ marginTop: '24px', textAlign: 'center' }}>
                      <button type="button" className="login-link" style={{ display: 'inline-flex', alignItems: 'center' }} onClick={() => setView('login')}>
                        <ArrowLeft size={14} style={{ marginRight: '6px' }} /> Back to Sign In
                      </button>
                    </div>
                  </form>
                </motion.div>
              )}

              {view === 'change' && (
                <motion.div key="change" className="mart-stage" variants={formVariants} initial="hidden" animate="visible" exit="exit">
                  <div className="login-title-header">Change <span>Password</span></div>
                  
                  <form className="mart-form-body" onSubmit={handleChangePassSubmit}>
                    <div className="login-form-group">
                      <div className="login-input-wrapper">
                        <span className="login-input-wrapper-label">Email / User Name</span>
                        <input
                          type="text"
                          className="login-input"
                          placeholder="Enter your username"
                          value={changeUsername}
                          onChange={(e) => setChangeUsername(e.target.value)}
                          onFocus={() => handleFocus('changeUsername')}
                        />
                      </div>
                    </div>

                    <div className="login-form-group">
                      <div className="login-input-wrapper">
                        <span className="login-input-wrapper-label">Old Password</span>
                        <input
                          type="password"
                          className="login-input"
                          placeholder="Enter old password"
                          value={oldPassword}
                          onChange={(e) => setOldPassword(e.target.value)}
                          onFocus={() => handleFocus('oldPassword')}
                        />
                      </div>
                    </div>

                    <div className="login-form-group">
                      <div className="login-input-wrapper">
                        <span className="login-input-wrapper-label">New Password</span>
                        <input
                          type={showPassword ? "text" : "password"}
                          className="login-input"
                          placeholder="Enter new password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          onFocus={() => handleFocus('newPassword')}
                        />
                        <Key size={16} className="input-icon" style={{ right: '36px' }} />
                        {showPassword ? (
                          <EyeOff size={16} className="input-icon" onClick={() => setShowPassword(false)} />
                        ) : (
                          <Eye size={16} className="input-icon" onClick={() => setShowPassword(true)} />
                        )}
                      </div>
                    </div>

                    {errors.form && <div role="alert" className="login-error-text" style={{ marginBottom: '16px' }}>{errors.form}</div>}
                    {successMsg && <div style={{ color: '#10B981', fontSize: '13px', marginBottom: '16px' }}>{successMsg}</div>}
                    
                    <div className="login-action-row" style={{ justifyContent: 'flex-end' }}>
                      <button type="submit" className="login-btn" disabled={isLoading}>
                        {isLoading ? 'Updating...' : 'Update Password'}
                      </button>
                    </div>

                    <div style={{ marginTop: '24px', textAlign: 'center' }}>
                      <button type="button" className="login-link" style={{ display: 'inline-flex', alignItems: 'center' }} onClick={() => setView('login')}>
                        <ArrowLeft size={14} style={{ marginRight: '6px' }} /> Back to Sign In
                      </button>
                    </div>
                  </form>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          
          {/* Footer */}
          <footer className="login-footer-container">
            <span className="login-footer-copy">&copy; {APP_INFO.DEFAULT_YEAR} {APP_INFO.COMPANY} · v{APP_INFO.VERSION}</span>
            <span className="mart-credit">
              <span className="mart-credit-label">Developed by</span>{' '}
              <img src="/assets/images/vyapti_logo.png" alt="TeCMi Vyapti" className="login-footer-logo" />
            </span>
          </footer>

        </main>

        {/* Animated Auth Status Modal (Warning for Deactivated, Welcome for Unassigned) */}
        <AnimatePresence>
          {modalConfig.isOpen && (
            <motion.div 
              className="auth-modal-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalConfig(prev => ({ ...prev, isOpen: false }))}
            >
              <motion.div 
                className={`auth-modal-card ${modalConfig.type}`}
                initial={{ scale: 0.9, opacity: 0, y: 20 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                exit={{ scale: 0.92, opacity: 0, y: 15 }}
                transition={{ type: "spring", stiffness: 350, damping: 25 }}
                onClick={(e) => e.stopPropagation()}
              >
                {/* Decorative Top Accent */}
                <div className={`auth-modal-accent-bar ${modalConfig.type}`} />

                {/* Close Button */}
                <button 
                  type="button"
                  className="auth-modal-close-btn"
                  onClick={() => setModalConfig(prev => ({ ...prev, isOpen: false }))}
                  aria-label="Close"
                >
                  <X size={18} />
                </button>

                {/* Icon Badge */}
                <div className={`auth-modal-icon-badge ${modalConfig.type}`}>
                  {modalConfig.type === 'warning' ? (
                    <ShieldAlert size={36} color="#EF5350" strokeWidth={2.2} />
                  ) : (
                    <Store size={36} color="#3B82F6" strokeWidth={2.2} />
                  )}
                </div>

                {/* Badge Chip */}
                <div className={`auth-modal-chip ${modalConfig.type}`}>
                  {modalConfig.type === 'warning' ? (
                    <AlertTriangle size={13} style={{ marginRight: '6px' }} />
                  ) : (
                    <Sparkles size={13} style={{ marginRight: '6px' }} />
                  )}
                  {modalConfig.badge}
                </div>

                {/* Title */}
                <h3 className="auth-modal-title">{modalConfig.title}</h3>

                {/* Message Body */}
                <p className="auth-modal-message">{modalConfig.message}</p>

                {/* Help Tip */}
                <div className="auth-modal-tip-box">
                  {modalConfig.type === 'warning' ? (
                    <span><strong>Need assistance?</strong> {modalConfig.tipText || 'Contact your Store Admin for your access.'}</span>
                  ) : (
                    <span><strong>Next step:</strong> {modalConfig.tipText || 'Try contacting your Store Admin for store assignment.'}</span>
                  )}
                </div>

                {/* Action Button */}
                <button 
                  type="button"
                  className={`auth-modal-action-btn ${modalConfig.type}`}
                  onClick={() => setModalConfig(prev => ({ ...prev, isOpen: false }))}
                >
                  {modalConfig.buttonText || 'Understood'}
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </MotionConfig>
  );
}
