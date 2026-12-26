import React from 'react';
import './NewYearTheme.css';

/**
 * 🌟 MASTER NEW YEAR FESTIVE THEME TOGGLE 🌟
 * - Set to `true`  -> New Year theme renders in Header & Sidebar.
 * - Set to `false` -> Completely disabled (returns null, 0 DOM nodes, 0 CPU).
 */
export const IS_NEW_YEAR_THEME_ENABLED = false;

/**
 * Geometric 4-Point Starburst Sparkle SVG
 */
export const Starburst = ({ size = 20, primaryColor = '#f59e0b', coreColor = '#fef08a' }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M16 1 C17.2 10.2, 21.8 14.8, 31 16 C21.8 17.2, 17.2 21.8, 16 31 C14.8 21.8, 10.2 17.2, 1 16 C10.2 14.8, 14.8 10.2, 16 1 Z"
      fill={primaryColor}
    />
    <path
      d="M16 7 C16.6 12.2, 19.8 15.4, 25 16 C19.8 16.6, 16.6 19.8, 16 25 C15.4 19.8, 12.2 16.6, 7 16 C12.2 15.4, 15.4 12.2, 16 7 Z"
      fill={coreColor}
    />
    <circle cx="7" cy="7" r="1.3" fill={primaryColor} opacity="0.85" />
    <circle cx="25" cy="25" r="1.1" fill={primaryColor} opacity="0.75" />
  </svg>
);

/**
 * Fine Champagne & Royal-Blue Firework Spray SVG framing the Header Greeting
 */
export const HeaderSparkleSpray = ({ flip = false }) => (
  <svg
    viewBox="0 0 34 30"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    style={{ width: '100%', height: '100%', transform: flip ? 'scaleX(-1)' : undefined }}
  >
    {/* Radiating celebration arcs */}
    <path d="M29 15 Q 20 11, 13 6" stroke="#d97706" strokeWidth="1.25" strokeLinecap="round" strokeOpacity="0.78" />
    <path d="M29 15 Q 19 15, 9 15" stroke="#2563eb" strokeWidth="1.15" strokeLinecap="round" strokeOpacity="0.7" />
    <path d="M29 15 Q 20 19, 13 24" stroke="#f59e0b" strokeWidth="1.2" strokeLinecap="round" strokeOpacity="0.78" />

    {/* Starburst tips */}
    <path d="M10 4 L10.8 6.2 L13 7 L10.8 7.8 L10 10 L9.2 7.8 L7 7 L9.2 6.2 Z" fill="#f59e0b" />
    <path d="M6 13 L6.6 14.4 L8 15 L6.6 15.6 L6 17 L5.4 15.6 L4 15 L5.4 14.4 Z" fill="#2563eb" />
    <circle cx="11.5" cy="24.5" r="1.4" fill="#e11d48" opacity="0.8" />
    <circle cx="20" cy="7.5" r="1.2" fill="#fbbf24" />
  </svg>
);

/**
 * Minimal Confetti & Sparkle Cluster SVG for Header Peripheral Accents
 */
export const ConfettiSparkleCluster = ({ flip = false }) => (
  <svg
    viewBox="0 0 48 34"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    style={{ width: '100%', height: '100%', transform: flip ? 'scaleX(-1)' : undefined }}
  >
    {/* Tilted Metallic Confetti Ribbons */}
    <rect x="26" y="7" width="5" height="2" rx="1" transform="rotate(-24 26 7)" fill="#3b82f6" opacity="0.65" />
    <rect x="10" y="21" width="5" height="2" rx="1" transform="rotate(28 10 21)" fill="#d97706" opacity="0.7" />
    <circle cx="24" cy="25" r="1.4" fill="#0ea5e9" opacity="0.65" />
    <circle cx="38" cy="12" r="1.3" fill="#fbbf24" opacity="0.8" />
    <path d="M16 7 L16.9 10.1 L20 11 L16.9 11.9 L16 15 L15.1 11.9 L12 11 L15.1 10.1 Z" fill="#f59e0b" opacity="0.85" />
  </svg>
);

/**
 * Full New Year Header Festive Overlay
 */
export const NewYearHeaderDecorations = ({ enabled = IS_NEW_YEAR_THEME_ENABLED }) => {
  if (!enabled) return null;

  return (
    <div className="ny-header-decorations" aria-hidden="true">
      {/* Subtle Peripheral Confetti */}
      <div className="ny-header-confetti-left">
        <ConfettiSparkleCluster />
      </div>

      {/* Cohesive Centered Greeting: Spray + "Happy New Year" + Sapphire/Gold 2027 Badge + Spray */}
      <div className="ny-header-centerpiece">
        <div className="ny-header-spray">
          <HeaderSparkleSpray />
        </div>

        <div className="ny-header-greeting-wrap">
          <span className="ny-header-greeting">Happy New Year</span>
          <span className="ny-header-year-pill">2027</span>
        </div>

        <div className="ny-header-spray ny-header-spray--right">
          <HeaderSparkleSpray flip />
        </div>
      </div>

      {/* Subtle Peripheral Confetti */}
      <div className="ny-header-confetti-right">
        <ConfettiSparkleCluster flip />
      </div>
    </div>
  );
};

/**
 * Sidebar Celebration Canvas:
 * - Renders gentle golden/ice-blue confetti, rising champagne bubbles, and soft radial bursts.
 * - Clamped strictly within the 65px sidebar width.
 * - Honors `prefers-reduced-motion` (draws static celebratory sparkles, zero loop),
 *   pauses when `document.hidden`, and pauses when off-screen via `contentvisibilityautostatechange`.
 */
export const NewYearSidebarCanvas = () => {
  const canvasRef = React.useRef(null);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let prefersReduced = Boolean(motionQuery?.matches);

    let animId = null;
    let isSkipped = false;
    let width = 65;
    let height = 600;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const COLORS = ['#fef08a', '#fbbf24', '#7dd3fc', '#ffffff', '#fda4af'];

    const resize = () => {
      const parent = canvas.parentElement;
      if (parent) {
        width = parent.clientWidth || 65;
        height = parent.clientHeight || 600;
      }
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);
    };

    resize();
    window.addEventListener('resize', resize);

    // Seed gentle falling metallic confetti ribbons
    const confetti = Array.from({ length: 14 }, (_, i) => ({
      x: 6 + ((i * 19) % Math.max(20, width - 12)),
      y: (i * 47) % Math.max(200, height),
      vy: 0.28 + (i % 4) * 0.11,
      swayAmp: 0.25 + (i % 3) * 0.12,
      phase: i * 0.85,
      size: 2.2 + (i % 3) * 0.8,
      rotation: (i * 0.6) % Math.PI,
      rotSpeed: (i % 2 === 0 ? 1 : -1) * 0.025,
      color: COLORS[i % COLORS.length],
      alpha: 0.55 + (i % 3) * 0.12,
    }));

    // Seed subtle rising champagne effervescence bubbles
    const bubbles = Array.from({ length: 10 }, (_, i) => ({
      x: 8 + ((i * 17 + 7) % Math.max(20, width - 16)),
      y: (i * 63) % Math.max(200, height),
      vy: -(0.32 + (i % 3) * 0.14),
      r: 1.1 + (i % 2) * 0.7,
      alpha: 0.3 + (i % 3) * 0.12,
    }));

    // Soft celebratory starburst sparks
    const sparks = [];
    let burstCooldown = 65;

    const spawnMiniBurst = () => {
      const cx = 14 + Math.random() * Math.max(16, width - 28);
      const cy = Math.max(140, height * 0.35) + Math.random() * Math.max(80, height * 0.45);
      const color = COLORS[Math.floor(Math.random() * 3)];
      const count = 8;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.25;
        const speed = 0.7 + Math.random() * 0.65;
        sparks.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          decay: 0.02 + Math.random() * 0.01,
          color,
        });
      }
    };

    const drawStaticFrame = () => {
      ctx.clearRect(0, 0, width, height);
      for (const piece of confetti) {
        ctx.save();
        ctx.globalAlpha = piece.alpha * 0.8;
        ctx.translate(piece.x, piece.y);
        ctx.rotate(piece.rotation);
        ctx.fillStyle = piece.color;
        ctx.fillRect(-piece.size, -piece.size * 0.45, piece.size * 2, piece.size * 0.9);
        ctx.restore();
      }
      for (const b of bubbles) {
        ctx.save();
        ctx.globalAlpha = b.alpha;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fillStyle = '#fef08a';
        ctx.fill();
        ctx.restore();
      }
    };

    let lastTime = performance.now();

    const stopLoop = () => {
      if (animId !== null) {
        cancelAnimationFrame(animId);
        animId = null;
      }
    };

    const tick = (now) => {
      if (prefersReduced || document.hidden || isSkipped) {
        animId = null;
        return;
      }

      const delta = Math.min((now - lastTime) / 16.67, 2.5);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      // Update & draw rising champagne bubbles
      for (const b of bubbles) {
        b.y += b.vy * delta;
        if (b.y < -8) {
          b.y = height + 8;
          b.x = 8 + Math.random() * Math.max(20, width - 16);
        }
        ctx.save();
        ctx.globalAlpha = b.alpha;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fillStyle = '#fef08a';
        ctx.fill();
        ctx.restore();
      }

      // Update & draw falling metallic confetti
      for (const piece of confetti) {
        piece.phase += 0.03 * delta;
        piece.y += piece.vy * delta;
        piece.x += Math.sin(piece.phase) * piece.swayAmp * delta;
        piece.rotation += piece.rotSpeed * delta;

        if (piece.x < 5) piece.x = 5;
        else if (piece.x > width - 5) piece.x = width - 5;

        if (piece.y > height + 10) {
          piece.y = -10;
          piece.x = 6 + Math.random() * Math.max(20, width - 12);
        }

        ctx.save();
        ctx.globalAlpha = piece.alpha;
        ctx.translate(piece.x, piece.y);
        ctx.rotate(piece.rotation);
        ctx.fillStyle = piece.color;
        ctx.fillRect(-piece.size, -piece.size * 0.45, piece.size * 2, piece.size * 0.9);
        ctx.restore();
      }

      // Gentle occasional celebratory burst
      burstCooldown -= delta;
      if (burstCooldown <= 0) {
        spawnMiniBurst();
        burstCooldown = 140 + Math.random() * 90;
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.x += sp.vx * delta;
        sp.y += sp.vy * delta;
        sp.vy += 0.018 * delta;
        sp.life -= sp.decay * delta;

        if (sp.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.globalAlpha = sp.life * 0.85;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 1.3, 0, Math.PI * 2);
        ctx.fillStyle = sp.color;
        ctx.fill();
        ctx.restore();
      }

      animId = requestAnimationFrame(tick);
    };

    const startLoopIfAllowed = () => {
      if (prefersReduced) {
        stopLoop();
        drawStaticFrame();
        return;
      }
      if (!document.hidden && !isSkipped && animId === null) {
        lastTime = performance.now();
        animId = requestAnimationFrame(tick);
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        startLoopIfAllowed();
      }
    };

    const onMotionChange = (e) => {
      prefersReduced = e.matches;
      startLoopIfAllowed();
    };

    const parentContainer = canvas.parentElement;
    const onContentVisibilityChange = (e) => {
      isSkipped = Boolean(e.skipped);
      if (isSkipped) stopLoop();
      else startLoopIfAllowed();
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    motionQuery?.addEventListener?.('change', onMotionChange);
    parentContainer?.addEventListener('contentvisibilityautostatechange', onContentVisibilityChange);

    startLoopIfAllowed();

    return () => {
      stopLoop();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      motionQuery?.removeEventListener?.('change', onMotionChange);
      parentContainer?.removeEventListener('contentvisibilityautostatechange', onContentVisibilityChange);
    };
  }, []);

  return <canvas ref={canvasRef} className="ny-sidebar-canvas" aria-hidden="true" />;
};

/**
 * Champagne Flutes Toast Emblem SVG for Bottom of Sidebar
 */
export const ChampagneToastIcon = ({ size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
    {/* Sparkle above glasses */}
    <path d="M24 3 L25.2 7.2 L29.4 8.4 L25.2 9.6 L24 13.8 L22.8 9.6 L18.6 8.4 L22.8 7.2 Z" fill="#fef08a" />
    <circle cx="15" cy="9" r="1.2" fill="#7dd3fc" />
    <circle cx="33" cy="9" r="1.2" fill="#fbbf24" />

    {/* Left Champagne Flute (tilted slightly right) */}
    <g transform="rotate(-12 18 28)">
      <path d="M13 15 L22 15 L20.5 27 C20 30, 15 30, 14.5 27 Z" fill="#fef08a" fillOpacity="0.32" stroke="#fde047" strokeWidth="1.4" />
      <path d="M14.2 21 L20.8 21 L20.2 27 C19.8 29.2, 15.2 29.2, 14.8 27 Z" fill="#fbbf24" fillOpacity="0.75" />
      <line x1="17.5" y1="29.5" x2="17.5" y2="39" stroke="#fde047" strokeWidth="1.5" />
      <line x1="13.5" y1="39.5" x2="21.5" y2="39.5" stroke="#fde047" strokeWidth="1.8" strokeLinecap="round" />
    </g>

    {/* Right Champagne Flute (tilted slightly left) */}
    <g transform="rotate(12 30 28)">
      <path d="M26 15 L35 15 L33.5 27 C33 30, 28 30, 27.5 27 Z" fill="#fef08a" fillOpacity="0.32" stroke="#fde047" strokeWidth="1.4" />
      <path d="M27.2 21 L33.8 21 L33.2 27 C32.8 29.2, 28.2 29.2, 27.8 27 Z" fill="#fbbf24" fillOpacity="0.75" />
      <line x1="30.5" y1="29.5" x2="30.5" y2="39" stroke="#fde047" strokeWidth="1.5" />
      <line x1="26.5" y1="39.5" x2="34.5" y2="39.5" stroke="#fde047" strokeWidth="1.8" strokeLinecap="round" />
    </g>
  </svg>
);

/**
 * Full New Year Sidebar Festive Overlay
 */
export const NewYearSidebarDecorations = ({ enabled = IS_NEW_YEAR_THEME_ENABLED }) => {
  if (!enabled) return null;

  return (
    <div className="ny-sidebar-decorations" aria-hidden="true">
      <NewYearSidebarCanvas />

      <div className="ny-sidebar-star-1">
        <Starburst size={18} primaryColor="#fbbf24" coreColor="#ffffff" />
      </div>

      <div className="ny-sidebar-star-2">
        <Starburst size={15} primaryColor="#7dd3fc" coreColor="#ffffff" />
      </div>

      <div className="ny-sidebar-bottom-emblem">
        <div className="ny-sidebar-bottom-icon">
          <ChampagneToastIcon size={32} />
        </div>
        <span className="ny-sidebar-year-tag">2027</span>
      </div>
    </div>
  );
};
