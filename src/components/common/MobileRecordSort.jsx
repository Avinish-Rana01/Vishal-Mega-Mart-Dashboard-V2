import React from 'react';
import { ArrowDown, ArrowUp, ChevronDown } from 'lucide-react';

// Keep the three common choices one tap away. Promote any other active field
// to a chip so that tapping it again can reverse or reset the order.
export default function MobileRecordSort({ fields, active, direction, onSort }) {
  const current = fields.find(field => field.key === active);
  const chips = fields.slice(0, 3);
  if (current && !chips.includes(current)) chips[2] = current;
  const Direction = direction === 'desc' ? ArrowDown : ArrowUp;

  return (
    <div className="vmm-record-sort" role="group" aria-label="Sort records">
      <span>Sort</span>
      {chips.map(({ key, label }) => (
        <button key={key} type="button" aria-pressed={active === key}
          onClick={() => onSort(key)}>
          {label}
          {active === key && <Direction size={14} aria-label={direction === 'desc' ? 'Descending' : 'Ascending'} />}
        </button>
      ))}
      {fields.length > 3 && (
        <label>
          More <ChevronDown size={14} aria-hidden="true" />
          <select aria-label="More sort fields" value="" onChange={e => onSort(e.target.value)}>
            <option value="" disabled>Sort by</option>
            {fields.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
      )}
    </div>
  );
}
