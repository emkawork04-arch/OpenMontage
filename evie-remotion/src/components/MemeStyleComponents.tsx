import React from 'react';
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { FONTS } from '../fonts';

// Safe zones for IG Reels / TikTok on 1080x1920: keep labels below 150 px and above 1520 px.
const SAFE_TOP = 150;
const SAFE_BOTTOM_FROM_EDGE = 420;
const SIDE = 70;

const resolve = (src: string) => (src.startsWith('http') ? src : staticFile(src));

/** Letter-by-letter "typing" for small labels. */
const typed = (text: string, frame: number, start: number, cps = 30) => {
  const n = Math.max(0, Math.floor(((frame - start) / 30) * cps));
  return text.slice(0, n);
};

export const CornerLabels: React.FC<{
  topLeft?: string;
  topRight?: string;
  bottomLeft?: string;
  bottomRight?: string;
  color?: string;
  startFrame?: number;
  rule?: boolean;
  animate?: boolean;
}> = ({ topLeft, topRight, bottomLeft, bottomRight, color = '#111111', startFrame = 10, rule = false, animate = true }) => {
  const frame = animate ? useCurrentFrame() : 9999;
  const base: React.CSSProperties = {
    position: 'absolute',
    fontFamily: FONTS.label,
    fontWeight: 700,
    fontSize: 24,
    letterSpacing: '0.32em',
    textTransform: 'uppercase',
    color,
    whiteSpace: 'nowrap',
  };
  const ruleW = interpolate(frame, [startFrame - 4, startFrame + 14], [0, 100], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 30 }}>
      {topLeft && <div style={{ ...base, top: SAFE_TOP, left: SIDE }}>{typed(topLeft, frame, startFrame)}</div>}
      {topRight && <div style={{ ...base, top: SAFE_TOP, right: SIDE }}>{typed(topRight, frame, startFrame + 4)}</div>}
      {rule && (
        <div style={{ position: 'absolute', top: SAFE_TOP + 44, left: SIDE, height: 2, width: `calc(${ruleW}% - ${(2 * SIDE * ruleW) / 100}px)`, background: color }} />
      )}
      {bottomLeft && (
        <div style={{ ...base, bottom: SAFE_BOTTOM_FROM_EDGE, left: SIDE, fontSize: 22, opacity: 0.85 }}>{typed(bottomLeft, frame, startFrame + 8)}</div>
      )}
      {bottomRight && (
        <div style={{ ...base, bottom: SAFE_BOTTOM_FROM_EDGE, right: SIDE, fontSize: 22, opacity: 0.85 }}>{typed(bottomRight, frame, startFrame + 12)}</div>
      )}
    </div>
  );
};

/** Spray-paint stroke with drips, revealed left->right. `uid` keeps SVG ids unique per scene. */
export const SprayStrike: React.FC<{ color?: string; uid: string; delay?: number }> = ({ color = '#FF4FA3', uid, delay = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const progress = spring({ frame: frame - delay, fps, config: { damping: 22, stiffness: 120 } });
  const revealWidth = interpolate(progress, [0, 1], [0, 100]);
  const drip = interpolate(frame - delay, [8, 30], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <svg
      viewBox="0 0 900 240"
      style={{ position: 'absolute', left: '50%', top: '58%', transform: 'translate(-50%, -50%)', width: '112%', height: 'auto', overflow: 'visible', pointerEvents: 'none', zIndex: 15 }}
    >
      <defs>
        <filter id={`spray-grain-${uid}`} x="-15%" y="-15%" width="130%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.06 0.25" numOctaves={3} result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale={14} xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <clipPath id={`spray-reveal-${uid}`}>
          <rect x="0" y="-40" width={9 * revealWidth} height="400" />
        </clipPath>
      </defs>
      <g clipPath={`url(#spray-reveal-${uid})`} filter={`url(#spray-grain-${uid})`}>
        <path d="M 40 92 Q 450 76 860 94 L 855 134 Q 450 124 45 136 Z" fill={color} opacity={0.92} />
        <g transform={`translate(0 ${-(1 - drip) * 60})`} opacity={drip}>
          <path d="M 165 124 C 160 155, 168 185, 162 215 C 158 225, 152 220, 154 205 C 157 175, 150 148, 152 124 Z" fill={color} />
          <path d="M 720 122 C 716 150, 722 175, 718 198 C 715 206, 710 202, 712 188 C 714 162, 709 140, 710 122 Z" fill={color} />
        </g>
      </g>
    </svg>
  );
};

export const BarcodeStamp: React.FC<{ caption?: string; codeText?: string; color?: string; delay?: number }> = ({
  caption,
  codeText = '10 20 30 40 50',
  color = '#FFFFFF',
  delay = 0,
}) => {
  const frame = useCurrentFrame();
  const bars = [4, 2, 6, 2, 3, 5, 2, 7, 2, 4, 2, 3, 6, 2, 4, 2, 5, 3, 2, 6, 2, 3, 5, 2, 4, 2, 7, 2, 3, 5, 2, 4, 2, 6, 3, 2, 4];
  const shown = Math.floor(interpolate(frame - delay, [0, 14], [0, bars.length], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));
  return (
    <div
      style={{
        position: 'absolute', bottom: SAFE_BOTTOM_FROM_EDGE + 10, right: SIDE, display: 'flex', flexDirection: 'column',
        alignItems: 'center', gap: 6, color, zIndex: 25, opacity: shown > 0 ? 1 : 0,
      }}
    >
      {caption && <div style={{ fontFamily: FONTS.serifItalic, fontSize: 30, fontWeight: 500 }}>{caption}</div>}
      <div style={{ display: 'flex', alignItems: 'center', height: 64, gap: 3 }}>
        {bars.map((w, idx) => (
          <div key={idx} style={{ width: w, height: '100%', backgroundColor: color, opacity: idx < shown ? 1 : 0 }} />
        ))}
      </div>
      <div style={{ fontFamily: 'monospace', fontSize: 18, letterSpacing: '0.28em' }}>{codeText}</div>
    </div>
  );
};

export const FilmGrainOverlay: React.FC = () => {
  const frame = useCurrentFrame();
  const offsetX = (frame * 37) % 200;
  const offsetY = (frame * 53) % 200;
  return (
    <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.06, mixBlendMode: 'overlay', pointerEvents: 'none', zIndex: 40 }}>
      <filter id="film-noise">
        <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves={2} seed={frame % 60} />
      </filter>
      <rect x={-offsetX} y={-offsetY} width="1400" height="2200" filter="url(#film-noise)" />
    </svg>
  );
};

/** Drawn star (no font glyph needed), elastic pop-in. */
export const StarSticker: React.FC<{ x: number; y: number; size: number; color: string; delay: number; rotate?: number }> = ({ x, y, size, color, delay, rotate = -12 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 7, stiffness: 160 } });
  const pts = Array.from({ length: 10 }, (_, k) => {
    const r = k % 2 === 0 ? 50 : 22;
    const a = -Math.PI / 2 + (Math.PI * k) / 5;
    return `${50 + r * Math.cos(a)},${50 + r * Math.sin(a)}`;
  }).join(' ');
  return (
    <svg viewBox="0 0 100 100" style={{ position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size, transform: `scale(${s}) rotate(${rotate}deg)`, zIndex: 26 }}>
      <polygon points={pts} fill={color} />
    </svg>
  );
};

export const Heart: React.FC<{ x: number; y: number; size: number; color: string; delay: number; rotate?: number }> = ({ x, y, size, color, delay, rotate = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 7, stiffness: 160 } });
  const bob = Math.sin((frame + delay * 7) / 9) * 6;
  return (
    <svg viewBox="0 0 100 92" style={{ position: 'absolute', left: x - size / 2, top: y - size / 2 + bob, width: size, height: size, transform: `scale(${s}) rotate(${rotate}deg)`, zIndex: 26 }}>
      <path d="M50 88 C 20 65 2 48 2 28 C 2 13 14 2 28 2 C 38 2 46 8 50 16 C 54 8 62 2 72 2 C 86 2 98 13 98 28 C 98 48 80 65 50 88 Z" fill={color} />
    </svg>
  );
};

/** Pink asterisk ✳ drawn as SVG (the glyph is missing in most fonts). */
export const Asterisk: React.FC<{ size?: number; color: string; delay?: number }> = ({ size = 56, color, delay = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 9, stiffness: 140 } });
  const rot = frame * 1.5;
  return (
    <svg viewBox="0 0 100 100" style={{ width: size, height: size, transform: `scale(${s}) rotate(${rot}deg)` }}>
      {[0, 45, 90, 135].map((a) => (
        <rect key={a} x="44" y="4" width="12" height="92" rx="6" fill={color} transform={`rotate(${a} 50 50)`} />
      ))}
    </svg>
  );
};

/** Hand-drawn arrow + handwritten note. */
export const ArrowNote: React.FC<{ text: string; x: number; y: number; color?: string; delay: number }> = ({ text, x, y, color = '#FFFFFF', delay }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame - delay, [0, 12], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const len = 420;
  return (
    <div style={{ position: 'absolute', left: x, top: y, zIndex: 27 }}>
      <svg width={300} height={160} style={{ overflow: 'visible' }}>
        <path d="M 260 40 C 200 110, 120 110, 30 60" stroke={color} strokeWidth={8} fill="none" strokeLinecap="round" strokeDasharray={len} strokeDashoffset={len * (1 - p)} />
        {p >= 1 && <path d="M 30 60 L 62 50 M 30 60 L 52 86" stroke={color} strokeWidth={8} strokeLinecap="round" />}
      </svg>
      <div style={{ fontFamily: FONTS.hand, fontWeight: 700, fontSize: 76, color, marginLeft: 150, marginTop: -10, opacity: p >= 1 ? 1 : 0 }}>{text}</div>
    </div>
  );
};

/** Animal cut-out rising from the bottom edge, drawn above titles (text-behind-animal). */
export const Cutout: React.FC<{ src: string; height: number; x?: number; delay?: number }> = ({ src, height, x = 0, delay = 4 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: frame - delay, fps, config: { damping: 18, stiffness: 90 } });
  const y = interpolate(p, [0, 1], [500, 0]);
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: -30, display: 'flex', justifyContent: 'center', zIndex: 22, transform: `translate(${x}px, ${y}px)` }}>
      <Img src={resolve(src)} style={{ height, width: 'auto' }} />
    </div>
  );
};

/** Pink spray-paint band behind a block of text (sized to its parent), with drips. */
export const SprayBand: React.FC<{ color?: string; uid: string; delay?: number }> = ({ color = '#FF4FA3', uid, delay = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: frame - delay, fps, config: { damping: 24, stiffness: 140 } });
  const drip = interpolate(frame - delay, [6, 26], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <svg viewBox="0 0 1000 300" preserveAspectRatio="none" style={{ position: 'absolute', left: '-6%', top: '-14%', width: '112%', height: '150%', overflow: 'visible', zIndex: 0 }}>
      <defs>
        <filter id={`band-grain-${uid}`} x="-10%" y="-20%" width="120%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035 0.14" numOctaves={3} seed={7} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale={26} xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <clipPath id={`band-reveal-${uid}`}>
          <rect x="-50" y="-60" width={1100 * p} height="460" />
        </clipPath>
      </defs>
      <g clipPath={`url(#band-reveal-${uid})`} filter={`url(#band-grain-${uid})`}>
        <path d="M 20 30 Q 500 0 985 26 L 990 205 Q 500 228 12 210 Z" fill={color} opacity={0.94} />
        <g opacity={drip} transform={`translate(0 ${-(1 - drip) * 40})`}>
          <rect x="170" y="190" width="16" height="80" rx="8" fill={color} />
          <circle cx="178" cy="270" r="12" fill={color} />
          <rect x="780" y="195" width="13" height="55" rx="7" fill={color} />
          <circle cx="786" cy="250" r="10" fill={color} />
        </g>
      </g>
    </svg>
  );
};

/**
 * Readable caption plate (Emil, 2026-12-12: "нижний текст не розовый, крупнее, читаемый").
 * Big white Inter ExtraBold on a solid near-black plate; pops in with a short spring.
 * Words listed in `accent` are drawn in the accent colour (one key word per line max).
 */
export const CaptionPlate: React.FC<{
  text: string; top: number; delay?: number; size?: number; accent?: string; accentColor?: string; tilt?: number;
}> = ({ text, top, delay = 0, size = 74, accent, accentColor = '#FFD23F', tilt = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 14, stiffness: 220 } });
  if (frame < delay) return null;
  const accents = (accent ?? '').toLowerCase().split('|').filter(Boolean);
  const lines = text.split('\n');
  // auto-fit: keep every plate inside ~940 px (Inter ExtraBold ~0.6 em per glyph)
  const longest = Math.max(...lines.map((l) => Array.from(l).length));
  size = Math.min(size, Math.floor(830 / (longest * 0.58)));
  return (
    <div style={{ position: 'absolute', top, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, zIndex: 40, transform: `translateY(${(1 - s) * 40}px) scale(${0.9 + 0.1 * s}) rotate(${tilt}deg)`, opacity: Math.min(1, s * 2) }}>
      {lines.map((ln, i) => (
        <div key={i} style={{ background: '#111111', borderRadius: 18, padding: `${Math.round(size * 0.16)}px ${Math.round(size * 0.4)}px ${Math.round(size * 0.2)}px`, boxShadow: '0 10px 30px rgba(0,0,0,0.35)', maxWidth: 940 }}>
          <span style={{ fontFamily: FONTS.caption, fontWeight: 800, fontSize: size, lineHeight: 1.08, color: '#FFFFFF', letterSpacing: '-0.01em', whiteSpace: 'nowrap' }}>
            {ln.split(/(\s+)/).map((w, j) => {
              const clean = w.toLowerCase().replace(/[.,!?…:;«»"]/g, '');
              return <span key={j} style={{ color: clean && accents.includes(clean) ? accentColor : '#FFFFFF' }}>{w}</span>;
            })}
          </span>
        </div>
      ))}
    </div>
  );
};

type UiLine = { t: string; at: number; c?: string };

const usePop = (delay: number, enabled = true) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return enabled ? spring({ frame: frame - delay, fps, config: { damping: 15, stiffness: 210 } }) : 1;
};

/** Fake dark terminal window; each line types in from its `at` frame (2 frames per char). */
export const TerminalWindow: React.FC<{ title?: string; top: number; lines: UiLine[]; enter?: boolean }> = ({ title = 'zsh — evie@prod', top, lines, enter = true }) => {
  const frame = useCurrentFrame();
  const p = usePop(0, enter);
  return (
    <div style={{ position: 'absolute', left: 60, right: 60, top, zIndex: 35, borderRadius: 24, overflow: 'hidden', background: 'rgba(13,17,23,0.95)', boxShadow: '0 30px 70px rgba(0,0,0,0.55)', border: '2px solid rgba(255,255,255,0.08)', transform: `translateY(${(1 - p) * 120}px) scale(${0.94 + 0.06 * p})`, opacity: p }}>
      <div style={{ height: 64, display: 'flex', alignItems: 'center', gap: 14, padding: '0 26px', background: '#1F242C' }}>
        {['#FF5F57', '#FEBC2E', '#28C840'].map((c) => <div key={c} style={{ width: 22, height: 22, borderRadius: 11, background: c }} />)}
        <div style={{ flex: 1, textAlign: 'center', fontFamily: FONTS.mono, fontSize: 26, color: '#8B949E', marginRight: 90 }}>{title}</div>
      </div>
      <div style={{ padding: '26px 34px 34px', fontFamily: FONTS.mono, fontWeight: 700, fontSize: 52, lineHeight: 1.36, minHeight: 200 }}>
        {lines.map((l, i) => {
          const n = Math.max(0, Math.floor((frame - l.at) / 2) + 1);
          if (frame < l.at) return null;
          const shown = Array.from(l.t).slice(0, n).join('');
          const typing = n < Array.from(l.t).length;
          const isLast = lines.filter((x) => frame >= x.at).slice(-1)[0] === l;
          return (
            <div key={i} style={{ color: l.c ?? '#E6EDF3', whiteSpace: 'pre-wrap' }}>
              {shown}
              {(typing || isLast) && <span style={{ opacity: Math.floor(frame / 8) % 2 ? 0 : 1, color: '#E6EDF3' }}>▍</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** Code-review style card (generic, not a copy of any product UI). Lines starting with '!' = red pill, '+' = green pill. */
export const ReviewCard: React.FC<{ title?: string; top: number; lines: UiLine[]; enter?: boolean }> = ({ title = 'senior_dev', top, lines, enter = true }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = usePop(0, enter);
  return (
    <div style={{ position: 'absolute', left: 60, right: 60, top, zIndex: 35, borderRadius: 28, background: '#FFFFFF', boxShadow: '0 30px 70px rgba(0,0,0,0.45)', padding: '30px 36px', transform: `translateY(${(1 - p) * 140}px)`, opacity: p, fontFamily: FONTS.caption }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginBottom: 14 }}>
        <div style={{ width: 84, height: 84, borderRadius: 42, background: 'linear-gradient(135deg,#FFB347,#E07A1F)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 36, fontWeight: 800, color: '#fff' }}>R</div>
        <div>
          <div style={{ fontWeight: 800, fontSize: 46, color: '#111' }}>{title}</div>
          <div style={{ fontWeight: 800, fontSize: 30, color: '#8B8B8B' }}>reviewed your pull request · just now</div>
        </div>
      </div>
      {lines.map((l, i) => {
        if (frame < l.at) return null;
        const s = !enter && l.at === 0 ? 1 : spring({ frame: frame - l.at, fps, config: { damping: 13, stiffness: 240 } });
        const pill = l.t.startsWith('!') || l.t.startsWith('+');
        const txt = pill ? l.t.slice(1) : l.t;
        const bg = l.t.startsWith('!') ? '#E5383B' : '#2DA44E';
        return (
          <div key={i} style={{ marginTop: 14, transform: `scale(${0.85 + 0.15 * s})`, transformOrigin: 'left center', opacity: s }}>
            {pill ? (
              <span style={{ display: 'inline-block', background: bg, color: '#fff', fontWeight: 800, fontSize: 50, padding: '8px 28px', borderRadius: 44 }}>{txt}</span>
            ) : (
              <div style={{ fontWeight: 800, fontSize: 56, lineHeight: 1.18, color: l.c ?? '#111', whiteSpace: 'pre-line' }}>{txt}</div>
            )}
          </div>
        );
      })}
    </div>
  );
};

/** Thermal-printer order ticket that grows as lines print. */
export const ReceiptTicket: React.FC<{ title?: string; top: number; lines: UiLine[] }> = ({ title = 'ORDER #0147', top, lines }) => {
  const frame = useCurrentFrame();
  const shown = lines.filter((l) => frame >= l.at);
  const jitter = shown.length && frame - shown[shown.length - 1].at < 3 ? 2 : 0;
  return (
    <div style={{ position: 'absolute', top, left: 0, right: 0, display: 'flex', justifyContent: 'center', zIndex: 35 }}>
      <div style={{ width: 900, background: '#FBF8F1', boxShadow: '0 26px 60px rgba(0,0,0,0.28)', padding: '34px 46px 44px', fontFamily: FONTS.mono, fontWeight: 700, color: '#1A1A1A', transform: `translateY(${jitter}px) rotate(-1deg)`, clipPath: 'polygon(0 0,100% 0,100% calc(100% - 14px),97% 100%,94% calc(100% - 14px),91% 100%,88% calc(100% - 14px),85% 100%,82% calc(100% - 14px),79% 100%,76% calc(100% - 14px),73% 100%,70% calc(100% - 14px),67% 100%,64% calc(100% - 14px),61% 100%,58% calc(100% - 14px),55% 100%,52% calc(100% - 14px),49% 100%,46% calc(100% - 14px),43% 100%,40% calc(100% - 14px),37% 100%,34% calc(100% - 14px),31% 100%,28% calc(100% - 14px),25% 100%,22% calc(100% - 14px),19% 100%,16% calc(100% - 14px),13% 100%,10% calc(100% - 14px),7% 100%,4% calc(100% - 14px),1% 100%,0 calc(100% - 14px))' }}>
        <div style={{ textAlign: 'center', fontSize: 54, letterSpacing: '0.06em' }}>{title}</div>
        <div style={{ borderTop: '4px dashed #1A1A1A', margin: '16px 0 12px' }} />
        {shown.map((l, i) => (
          <div key={i} style={{ fontSize: 50, lineHeight: 1.3, whiteSpace: 'pre', color: l.c ?? '#1A1A1A' }}>{l.t}</div>
        ))}
      </div>
    </div>
  );
};
