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

// Each ray group repeats around the same centre, so the bursts stay round
// even when the space between the brand and the account controls changes.
const Firework = ({ className }) => (
  <svg className={className} viewBox="-24 -24 48 48" fill="currentColor">
    {[0, 60, 120, 180, 240, 300].map(angle => (
      <g key={angle} transform={`rotate(${angle})`}>
        <path d="M0 -4 Q-1 -11 0 -19 Q1 -11 0 -4 M2 -4 Q3 -11 7 -15 Q5 -10 2 -4 M4 -3 Q9 -10 15 -12 Q10 -8 4 -3" />
        <circle cy="-21.5" r="1.1" />
        <circle cx="8" cy="-17.5" r=".85" />
        <circle cx="17" cy="-13.5" r=".85" />
      </g>
    ))}
    <circle r="2" />
  </svg>
);

const CelebrationSky = ({ side }) => (
  <div className={`ny-sky ny-sky--${side}`}>
    <svg className="ny-trails" viewBox="0 0 360 48" preserveAspectRatio="none" fill="none">
      <path d="M0 18 C110 76 205 3 360 48" stroke="#669feb" opacity=".65" />
      <path d="M0 2 C117 71 226 19 360 48" stroke="#edab40" strokeWidth="1.6" />
      <path d="M0 8 C112 74 231 21 360 48" stroke="#ffd98a" strokeWidth=".8" />
    </svg>
    <Firework className="ny-burst ny-burst--distant" />
    <Firework className="ny-burst ny-burst--gold" />
    <span className="ny-glint"><Starburst size={11} /></span>
  </div>
);

// The zero doubles as a clock just before midnight.
const NewYearMark = () => {
  const gold = React.useId();
  const two = 'M1 10C1 4 5 1 11 1C17 1 21 4 21 9C21 14 17 16 9 22H21V27H1V23L12 13C17 9 15 6 11 6C8 6 7 8 7 10Z';

  return (
    <svg className="ny-header-year" viewBox="0 0 96 28" fill={`url(#${gold})`}>
      <defs>
        <linearGradient id={gold} x2="0" y2="1">
          <stop stopColor="#a85604" />
          <stop offset=".4" stopColor="#d5890a" />
          <stop offset="1" stopColor="#a14a04" />
        </linearGradient>
      </defs>
      <path d={two} />
      <circle cx="37" cy="14" r="11.2" fill="none" stroke={`url(#${gold})`} strokeWidth="4" />
      <path d="M32.8 8 37 14V9" fill="none" stroke="#a85604" strokeWidth="2" strokeLinecap="round" />
      <circle cx="37" cy="14" r="1.6" />
      <path d={two} transform="translate(52)" />
      <path d="M75 1H95V5L84 27H77L88 6H75Z" />
    </svg>
  );
};

export const NewYearHeaderDecorations = React.memo(function NewYearHeaderDecorations({
  enabled = IS_NEW_YEAR_THEME_ENABLED,
}) {
  if (!enabled) return null;

  return (
    <div className="ny-header-decorations" aria-hidden="true">
      <CelebrationSky side="left" />
      <div className="ny-header-greeting">
        <span className="ny-header-wish">Happy New Year</span>
        <NewYearMark />
      </div>
      <CelebrationSky side="right" />
    </div>
  );
});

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

const ChampagneFlute = ({ glass, gold, right = false }) => (
  <g transform={right ? 'translate(112 0) scale(-1 1)' : undefined}>
    <g className="ny-toast-glass">
      <g transform="translate(42.5 21) rotate(18.5)">
        {/* Flared foot and stem */}
        <ellipse cy="82" rx="14" ry="3.3" fill={glass} stroke="#dff7ff" strokeWidth="1.4" />
        <path d="M-13 82Q-1.7 80-1.7 73V52H1.7V73Q1.7 80 13 82Q0 84-13 82Z" fill={glass} />
        <path d="M-5 81Q-.6 79-.6 74V52M-10 83Q-4 85 4 84" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />

        {/* Clear bowl and champagne. The surface compensates for the tilt. */}
        <path d="M-14.2 0C-13 12-14 30-10 40C-7 48-2 48-1.7 54H1.7C2 48 7 48 10 40C14 30 13 12 14.2 0Z"
          fill={glass} stroke="#d8f3ff" strokeWidth="1.2" />
        <path d="M-11.6 20L11.9 12C11.4 28 10.8 43 0 48C-8.4 44-11 36-11.6 20Z" fill={gold} />
        <g className="ny-champagne-surface">
          <ellipse cy="16" rx="12.4" ry="2.4" transform="rotate(-18.5 0 16)" fill="#fff4bb" stroke="#fffde5" />
        </g>
        <path d="M-7 40Q0 48 7 40Q0 56-7 40Z" fill="#ffb838" opacity=".7" />
        <circle cx={right ? 6 : 4} cy="30" r=".9" fill="#fffbe2" />
        <g className="ny-champagne-bubbles" fill="#fffef2" style={{ animationDelay: right ? '-1.3s' : '0s' }}>
          <circle cx="-4" cy="28" r="1.4" />
          <circle cx={right ? 2 : 5} cy="24" r="1.2" />
          <circle cx={right ? -1 : 2} cy="34" r="1.4" />
          <circle cx="-2" cy="39" r=".9" />
        </g>

        {/* Thin elliptical lip and tapered reflections */}
        <ellipse rx="14.2" ry="3" fill="#bfe9ff" fillOpacity=".23" stroke="white" strokeWidth="1.7" />
        <path d="M-11 5L-8 6Q-9 29-6 38Q-11 26-11 5ZM10 5L12 4L10 27Z" fill="white" opacity=".94" />
        <path d="M-6 45Q0 51 6 45Q0 56-6 45Z" fill="white" />
      </g>
    </g>
  </g>
);

export const ChampagneToastIcon = ({ size = 56 }) => {
  const id = React.useId();
  const glass = `url(#${id}-glass)`;
  const gold = `url(#${id}-gold)`;

  return (
    <svg width={size} height={size} viewBox="0 0 112 112" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-glass`}>
          <stop stopColor="#f5fdff" />
          <stop offset=".12" stopColor="#b3eaff" stopOpacity=".5" />
          <stop offset=".25" stopColor="#fff" stopOpacity=".85" />
          <stop offset=".42" stopColor="#ecfaff" stopOpacity=".12" />
          <stop offset=".75" stopColor="#93cfff" stopOpacity=".28" />
          <stop offset=".9" stopColor="#fff" stopOpacity=".9" />
          <stop offset="1" stopColor="#c7f0ff" stopOpacity=".44" />
        </linearGradient>
        <linearGradient id={`${id}-gold`}>
          <stop stopColor="#d27b00" />
          <stop offset=".18" stopColor="#ffb61b" />
          <stop offset=".42" stopColor="#ffdf61" />
          <stop offset=".63" stopColor="#fff1a6" />
          <stop offset=".9" stopColor="#f99b0a" />
          <stop offset="1" stopColor="#ffe89b" />
        </linearGradient>
      </defs>

      <ChampagneFlute glass={glass} gold={gold} />
      <ChampagneFlute glass={glass} gold={gold} right />
      <g className="ny-toast-glint">
        <path d="M56 4Q57 12 65 13Q57 14 56 24Q55 14 47 13Q55 12 56 4" fill="#fff5ac" />
        <path d="M39 6L44 11M73 6L68 11" stroke="#ffdc76" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="56" cy="13" r="2.5" fill="white" />
      </g>
    </svg>
  );
};

/**
 * Full New Year Sidebar Festive Overlay
 */
export const NewYearSidebarDecorations = ({ enabled = IS_NEW_YEAR_THEME_ENABLED }) => {
  if (!enabled) return null;

  return (
    <>
      <div className="ny-sidebar-decorations" aria-hidden="true">
        <NewYearSidebarCanvas />
      </div>
      <div className="ny-sidebar-accents" aria-hidden="true">
        <div className="ny-sidebar-star-1">
          <Starburst size={18} primaryColor="#fbbf24" coreColor="#ffffff" />
        </div>
        <div className="ny-sidebar-star-2">
          <Starburst size={15} primaryColor="#7dd3fc" coreColor="#ffffff" />
        </div>
        <div className="ny-sidebar-bottom-emblem">
          <ChampagneToastIcon />
          <span className="ny-sidebar-year-tag">2027</span>
        </div>
      </div>
    </>
  );
};
