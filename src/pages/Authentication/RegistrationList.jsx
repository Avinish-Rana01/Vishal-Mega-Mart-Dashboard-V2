import React, { useEffect, useRef } from 'react';
import MobileRecordSort from '../../components/common/MobileRecordSort';

const labels = {
  User_Name: 'Username', User_Type: 'Role', Email_ID: 'Email', Is_Email_Required: 'Email updates',
  Store_Name: 'Store', Store_Code: 'Code', Store_Floor: 'Floor', Warehouse_Name: 'Warehouse',
  Wh_Code: 'Code', Wh_Name: 'Warehouse', Wh_Address: 'Address',
  Store_Manager: 'Store manager', Area_Manager: 'Area manager', State: 'State', City: 'City',
  ZFM: 'ZFM', LP: 'LP', Status: 'Status',
};

export default function RegistrationList({
  columns, rows, titleKey, sortColumn, sortDirection, onSortChange, getRowClassName, loading, search, pageIndex,
}) {
  const listRef = useRef(null);
  const lastPage = useRef(pageIndex);
  useEffect(() => {
    if (pageIndex !== lastPage.current && listRef.current.getBoundingClientRect().top < 0) {
      listRef.current.scrollIntoView({ block: 'start' });
    }
    lastPage.current = pageIndex;
  }, [pageIndex]);

  // The four directories define their ID first. Use the same column renderers
  // as the table for API field aliases, account badges and action callbacks.
  const id = columns[0];
  const byKey = Object.fromEntries(columns.map(column => [column.key, column]));
  const code = byKey.Store_Code || byKey.Wh_Code;
  const details = columns.filter(col => ![id.key, titleKey, 'Status', 'actions'].includes(col.key));
  const visibleDetails = details.filter(col => col !== code);
  const fields = [id, byKey[titleKey], byKey.Status, ...details].map(col => ({
    key: col.key, label: col === id ? 'ID' : labels[col.key] || col.label,
  }));
  const sort = key => {
    if (key !== sortColumn) onSortChange(key, 'asc');
    else if (sortDirection === 'asc') onSortChange(key, 'desc');
    else onSortChange(null, null);
  };

  return (
    <div className="vmm-record-list" ref={listRef} aria-busy={loading}>
      <MobileRecordSort fields={fields} active={sortColumn} direction={sortDirection} onSort={sort} />
      {!rows.length && (
        <p className="vmm-record-empty" role="status">
          {loading ? 'Loading records…' : search.trim() ? 'No matching records found.' : 'No records available.'}
        </p>
      )}
      {rows.map((row, index) => {
        const cell = col => col.render ? col.render(row[col.key], row, index) : row[col.key];
        const rowId = row[id.key] ?? row[id.key[0].toLowerCase() + id.key.slice(1)] ?? row.wh_ID ?? index;
        return (
          <article className={`vmm-record ${getRowClassName?.(row) || ''}`} key={rowId}>
            <div className="vmm-record-heading">
              <h3>
                {code && <small>{cell(code)}</small>}
                {cell(byKey[titleKey])}
              </h3>
              {cell(byKey.Status)}
            </div>
            <dl className="vmm-record-details">
              {visibleDetails.map(col => (
                <div key={col.key} className={['Email_ID', 'Wh_Address'].includes(col.key) ? 'wide' : undefined}>
                  <dt>{labels[col.key] || col.label}</dt>
                  <dd>{cell(col)}</dd>
                </div>
              ))}
            </dl>
            <div className="vmm-record-actions">
              <span>{id.label} · {cell(id)}</span>
              {cell(byKey.actions)}
            </div>
          </article>
        );
      })}
    </div>
  );
}
