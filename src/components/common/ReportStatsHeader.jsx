import React from 'react';
import { Calendar, MapPin, Tag } from 'lucide-react';
import './ReportStatsHeader.css';

export default function ReportStatsHeader({ storeName, leftLabel, leftValue, leftIcon, date, fromDate, toDate }) {
  // Determine date display string
  let dateDisplay = null;
  
  if (fromDate && toDate) {
    const cleanFrom = String(fromDate).split('T')[0].trim();
    const cleanTo = String(toDate).split('T')[0].trim();
    if (cleanFrom === cleanTo) {
      dateDisplay = (
        <div className="report-header-date">
          <Calendar size={16} />
          <span>DATE : <strong>{cleanFrom}</strong></span>
        </div>
      );
    } else {
      dateDisplay = (
        <div className="report-header-date">
          <Calendar size={16} />
          <span>FROM DATE : <strong>{fromDate}</strong></span>
          <span className="divider">|</span>
          <span>TO DATE : <strong>{toDate}</strong></span>
        </div>
      );
    }
  } else if (toDate) {
    const cleanTo = String(toDate).split('T')[0].trim();
    dateDisplay = (
      <div className="report-header-date">
        <Calendar size={16} />
        <span>TO DATE : <strong>{cleanTo}</strong></span>
      </div>
    );
  } else if (date) {
    dateDisplay = (
      <div className="report-header-date">
        <Calendar size={16} />
        <span>STOCK DATE : <strong>{date}</strong></span>
      </div>
    );
  }

  // Determine left display
  let leftDisplay = null;
  if (leftLabel && leftValue) {
    leftDisplay = (
      <div className="report-header-left">
        {leftIcon || <Tag size={16} />}
        <span>{leftLabel} : <strong>{leftValue}</strong></span>
      </div>
    );
  } else if (storeName) {
    leftDisplay = (
      <div className="report-header-left">
        <MapPin size={16} />
        <span>SELECTED STORE : <strong>{storeName}</strong></span>
      </div>
    );
  }

  return (
    <div className="report-stats-header-container premium-header">
      <div className="premium-left">
        {leftDisplay}
      </div>
      <div className="premium-right">
        {dateDisplay}
      </div>
    </div>
  );
}
