import React, { useLayoutEffect, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import './PostLoginReveal.css';

const DEFAULT_START_HEIGHT = 148;
const VMM_ASPECT_RATIO = 288 / 308;
const DOCK_HANDOFF_MS = 1740;
const INTERACTIVE_UNLOCK_MS = 2450;
const TOTAL_DURATION_MS = 3250;

function computeFlightVars(startHeight) {
  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 720;
  const targetEl = document.querySelector('.vmm-top-header .vmm-brand-logo-icon');

  let dockX = 96;
  let dockY = 26;
  let targetH = 28;

  if (targetEl) {
    const rect = targetEl.getBoundingClientRect();
    targetH = rect.height > 0 ? rect.height : 28;
    const targetW = rect.width > 0 ? rect.width : targetH * VMM_ASPECT_RATIO;
    dockX = rect.left + targetW / 2;
    dockY = rect.top + targetH / 2;
  }

  const maxCornerDist = Math.hypot(
    Math.max(dockX, vw - dockX),
    Math.max(dockY, vh - dockY)
  );

  return {
    dx: dockX - vw / 2,
    dy: dockY - vh / 2,
    scale: targetH / startHeight,
    dockX,
    dockY,
    irisMax: Math.ceil(maxCornerDist + 240),
  };
}

export default function PostLoginReveal({ onComplete }) {
  const overlayRef = useRef(null);
  const logoRef = useRef(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const [playing, setPlaying] = useState(false);
  const [interactive, setInteractive] = useState(false);

  useLayoutEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

    if (prefersReduced) {
      document.documentElement.removeAttribute('data-vmm-reveal-docking');
      onCompleteRef.current?.();
      return;
    }

    document.documentElement.setAttribute('data-vmm-reveal-docking', 'true');

    const applyMetrics = () => {
      const overlay = overlayRef.current;
      const logoEl = logoRef.current;
      if (!overlay) return;

      const measuredStartH = logoEl?.getBoundingClientRect().height || DEFAULT_START_HEIGHT;
      const { dx, dy, scale, dockX, dockY, irisMax } = computeFlightVars(measuredStartH);

      overlay.style.setProperty('--vmm-fly-dx', `${dx.toFixed(2)}px`);
      overlay.style.setProperty('--vmm-fly-dy', `${dy.toFixed(2)}px`);
      overlay.style.setProperty('--vmm-fly-scale', scale.toFixed(5));
      overlay.style.setProperty('--vmm-dock-x', `${dockX.toFixed(2)}px`);
      overlay.style.setProperty('--vmm-dock-y', `${dockY.toFixed(2)}px`);
      overlay.style.setProperty('--vmm-iris-max', `${irisMax}px`);
    };

    applyMetrics();

    const onResize = () => applyMetrics();
    window.addEventListener('resize', onResize);

    let raf1 = 0;
    let raf2 = 0;
    let dockTimer = 0;
    let interactiveTimer = 0;
    let finishTimer = 0;

    // Wait two painted frames so heavy destination layout commits don't eat early animation frames.
    raf1 = requestAnimationFrame(() => {
      applyMetrics();
      raf2 = requestAnimationFrame(() => {
        applyMetrics();
        setPlaying(true);

        dockTimer = window.setTimeout(() => {
          document.documentElement.removeAttribute('data-vmm-reveal-docking');
        }, DOCK_HANDOFF_MS);

        interactiveTimer = window.setTimeout(() => {
          setInteractive(true);
        }, INTERACTIVE_UNLOCK_MS);

        finishTimer = window.setTimeout(() => {
          document.documentElement.removeAttribute('data-vmm-reveal-docking');
          onCompleteRef.current?.();

          const mainEl = document.querySelector('main.vmm-dashboard-body');
          if (mainEl && (!document.activeElement || document.activeElement === document.body)) {
            mainEl.focus({ preventScroll: true });
          }
        }, TOTAL_DURATION_MS);
      });
    });

    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      window.removeEventListener('resize', onResize);
      window.clearTimeout(dockTimer);
      window.clearTimeout(interactiveTimer);
      window.clearTimeout(finishTimer);
      document.documentElement.removeAttribute('data-vmm-reveal-docking');
    };
  }, []);

  // Safety guard: ensure attribute is never leaked if parent unmounts abruptly.
  useEffect(() => {
    return () => {
      document.documentElement.removeAttribute('data-vmm-reveal-docking');
    };
  }, []);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={overlayRef}
      className={`vmm-reveal-overlay${playing ? ' is-playing' : ''}${interactive ? ' is-interactive' : ''}`}
      aria-hidden="true"
    >
      {/* Layer 1: Subtle frosted halo trailing just inside the expanding iris edge */}
      <div className="vmm-reveal-iris-frost" />

      {/* Layer 2: Theme pastel backdrop opening radially from the docked Top-Left logo */}
      <div className="vmm-reveal-iris-veil" />

      {/* Subtle ambient glow behind the center logo before takeoff */}
      <div className="vmm-reveal-center-aura" />

      {/* Top-left dock pulse where the logo merges into Header */}
      <div className="vmm-reveal-dock-ring" />

      {/* Crisp SVG Vishal Mega Mart logo that emerges at center and docks into Header */}
      <div ref={logoRef} className="vmm-reveal-logo">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="56 54 288 308"
          width="100%"
          height="100%"
          focusable="false"
        >
          <path fill="#0878B1" d="M62 94h71l67 120 67-120h71L200 356 62 94Z" />
          <path fill="#EB008B" d="M143 60h113l-56.5 109L143 60Z" />
        </svg>
      </div>
    </div>,
    document.body
  );
}
