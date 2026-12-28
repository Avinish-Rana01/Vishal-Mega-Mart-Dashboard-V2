import { useState, useCallback, useRef } from 'react';
import { getActiveUserId } from '../services/stockService';

function isSameOriginUrl(urlString) {
  try {
    const resolved = new URL(urlString, window.location.href);
    return resolved.origin === window.location.origin;
  } catch {
    return true;
  }
}

/**
 * Custom hook for triggering true native browser streaming downloads via a hidden iframe.
 * - Bytes stream straight to disk in Chrome's Downloads manager (no JS Blob buffering).
 * - On same-origin, closes the progress bar the instant `vmm_download_token` cookie arrives.
 * - On cross-origin (e.g. local Vite -> API server), hands off cleanly to the browser download bar
 *   instead of hanging at 90% for 3 minutes.
 */
export const useStreamingExport = () => {
  const [isExporting, setIsExporting] = useState(false);
  const [progressPercent, setProgressPercent] = useState(0);
  const [exportError, setExportError] = useState(null);

  const timerRef = useRef(null);
  const resetTimeoutRef = useRef(null);

  const clearTimers = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (resetTimeoutRef.current) {
      clearTimeout(resetTimeoutRef.current);
      resetTimeoutRef.current = null;
    }
  }, []);

  const cancelExport = useCallback(() => {
    clearTimers();
    const iframe = document.getElementById('vmm-download-frame');
    if (iframe) {
      try {
        iframe.contentWindow?.stop?.();
      } catch {
        // Cross-origin iframe blocks contentWindow.stop(); reset src & remove below
      }
      iframe.src = 'about:blank';
      iframe.remove();
    }
    setIsExporting(false);
    setProgressPercent(0);
  }, [clearTimers]);

  const startExport = useCallback(async ({
    downloadUrl,
    fileName = 'Report.xlsx',
    totalRecords = 0,
    onSuccess,
    onError,
    onNoData
  }) => {
    clearTimers();
    setIsExporting(true);
    setProgressPercent(10);
    setExportError(null);

    try {
      const uid = getActiveUserId();
      let targetUrl = downloadUrl;
      if (uid && typeof targetUrl === 'string') {
        const lower = targetUrl.toLowerCase();
        if (!lower.includes('userid=') && !lower.includes('user_id=')) {
          const sep = targetUrl.includes('?') ? '&' : '?';
          targetUrl = `${targetUrl}${sep}userId=${encodeURIComponent(uid)}`;
        }
      }

      // Trigger true native browser streaming download immediately via persistent hidden iframe.
      let iframe = document.getElementById('vmm-download-frame');
      if (!iframe) {
        iframe = document.createElement('iframe');
        iframe.id = 'vmm-download-frame';
        iframe.style.display = 'none';
        document.body.appendChild(iframe);
      }

      // Unique token echoed by backend in Set-Cookie with the first streamed response packet
      const token = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const tokenSep = targetUrl.includes('?') ? '&' : '?';
      const sameOrigin = isSameOriginUrl(targetUrl);
      iframe.src = `${targetUrl}${tokenSep}downloadToken=${token}`;

      const finishBar = () => {
        clearTimers();
        setProgressPercent(100);
        resetTimeoutRef.current = setTimeout(() => {
          setIsExporting(false);
          setProgressPercent(0);
        }, 300);
      };

      const startedAt = Date.now();
      // Same-origin reads cookie on first packet (180s max safety fallback).
      // Cross-origin cannot read API host cookies, so hand off smoothly to Chrome's download bar after 3.5s.
      const maxWaitMs = sameOrigin ? 180000 : 3500;

      timerRef.current = setInterval(() => {
        const firstPacketArrived = sameOrigin && document.cookie
          .split('; ')
          .some((c) => c === `vmm_download_token=${token}`);

        if (firstPacketArrived || Date.now() - startedAt >= maxWaitMs) {
          finishBar();
          return;
        }

        setProgressPercent((prev) => (prev >= 90 ? prev : prev + Math.max(1, Math.round((90 - prev) * 0.1))));
      }, 200);

      if (onSuccess) onSuccess();
    } catch (err) {
      clearTimers();
      console.error('Export trigger failed:', err);
      setExportError(err.message || 'Export failed.');
      setIsExporting(false);
      setProgressPercent(0);
      if (onError) onError(err);
    }
  }, [clearTimers]);

  return {
    isExporting,
    progressPercent,
    exportError,
    startExport,
    cancelExport
  };
};

export default useStreamingExport;
