import React, { useState } from 'react';
import { Info } from 'lucide-react';
import './InfoNoteToggle.css';

/**
 * InfoNoteToggle — Reusable Vendor-Discrepancy-style soft-blue info pill
 * with click-to-toggle open/closed behavior.
 *
 * Props:
 *   defaultOpen  {boolean}   — initial state: true (active/expanded) or false (inactive/icon only)
 *   collapsible  {boolean}   — whether clicking toggles the pill open/closed (default: true)
 *   text         {ReactNode} — shorthand content (or pass children)
 *   iconSize     {number}    — Lucide Info icon size (default: 12)
 */
export default function InfoNoteToggle({
  defaultOpen = true,
  collapsible = true,
  text = null,
  children = null,
  iconSize = 12,
  className = '',
  style = {}
}) {
  const [isOpen, setIsOpen] = useState(Boolean(defaultOpen));
  const content = children ?? text;

  if (!collapsible) {
    return (
      <span
        className={`vmm-info-note-toggle is-open is-static ${className}`.trim()}
        style={style}
      >
        <Info size={iconSize} strokeWidth={2.2} className="vmm-info-note-icon" aria-hidden="true" />
        <span className="vmm-info-note-text">{content}</span>
      </span>
    );
  }

  return (
    <button
      type="button"
      className={`vmm-info-note-toggle${isOpen ? ' is-open' : ''} ${className}`.trim()}
      style={style}
      onClick={() => setIsOpen((prev) => !prev)}
      aria-expanded={isOpen}
      aria-label={isOpen ? 'Hide info note' : 'Show info note'}
      title={isOpen ? 'Click to hide info' : 'Click to show info'}
    >
      <Info size={iconSize} strokeWidth={2.2} className="vmm-info-note-icon" aria-hidden="true" />
      {isOpen && <span className="vmm-info-note-text">{content}</span>}
    </button>
  );
}
