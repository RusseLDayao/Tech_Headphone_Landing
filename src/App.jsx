

import { useState, useEffect, useRef, useCallback, useId } from "react";

// ─────────────────────────────────────────────────────────────────────────────
// 1. DESIGN TOKENS
//    Single source of truth. Change one value, it propagates everywhere.
// ─────────────────────────────────────────────────────────────────────────────
const T = {
  // Colors
  bg:             "#101417",
  bgLowest:       "#0b0f12",
  bgLow:          "#181c20",
  bgContainer:    "#1c2024",
  bgVariant:      "#323539",
  onBg:           "#e0e2e8",
  onBgMuted:      "#b9cacb",
  primary:        "#dbfcff",
  primaryFixed:   "#7df4ff",
  primaryDim:     "#00dbe9",
  primaryCont:    "#00f0ff",
  onPrimary:      "#002022",
  onPrimaryAlt:   "#004f54",
  secondary:      "#ebb2ff",
  secondaryFixed: "#f8d8ff",
  muted:          "#5f5e60",
  outline:        "#3b494b",

  // Spacing
  gutter:   "16px",
  pagePad:  "clamp(20px, 5vw, 64px)",
  maxW:     "1440px",

  // Typography
  fontDisplay: "'Sora', sans-serif",
  fontMono:    "'JetBrains Mono', monospace",
  fontBody:    "'Hanken Grotesk', sans-serif",
};

// ─────────────────────────────────────────────────────────────────────────────
// 2. GLOBAL STYLES
//    Injected once. Only structural / animation rules live here.
//    Component-level styles stay in the component via inline style objects.
// ─────────────────────────────────────────────────────────────────────────────
const GLOBAL_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Sora:wght@400;700;800&family=JetBrains+Mono:wght@400;500;700&family=Hanken+Grotesk:wght@400;500&display=swap');
  @import url('https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,0,0&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  html { scroll-behavior: smooth; }

  body {
    background: ${T.bg};
    color: ${T.onBg};
    font-family: ${T.fontBody};
    overflow-x: hidden;
    -webkit-font-smoothing: antialiased;
  }

  /* Kinetic dot-grid background */
  .kinetic-bg {
    background-image: radial-gradient(circle at 2px 2px, ${T.outline} 1px, transparent 0);
    background-size: 32px 32px;
  }

  /* Glow utilities */
  .glow-box  { box-shadow: 0 0 18px rgba(125,244,255,0.35); }
  .glow-text { text-shadow: 0 0 10px rgba(125,244,255,0.65); }

  /* Clip-path for CTA block */
  .tactical-clip {
    clip-path: polygon(0 0, 100% 0, 100% calc(100% - 16px), calc(100% - 16px) 100%, 0 100%);
  }

  /* Material icons */
  .msi {
    font-family: 'Material Symbols Outlined';
    font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24;
    display: inline-block;
    line-height: 1;
    user-select: none;
  }

  /* Scanner animation on hero image */
  .scanner {
    width: 100%; height: 2px;
    background: linear-gradient(90deg, transparent, ${T.primaryFixed}, transparent);
    position: absolute; left: 0;
    animation: scan 3.5s linear infinite;
  }

  /* Scroll-reveal: elements start invisible then transition in */
  .reveal {
    opacity: 0;
    transform: translateY(28px);
    transition: opacity 0.6s ease, transform 0.6s ease;
  }
  .reveal.visible {
    opacity: 1;
    transform: none;
  }
  .reveal.delay-1 { transition-delay: 0.1s; }
  .reveal.delay-2 { transition-delay: 0.2s; }
  .reveal.delay-3 { transition-delay: 0.3s; }

  /* Scroll progress bar */
  #scroll-progress {
    position: fixed; top: 0; left: 0; height: 2px; z-index: 200;
    background: linear-gradient(90deg, ${T.primaryFixed}, ${T.primaryDim});
    transform-origin: left;
    transform: scaleX(0);
    transition: transform 0.05s linear;
  }

  /* Mobile nav drawer */
  .nav-drawer {
    position: fixed; inset: 0; z-index: 90;
    background: rgba(11,15,18,0.97);
    display: flex; flex-direction: column;
    align-items: center; justify-content: center; gap: 40px;
    transform: translateX(100%);
    transition: transform 0.35s cubic-bezier(0.4,0,0.2,1);
  }
  .nav-drawer.open { transform: translateX(0); }

  /* Focus-visible ring (keyboard nav) */
  :focus-visible {
    outline: 2px solid ${T.primaryFixed};
    outline-offset: 3px;
    border-radius: 2px;
  }

  /* Reduce motion: kill all transitions/animations */
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
    }
    .reveal {
      opacity: 1 !important;
      transform: none !important;
    }
    html { scroll-behavior: auto; }
  }

  @keyframes scan {
    0%   { top: 0%;   opacity: 0; }
    10%  {             opacity: 1; }
    90%  {             opacity: 1; }
    100% { top: 100%; opacity: 0; }
  }

  @keyframes pulse-dot {
    0%, 100% { opacity: 1; }
    50%       { opacity: 0.3; }
  }

  /* Hide scrollbar on mobile nav */
  @media (max-width: 768px) {
    .desktop-only { display: none !important; }
  }
  @media (min-width: 769px) {
    .mobile-only { display: none !important; }
  }
`;

// ─────────────────────────────────────────────────────────────────────────────
// 3. HOOKS
// ─────────────────────────────────────────────────────────────────────────────

/** Returns true if the user prefers reduced motion */
function useReducedMotion() {
  const [reduced, setReduced] = useState(
    () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
  );
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const handler = (e) => setReduced(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);
  return reduced;
}

/**
 * Attaches an IntersectionObserver to a ref.
 * Calls onIntersect(entry) whenever the element enters the viewport.
 */
function useIntersection(ref, { threshold = 0.15, once = true } = {}) {
  const [isVisible, setIsVisible] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          if (once) obs.disconnect();
        } else if (!once) {
          setIsVisible(false);
        }
      },
      { threshold }
    );
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, [ref, threshold, once]);
  return isVisible;
}

/**
 * RAF-throttled parallax: returns { x, y } offsets driven by mouse position.
 * Completely bypassed when prefers-reduced-motion is active.
 */
function useParallax(strength = 20) {
  const reduced = useReducedMotion();
  const offset = useRef({ x: 0, y: 0 });
  const raf = useRef(null);

  useEffect(() => {
    if (reduced) return;
    const onMove = (e) => {
      const tx = (e.clientX / window.innerWidth  - 0.5) * strength;
      const ty = (e.clientY / window.innerHeight - 0.5) * strength;
      offset.current = { x: tx, y: ty };
      if (!raf.current) {
        raf.current = requestAnimationFrame(() => {
          // The component reads offset.current in its own rAF; we just flag dirty
          raf.current = null;
        });
      }
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    return () => {
      window.removeEventListener("mousemove", onMove);
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [reduced, strength]);

  return offset; // ref — consumers read .current in their own rAF loop
}

/** Counts from 0 to `target` over `duration`ms when `active` is true */
function useCounter(target, duration = 1200, active = false) {
  const [value, setValue] = useState(0);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!active) return;
    if (reduced) { setValue(target); return; }
    let start = null;
    const step = (ts) => {
      if (!start) start = ts;
      const progress = Math.min((ts - start) / duration, 1);
      // Ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(eased * target));
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [active, target, duration, reduced]);
  return value;
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. STATIC DATA
// ─────────────────────────────────────────────────────────────────────────────

const NAV_LINKS = [
  { label: "FEATURES",   href: "#features"  },
  { label: "TECH_SPECS", href: "#specs"     },
  { label: "REVIEWS",    href: "#reviews"   },
  { label: "SUPPORT",    href: "#support"   },
];

const FEATURES = [
  {
    id: "latency",
    num: "01",
    icon: "bolt",
    title: "Ultra-Low Latency",
    desc: "Industry-leading 20ms response time via a dedicated 2.4 GHz protocol. Hear it before it registers on screen.",
    tag: "Active Syncing",
    pulse: true,
  },
  {
    id: "spatial",
    num: "02",
    icon: "surround_sound",
    title: "Spatial 360° Audio",
    desc: "Hyper-accurate positional tracking for total battlefield awareness. Pinpoint targets by sound alone.",
    tag: "3D Mapping Enabled",
    pulse: false,
  },
  {
    id: "anc",
    num: "03",
    icon: "noise_aware",
    title: "AI Noise Cancellation",
    desc: "Neural-network processing eliminates 99.8% of background noise in real time. Focus only on the objective.",
    tag: "Neural Processor Active",
    pulse: false,
  },
];

const SPECS = [
  { label: "Driver Size",   value: "50mm Graphene",     counter: null },
  { label: "Battery Life",  value: "40H",               counter: 40,  suffix: "H [FAST_CHARGE]" },
  { label: "Connectivity",  value: "DUAL-MODE BT 5.3",  counter: null },
  { label: "Weight",        value: "265g",              counter: 265, suffix: "g" },
];

// ─────────────────────────────────────────────────────────────────────────────
// 5. PRIMITIVES
// ─────────────────────────────────────────────────────────────────────────────

/** Material Symbol icon with consistent sizing */
const Icon = ({ name, size = 24, color, style = {} }) => (
  <span
    className="msi"
    aria-hidden="true"
    style={{ fontSize: size, color: color ?? "inherit", ...style }}
  >
    {name}
  </span>
);

/** Reusable reveal wrapper — adds scroll-triggered fade-in */
const Reveal = ({ children, delay = 0, style = {}, className = "" }) => {
  const ref = useRef(null);
  const visible = useIntersection(ref);
  const delayClass = delay ? `delay-${delay}` : "";
  return (
    <div
      ref={ref}
      className={`reveal ${visible ? "visible" : ""} ${delayClass} ${className}`}
      style={style}
    >
      {children}
    </div>
  );
};

/** Primary CTA button */
const BtnPrimary = ({ children, onClick, style = {}, ...rest }) => (
  <button
    onClick={onClick}
    className="glow-box"
    style={{
      background: T.primaryCont,
      color: T.onPrimary,
      fontFamily: T.fontMono,
      fontSize: 13,
      letterSpacing: "0.1em",
      fontWeight: 700,
      border: "none",
      cursor: "pointer",
      padding: "14px 32px",
      transition: "transform 0.15s ease, box-shadow 0.15s ease",
      ...style,
    }}
    onMouseEnter={e => { e.currentTarget.style.transform = "scale(1.03)"; }}
    onMouseLeave={e => { e.currentTarget.style.transform = ""; }}
    onMouseDown={e => { e.currentTarget.style.transform = "scale(0.96)"; }}
    onMouseUp={e => { e.currentTarget.style.transform = ""; }}
    {...rest}
  >
    {children}
  </button>
);

/** Ghost / outline button */
const BtnOutline = ({ children, onClick, style = {}, ...rest }) => (
  <button
    onClick={onClick}
    style={{
      background: "transparent",
      border: `1px solid ${T.outline}`,
      color: T.onBg,
      fontFamily: T.fontMono,
      fontSize: 13,
      letterSpacing: "0.1em",
      cursor: "pointer",
      padding: "14px 32px",
      transition: "background 0.2s ease, border-color 0.2s ease",
      ...style,
    }}
    onMouseEnter={e => {
      e.currentTarget.style.background = T.bgVariant;
      e.currentTarget.style.borderColor = T.onBgMuted;
    }}
    onMouseLeave={e => {
      e.currentTarget.style.background = "transparent";
      e.currentTarget.style.borderColor = T.outline;
    }}
    {...rest}
  >
    {children}
  </button>
);

/** Monospaced eyebrow label */
const Label = ({ children, style = {} }) => (
  <span
    style={{
      fontFamily: T.fontMono,
      fontSize: 11,
      letterSpacing: "0.12em",
      color: T.primaryFixed,
      textTransform: "uppercase",
      ...style,
    }}
  >
    {children}
  </span>
);

// ─────────────────────────────────────────────────────────────────────────────
// 6. SCROLL PROGRESS BAR
// ─────────────────────────────────────────────────────────────────────────────
function ScrollProgress() {
  const barRef = useRef(null);
  useEffect(() => {
    const onScroll = () => {
      const scrolled = window.scrollY;
      const total = document.documentElement.scrollHeight - window.innerHeight;
      const pct = total > 0 ? scrolled / total : 0;
      if (barRef.current) barRef.current.style.transform = `scaleX(${pct})`;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return <div id="scroll-progress" ref={barRef} aria-hidden="true" />;
}

// ─────────────────────────────────────────────────────────────────────────────
// 7. NAV
// ─────────────────────────────────────────────────────────────────────────────
function NavBar() {
  const [activeId, setActiveId] = useState("features");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const navId = useId();

  // Scroll-spy: watch all sections and highlight matching nav link
  useEffect(() => {
    const sections = NAV_LINKS.map(l => document.querySelector(l.href)).filter(Boolean);
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) setActiveId(entry.target.id);
        });
      },
      { rootMargin: "-40% 0px -55% 0px" }
    );
    sections.forEach(s => obs.observe(s));
    return () => obs.disconnect();
  }, []);

  // Close drawer on Escape
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e) => { if (e.key === "Escape") setDrawerOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  // Lock body scroll when drawer is open
  useEffect(() => {
    document.body.style.overflow = drawerOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [drawerOpen]);

  const linkStyle = (active) => ({
    fontFamily: T.fontMono,
    fontSize: 12,
    letterSpacing: "0.1em",
    fontWeight: 500,
    color: active ? T.primaryFixed : T.onBgMuted,
    textDecoration: "none",
    borderBottom: active ? `2px solid ${T.primaryFixed}` : "2px solid transparent",
    paddingBottom: 4,
    transition: "color 0.2s ease, border-color 0.2s ease",
  });

  return (
    <>
      <header
        role="banner"
        style={{
          position: "sticky", top: 0, zIndex: 100,
          background: "rgba(16,20,23,0.85)",
          backdropFilter: "blur(20px)",
          WebkitBackdropFilter: "blur(20px)",
          borderBottom: `1px solid ${T.outline}`,
          width: "100%",
        }}
      >
        <div style={{
          display: "flex", justifyContent: "space-between", alignItems: "center",
          padding: `1rem ${T.pagePad}`, maxWidth: T.maxW, margin: "0 auto",
        }}>
          {/* Logo */}
          <a
            href="#"
            className="glow-text"
            style={{
              fontFamily: T.fontDisplay,
              fontSize: "clamp(16px, 2vw, 20px)",
              fontWeight: 800,
              letterSpacing: "-0.04em",
              color: T.primaryFixed,
              textDecoration: "none",
            }}
            aria-label="NEON GENESIS X — home"
          >
            NEON_GENESIS_X
          </a>

          {/* Desktop nav */}
          <nav
            id={navId}
            className="desktop-only"
            aria-label="Main navigation"
            style={{ display: "flex", gap: 32, alignItems: "center" }}
          >
            {NAV_LINKS.map(({ label, href }) => {
              const id = href.slice(1);
              const active = activeId === id;
              return (
                <a
                  key={href}
                  href={href}
                  style={linkStyle(active)}
                  aria-current={active ? "true" : undefined}
                >
                  {label}
                </a>
              );
            })}
          </nav>

          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <BtnPrimary className="glow-box" style={{ padding: "8px 22px" }}>
              ORDER_NOW
            </BtnPrimary>
            {/* Hamburger — mobile only */}
            <button
              className="mobile-only"
              onClick={() => setDrawerOpen(o => !o)}
              aria-expanded={drawerOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={drawerOpen ? "Close menu" : "Open menu"}
              style={{
                background: "none", border: `1px solid ${T.outline}`,
                color: T.onBg, cursor: "pointer",
                width: 40, height: 40,
                display: "flex", alignItems: "center", justifyContent: "center",
              }}
            >
              <Icon name={drawerOpen ? "close" : "menu"} size={22} />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile nav drawer */}
      <div
        id="mobile-nav-drawer"
        className={`nav-drawer mobile-only ${drawerOpen ? "open" : ""}`}
        aria-hidden={!drawerOpen}
        role="dialog"
        aria-modal="true"
        aria-label="Mobile navigation"
      >
        {NAV_LINKS.map(({ label, href }) => (
          <a
            key={href}
            href={href}
            onClick={() => setDrawerOpen(false)}
            style={{
              fontFamily: T.fontMono,
              fontSize: 20,
              letterSpacing: "0.1em",
              color: T.primaryFixed,
              textDecoration: "none",
            }}
          >
            {label}
          </a>
        ))}
        <BtnPrimary onClick={() => setDrawerOpen(false)} style={{ marginTop: 16 }}>
          ORDER_NOW
        </BtnPrimary>
      </div>
    </>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 8. HERO
// ─────────────────────────────────────────────────────────────────────────────
function HeroSection() {
  const imgRef = useRef(null);
  const rafRef = useRef(null);
  const parallax = useParallax(18);
  const reduced = useReducedMotion();

  // Apply parallax offset to image via rAF loop
  useEffect(() => {
    if (reduced) return;
    const loop = () => {
      if (imgRef.current) {
        const { x, y } = parallax.current;
        imgRef.current.style.transform = `translate(${x}px, ${y}px)`;
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [reduced, parallax]);

  return (
    <section
      id="hero"
      aria-label="Hero — Transcend Reality"
      style={{
        minHeight: "100svh",
        display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center",
        overflow: "hidden",
        padding: `80px ${T.gutter} 40px`,
        position: "relative",
        textAlign: "center",
      }}
    >
      {/* Content */}
      <div style={{ zIndex: 10, maxWidth: 896 }}>
        {/* Badge */}
        <Reveal>
          <div
            style={{
              display: "inline-block", marginBottom: 20,
              padding: "5px 14px",
              border: `1px solid rgba(0,219,233,0.35)`,
              background: "rgba(0,219,233,0.08)",
            }}
            role="status"
            aria-live="polite"
          >
            <Label>[ SYSTEM_ONLINE ]</Label>
          </div>
        </Reveal>

        {/* Headline */}
        <Reveal delay={1}>
          <h1
            style={{
              fontFamily: T.fontDisplay,
              fontSize: "clamp(48px, 10vw, 100px)",
              fontWeight: 800,
              letterSpacing: "-0.04em",
              lineHeight: 1,
              fontStyle: "italic",
              textTransform: "uppercase",
              marginBottom: 24,
              color: T.onBg,
            }}
          >
            TRANSCEND{" "}
            <span className="glow-text" style={{ color: T.primaryFixed }}>
              REALITY
            </span>
          </h1>
        </Reveal>

        {/* Sub-copy */}
        <Reveal delay={2}>
          <p
            style={{
              fontFamily: T.fontBody,
              fontSize: "clamp(16px, 2vw, 18px)",
              lineHeight: 1.7,
              color: T.onBgMuted,
              maxWidth: 560,
              margin: "0 auto 40px",
            }}
          >
            Built for victory. Experience immersive, high-fidelity sound with ultra-low latency
             connectivity, giving you the speed, precision, 
             and competitive edge every match demands.
          </p>
        </Reveal>

        {/* CTAs */}
        <Reveal delay={3}>
          <div
            style={{
              display: "flex", gap: 16, justifyContent: "center", flexWrap: "wrap",
            }}
          >
            <BtnPrimary style={{ padding: "16px 40px", fontSize: 14 }}>
              BUY NOW — UNIT 01
            </BtnPrimary>
            <BtnOutline style={{ padding: "16px 40px" }}>
              VIEW TRAILER
            </BtnOutline>
          </div>
        </Reveal>
      </div>

      {/* Hero image */}
      <div
        style={{
          position: "relative", marginTop: 64,
          width: "100%", maxWidth: 1024,
          aspectRatio: "21/9",
        }}
      >
        <img
          ref={imgRef}
          src="https://lh3.googleusercontent.com/pw/AP1GczPAJp8g8y9ayZYCiJScGPw6e5fwf47f9g02Znf8Kv4q-n3sUpLD61Wqv_FC3eJeGXtcbSus-ANRpyxE1zdPiLTrN9f3eSJEc654UQVfdFl1qw5D-yYjg0fUkyhTcPDqUwOCq0hUivVaxAvnBmjG5fiADA=w551-h551-s-no-gm?authuser=0"
          alt="Futuristic cyberpunk gaming earphones with glowing neon cyan LED accents, suspended in a dark atmospheric tech lab"
          width={1024}
          height={438}
          fetchpriority="high"
          decoding="async"
          style={{
            width: "100%", height: "100%",
            objectFit: "contain",
            filter: "drop-shadow(0 0 32px rgba(0,219,233,0.3))",
            willChange: reduced ? "auto" : "transform",
            transition: "transform 0.08s linear",
          }}
        />
        {/* Scanner line */}
        {!reduced && (
          <div aria-hidden="true" style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
            <div className="scanner" />
          </div>
        )}
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 9. TACTICAL FEATURES
// ─────────────────────────────────────────────────────────────────────────────
function FeatureCard({ feature, index }) {
  const ref = useRef(null);
  const visible = useIntersection(ref, { threshold: 0.2 });

  return (
    <article
      ref={ref}
      aria-labelledby={`feature-title-${feature.id}`}
      style={{
        background: T.bgContainer,
        border: `1px solid ${visible ? "rgba(125,244,255,0.3)" : T.outline}`,
        padding: "2rem",
        position: "relative",
        overflow: "hidden",
        opacity: visible ? 1 : 0,
        transform: visible ? "none" : "translateY(24px)",
        transition: `opacity 0.55s ease ${index * 0.12}s, transform 0.55s ease ${index * 0.12}s, border-color 0.3s ease`,
      }}
    >
      {/* Corner number */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute", top: 0, right: 0, padding: 16,
          fontFamily: T.fontMono, fontSize: 12,
          letterSpacing: "0.1em", color: T.outline,
        }}
      >
        {feature.num}
      </div>

      {/* Icon */}
      <div
        style={{
          marginBottom: 32, width: 64, height: 64,
          background: "rgba(125,244,255,0.08)",
          display: "flex", alignItems: "center", justifyContent: "center",
          border: "1px solid rgba(125,244,255,0.18)",
        }}
      >
        <Icon name={feature.icon} size={36} color={T.primaryFixed} />
      </div>

      <h3
        id={`feature-title-${feature.id}`}
        style={{
          fontFamily: T.fontDisplay,
          fontSize: 22, fontWeight: 700, letterSpacing: "-0.02em",
          color: T.primary, marginBottom: 14,
        }}
      >
        {feature.title}
      </h3>

      <p style={{ fontFamily: T.fontBody, fontSize: 15, lineHeight: 1.65, color: T.onBgMuted, marginBottom: 24 }}>
        {feature.desc}
      </p>

      {/* Status badge */}
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span
          aria-hidden="true"
          style={{
            width: 8, height: 8,
            background: T.primaryFixed,
            display: "inline-block",
            animation: feature.pulse ? "pulse-dot 2s ease-in-out infinite" : "none",
          }}
        />
        <Label style={{ fontSize: 10 }}>{feature.tag}</Label>
      </div>
    </article>
  );
}

function TacticalSection() {
  return (
    <section
      id="features"
      aria-labelledby="features-heading"
      style={{ padding: `128px ${T.pagePad}`, maxWidth: T.maxW, margin: "0 auto" }}
    >
      {/* Header row */}
      <Reveal>
        <div style={{
          display: "flex", flexWrap: "wrap",
          alignItems: "flex-end", justifyContent: "space-between",
          marginBottom: 64, gap: 16,
        }}>
          <div>
            <Label>[ MODULE: CAPABILITIES ]</Label>
            <h2
              id="features-heading"
              style={{
                fontFamily: T.fontDisplay,
                fontSize: "clamp(32px, 5vw, 48px)",
                fontWeight: 800, letterSpacing: "-0.04em",
                marginTop: 8, color: T.onBg,
              }}
            >
              TACTICAL_ADVANTAGE
            </h2>
          </div>
          <div
            style={{
              fontFamily: T.fontMono, fontSize: 13, fontWeight: 700,
              color: T.onBgMuted,
              borderLeft: `2px solid ${T.primaryFixed}`, paddingLeft: 16,
            }}
          >
            OVERCLOCK YOUR SENSES
          </div>
        </div>
      </Reveal>

      {/* Cards */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: 28,
        }}
        role="list"
      >
        {FEATURES.map((f, i) => (
          <div key={f.id} role="listitem">
            <FeatureCard feature={f} index={i} />
          </div>
        ))}
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 10. SPECS — with animated counters
// ─────────────────────────────────────────────────────────────────────────────

/** Individual spec with optional counting animation */
function SpecItem({ label, value, counter, suffix, active }) {
  const counted = useCounter(counter ?? 0, 1400, active && counter !== null);
  const display = counter !== null ? `${counted}${suffix}` : value;

  return (
    <div
      style={{
        borderLeft: `1px solid ${T.outline}`,
        paddingLeft: 24, paddingTop: 8, paddingBottom: 8,
      }}
    >
      <dt
        style={{
          fontFamily: T.fontMono, fontSize: 11, textTransform: "uppercase",
          color: T.muted, marginBottom: 6, letterSpacing: "0.08em",
        }}
      >
        {label}
      </dt>
      <dd
        style={{
          fontFamily: T.fontDisplay, fontSize: 22, fontWeight: 700, color: T.onBg,
        }}
        aria-label={value}
      >
        {display}
      </dd>
    </div>
  );
}

function SpecsSection() {
  const sectionRef = useRef(null);
  const visible = useIntersection(sectionRef, { threshold: 0.25 });

  return (
    <section
      id="specs"
      aria-labelledby="specs-heading"
      ref={sectionRef}
      style={{
        padding: "96px 0",
        background: T.bgLowest,
        borderTop: `1px solid ${T.outline}`,
        borderBottom: `1px solid ${T.outline}`,
      }}
    >
      <div
        style={{
          padding: `0 ${T.pagePad}`,
          maxWidth: T.maxW, margin: "0 auto",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
          gap: 80,
          alignItems: "center",
        }}
      >
        {/* Left: text + specs */}
        <div>
          <Reveal>
            <Label>[ DATASHEET_X100 ]</Label>
            <h2
              id="specs-heading"
              style={{
                fontFamily: T.fontDisplay,
                fontSize: "clamp(22px, 3vw, 30px)",
                fontWeight: 700, letterSpacing: "-0.02em",
                marginTop: 16, marginBottom: 48, color: T.onBg,
              }}
            >
              TECHNICAL_SPECIFICATIONS
            </h2>
          </Reveal>

          {/* Specs grid — semantic dl */}
          <dl
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "32px 48px",
            }}
          >
            {SPECS.map((s, i) => (
              <Reveal key={s.label} delay={(i % 2) + 1}>
                <SpecItem {...s} active={visible} />
              </Reveal>
            ))}
          </dl>

          {/* Mil-spec badge */}
          <Reveal style={{ marginTop: 48 }}>
            <div
              role="note"
              aria-label="MIL-SPEC Durability Rating AA-142 certified"
              style={{
                display: "flex", alignItems: "center", gap: 20,
                padding: 16,
                border: `1px solid rgba(59,73,75,0.4)`,
                background: T.bgLow,
              }}
            >
              <Icon name="verified" size={22} color={T.primaryFixed} />
              <span style={{ fontFamily: T.fontMono, fontSize: 13, fontWeight: 700, color: T.onBgMuted }}>
                MIL-SPEC DURABILITY RATING: AA-142
              </span>
            </div>
          </Reveal>
        </div>

        {/* Right: image */}
        <Reveal>
          <div style={{ position: "relative" }}>
            <div
              aria-hidden="true"
              style={{
                position: "absolute", inset: -8,
                background: "rgba(0,219,233,0.15)",
                filter: "blur(40px)", opacity: 0.35,
                pointerEvents: "none",
              }}
            />
            <img
              src="https://lh3.googleusercontent.com/pw/AP1GczNIswqWSIKxJrMlz5xOLFDBDek_EiqtL2zECLArbgC7HEImIHu40YQPDl3S7J48tp3xbTi79biEeDYq0XnXw1qwyVwe2V8nU-fXTdILLRXDMgrOviZG2cwDsMHFtz_E2XpxwYrCgdee4e5Uck2lWNBzOQ=w551-h551-s-no-gm?authuser=0"
              alt="Blueprint-style technical macro of internal earphone components — graphene driver, circuits, and wiring on a schematic grid"
              width={1800}
              height={500}
              loading="lazy"
              decoding="async"
              style={{
                position: "relative",
                width: "100%", aspectRatio: "1/1",
                objectFit: "cover",
                border: `1px solid ${T.outline}`,
                display: "block",
              }}
            />
          </div>
        </Reveal>
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 11. TESTIMONIAL
// ─────────────────────────────────────────────────────────────────────────────
function TestimonialSection() {
  return (
    <section
      id="reviews"
      aria-labelledby="reviews-heading"
      style={{ padding: `128px ${T.gutter}`, overflow: "hidden" }}
    >
      <h2 id="reviews-heading" className="sr-only" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0,0,0,0)" }}>
        Reviews
      </h2>
      <div style={{ maxWidth: 800, margin: "0 auto", textAlign: "center", position: "relative" }}>
        {/* Decorative quote mark */}
        <Icon
          name="format_quote"
          size={120}
          aria-hidden="true"
          style={{
            color: "rgba(125,244,255,0.12)",
            position: "absolute", top: -60, left: -60,
          }}
        />

        <Reveal>
          <figure style={{ position: "relative", zIndex: 10 }}>
            <blockquote
              cite="#"
              style={{
                fontFamily: T.fontDisplay,
                fontSize: "clamp(18px, 3vw, 23px)",
                fontWeight: 700, letterSpacing: "-0.02em",
                fontStyle: "italic", lineHeight: 1.35,
                color: T.onBg, marginBottom: 48,
              }}
            >
              "What impressed me most was how responsive it feels.
               The audio stays perfectly in sync, even in intense matches,
                and that's why I trust it for every tournament."
            </blockquote>

            <figcaption style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 20 }}>
              <div
                className="glow-box"
                style={{
                  width: 60, height: 60, borderRadius: "50%",
                  overflow: "hidden",
                  border: `2px solid ${T.primaryFixed}`,
                  flexShrink: 0,
                }}
              >
                <img
                  src="https://lh3.googleusercontent.com/pw/AP1GczNM6Rl8TgZKL9F7a6G13a8oDxX7IdvOFl4PRvXPc9yImFw3hmGnY86b4kmk4GmdwW3_qVtDyN65gMCCdGygLtA3-PyLWxxN-baLgze2uk4KKpRNc0EitFGovDDQdDiAxQA5_F-r5uJpr58XbsJrqgXcgA=w987-h551-s-no-gm?authuser=0"
                  alt="V_GHOST_42, Lead Fragger for Team Valkyrie"
                  width={60}
                  height={60}
                  loading="lazy"
                  decoding="async"
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              </div>
              <div style={{ textAlign: "left" }}>
                <span
                  className="glow-text"
                  style={{
                    fontFamily: T.fontDisplay, fontSize: 22, fontWeight: 700,
                    lineHeight: 1, color: T.primaryFixed, display: "block",
                  }}
                >
                  V_GHOST_42
                </span>
                <span style={{ fontFamily: T.fontMono, fontSize: 11, letterSpacing: "0.1em", color: T.muted, marginTop: 4, display: "block" }}>
                  LEAD_FRAGGER // TEAM_VALKYRIE
                </span>
              </div>
            </figcaption>
          </figure>
        </Reveal>
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 12. CTA
// ─────────────────────────────────────────────────────────────────────────────
function CTASection() {
  return (
    <section
      id="support"
      aria-labelledby="cta-heading"
      style={{ padding: `80px ${T.pagePad}` }}
    >
      <div style={{ maxWidth: T.maxW, margin: "0 auto" }}>
        <Reveal>
          <div
            className="tactical-clip kinetic-bg"
            style={{
              background: T.primaryDim,
              padding: "clamp(40px, 6vw, 80px)",
              position: "relative", overflow: "hidden",
            }}
          >
            {/* Subtle overlay to dim the dot grid on the bright bg */}
            <div
              aria-hidden="true"
              style={{
                position: "absolute", inset: 0,
                background: T.primaryDim,
                opacity: 0.92,
                pointerEvents: "none",
              }}
            />

            <div
              style={{
                position: "relative", zIndex: 10,
                display: "flex", flexWrap: "wrap",
                alignItems: "center", justifyContent: "space-between", gap: 48,
              }}
            >
              <div style={{ maxWidth: 640 }}>
                <h2
                  id="cta-heading"
                  style={{
                    fontFamily: T.fontDisplay,
                    fontSize: "clamp(32px, 5vw, 52px)",
                    fontWeight: 800, letterSpacing: "-0.04em",
                    fontStyle: "italic", textTransform: "uppercase",
                    color: T.onPrimary, lineHeight: 1, marginBottom: 20,
                  }}
                >
                  GEAR_UP_FOR_BATTLE
                </h2>
                <p style={{ fontFamily: T.fontBody, fontSize: 17, lineHeight: 1.65, color: T.onPrimaryAlt }}>
                  Limited first batch production. Claim your tactical advantage today
                  and dominate the digital landscape.
                </p>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 12, alignItems: "center" }}>
                <button
                  className="glow-box"
                  style={{
                    background: T.bgLowest, color: T.primaryFixed,
                    padding: "18px 48px",
                    fontFamily: T.fontMono, fontSize: 15, fontWeight: 700,
                    border: "none", cursor: "pointer",
                    letterSpacing: "0.05em",
                    transition: "transform 0.2s ease",
                  }}
                  onMouseEnter={e => { e.currentTarget.style.transform = "scale(1.05)"; }}
                  onMouseLeave={e => { e.currentTarget.style.transform = ""; }}
                  onMouseDown={e => { e.currentTarget.style.transform = "scale(0.97)"; }}
                  onMouseUp={e => { e.currentTarget.style.transform = ""; }}
                  aria-label="Instant purchase — secure checkout"
                >
                  INSTANT_PURCHASE
                </button>
                <p
                  style={{
                    fontFamily: T.fontMono, fontSize: 11,
                    textAlign: "center", opacity: 0.65, color: T.onPrimary,
                  }}
                >
                  SECURE_CHECKOUT // FAST_SHIPPING
                </p>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 13. FOOTER
// ─────────────────────────────────────────────────────────────────────────────
const FOOTER_LINKS = [
  { label: "Privacy Policy",   href: "#" },
  { label: "Terms of Service", href: "#" },
  { label: "Warranty Info",    href: "#" },
  { label: "Firmware Updates", href: "#" },
];

function Footer() {
  return (
    <footer
      role="contentinfo"
      style={{
        background: T.bgLowest,
        borderTop: `1px solid ${T.outline}`,
        marginTop: 80,
      }}
    >
      <div
        style={{
          display: "flex", flexWrap: "wrap",
          justifyContent: "space-between", alignItems: "center",
          padding: `48px ${T.pagePad}`,
          gap: 32, maxWidth: T.maxW, margin: "0 auto",
        }}
      >
        {/* Brand */}
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <span
            className="glow-text"
            style={{
              fontFamily: T.fontDisplay, fontSize: 18,
              fontWeight: 800, letterSpacing: "-0.04em", color: T.primaryFixed,
            }}
          >
            NEON_GENESIS_X
          </span>
          <small style={{
            fontFamily: T.fontMono, fontSize: 12, fontWeight: 700,
            color: T.secondary, textTransform: "uppercase",
          }}>
            &copy;2024 CYBER_TACTICAL_LABS // ALL RIGHTS RESERVED
          </small>
        </div>

        {/* Links */}
        <nav aria-label="Footer navigation">
          <ul
            style={{
              display: "flex", flexWrap: "wrap", gap: 24,
              listStyle: "none", justifyContent: "center",
            }}
          >
            {FOOTER_LINKS.map(({ label, href }) => (
              <li key={label}>
                <a
                  href={href}
                  style={{
                    fontFamily: T.fontMono, fontSize: 12, fontWeight: 700,
                    color: T.muted, textDecoration: "none", textTransform: "uppercase",
                    transition: "color 0.2s ease",
                  }}
                  onMouseEnter={e => { e.currentTarget.style.color = T.secondaryFixed; }}
                  onMouseLeave={e => { e.currentTarget.style.color = T.muted; }}
                >
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        {/* Social icon buttons */}
        <div style={{ display: "flex", gap: 12 }} role="list" aria-label="Social links">
          {[
            { icon: "share",    label: "Share" },
            { icon: "rss_feed", label: "RSS feed" },
          ].map(({ icon, label }) => (
            <button
              key={icon}
              role="listitem"
              aria-label={label}
              style={{
                width: 40, height: 40,
                background: "none",
                border: `1px solid ${T.outline}`,
                display: "flex", alignItems: "center", justifyContent: "center",
                cursor: "pointer",
                transition: "border-color 0.2s ease",
                color: T.onBg,
              }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = T.primaryFixed; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = T.outline; }}
            >
              <Icon name={icon} size={20} />
            </button>
          ))}
        </div>
      </div>
    </footer>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// 14. ROOT
// ─────────────────────────────────────────────────────────────────────────────
export default function NeonGenesisX() {
  return (
    <>
      {/* Inject global styles once at the root */}
      <style>{GLOBAL_CSS}</style>

      {/* Fixed scroll progress indicator */}
      <ScrollProgress />

      {/* Page shell */}
      <div className="kinetic-bg" style={{ minHeight: "100vh" }}>
        <NavBar />
        <main id="main-content">
          <HeroSection />
          <TacticalSection />
          <SpecsSection />
          <TestimonialSection />
          <CTASection />
        </main>
        <Footer />
      </div>
    </>
  );
}