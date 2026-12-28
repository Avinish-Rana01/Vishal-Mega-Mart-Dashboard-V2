import React, { useEffect, useRef } from 'react';
import { RotateCcw, ArrowLeft, Search, Loader2 } from 'lucide-react';
import './ReportActionButton.css';

/**
 * ClearButton — Modern glassmorphism "reset/clear" pill button.
 * @param {Object} props
 * @param {Function} props.onClick - Click handler
 * @param {boolean} [props.disabled] - Disabled state
 * @param {string} [props.label] - Button text (default: "Clear")
 */
export const ClearButton = ({ onClick, disabled = false, label = 'Clear' }) => (
  <button
    type="button"
    className="report-action-btn report-action-btn--clear"
    onClick={onClick}
    disabled={disabled}
  >
    <RotateCcw size={14} />
    {label}
  </button>
);

/**
 * BackButton — Modern glassmorphism "navigate back" pill button.
 * @param {Object} props
 * @param {Function} props.onClick - Click handler (typically navigate(-1) or navigate('/path'))
 * @param {string} [props.label] - Button text (e.g. "Back to DC Summary")
 * @param {boolean} [props.disabled] - Disabled state
 */
export const BackButton = ({ onClick, label = 'Back', disabled = false }) => (
  <button
    type="button"
    className="report-action-btn report-action-btn--back"
    onClick={onClick}
    disabled={disabled}
  >
    <ArrowLeft size={14} />
    {label}
  </button>
);

/**
 * SearchButton — Modern vibrant blue gradient pill button matching VMM primary actions.
 * Supports optional custom icon, loading spinner, and variant classes.
 * @param {Object} props
 * @param {Function} props.onClick - Click handler
 * @param {boolean} [props.disabled] - Disabled state
 * @param {boolean} [props.loading] - Loading state (shows animated spinner and "Searching...")
 * @param {string} [props.label] - Button text (default: "Search")
 * @param {React.ReactNode} [props.icon] - Optional custom icon
 * @param {string} [props.className] - Optional custom class name
 */
export const SearchButton = ({ 
  onClick, 
  disabled = false, 
  loading = false, 
  label = 'Search', 
  icon, 
  className = '' 
}) => {
  const buttonRef = useRef(null);
  const onClickRef = useRef(onClick);
  onClickRef.current = onClick;
  const isBlockedRef = useRef(disabled || loading);
  isBlockedRef.current = disabled || loading;

  // Standardize Enter key to trigger Search across all report search cards
  useEffect(() => {
    const container = buttonRef.current?.closest('.report-search-body');
    if (!container) return;

    const handleEnterSearch = (e) => {
      if (e.key !== 'Enter') return;
      if (e.defaultPrevented || e.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (isBlockedRef.current) return;

      const target = e.target;
      if (target && target instanceof Element) {
        if (target.closest('textarea, button, a, [role="listbox"], [role="menu"], [role="option"]')) return;
        // Skip if a custom dropdown menu inside this search bar is currently open
        if (container.querySelector('.dropdown-menu, .searchable-dropdown-menu, .custom-select-options')) return;
      }

      e.preventDefault();
      onClickRef.current?.(e);
    };

    container.addEventListener('keydown', handleEnterSearch);
    return () => container.removeEventListener('keydown', handleEnterSearch);
  }, []);

  return (
    <button
      ref={buttonRef}
      type="button"
      className={`report-action-btn report-action-btn--search ${loading ? 'is-loading' : ''} ${className}`.trim()}
      onClick={onClick}
      disabled={disabled || loading}
    >
      {loading ? (
        <Loader2 size={14} className="report-btn-spinner" />
      ) : (
        icon !== undefined ? icon : <Search size={14} />
      )}
      {loading ? 'Searching...' : label}
    </button>
  );
};
