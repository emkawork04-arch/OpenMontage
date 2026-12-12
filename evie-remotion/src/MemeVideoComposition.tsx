import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  OffthreadVideo,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { MemeScene, MemeVideoProps } from './config/memeVideoConfig';
import {
  ArrowNote,
  Asterisk,
  BarcodeStamp,
  CaptionPlate,
  ReceiptTicket,
  ReviewCard,
  TerminalWindow,
  CornerLabels,
  Cutout,
  FilmGrainOverlay,
  Heart,
  SprayBand,
  SprayStrike,
  StarSticker,
} from './components/MemeStyleComponents';
import { FONTS, loadEvieFonts } from './fonts';

loadEvieFonts();

const resolve = (src: string) => (src.startsWith('http') ? src : staticFile(src));

const MediaLayer: React.FC<{ src: string; type: 'video' | 'image'; durationInFrames: number; position?: string; zoom?: number; zoomFrom?: number }> = ({ src, type, durationInFrames, position = '50% 50%', zoom = 1.06, zoomFrom = 1 }) => {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, durationInFrames], [zoomFrom, zoom], { extrapolateRight: 'clamp' });
  const style: React.CSSProperties = { width: '100%', height: '100%', objectFit: 'cover', objectPosition: position };
  return (
    <div style={{ width: '100%', height: '100%', overflow: 'hidden', transform: `scale(${scale})`, transformOrigin: 'center center' }}>
      {type === 'video' ? <OffthreadVideo src={resolve(src)} style={style} muted /> : <Img src={resolve(src)} style={style} />}
    </div>
  );
};

/** Letters drop in one by one with overshoot (Typographic Motion). */
const DropLetters: React.FC<{ text: string; font: string; size: number; color: string; delay?: number; step?: number; shadow?: string }> = ({
  text, font, size, color, delay = 0, step = 3, shadow,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div style={{ display: 'flex', justifyContent: 'center', fontFamily: font, fontSize: size, lineHeight: 0.95, color, letterSpacing: '-0.02em', textShadow: shadow }}>
      {Array.from(text).map((ch, i) => {
        const s = spring({ frame: frame - delay - i * step, fps, config: { damping: 11, stiffness: 170 } });
        return (
          <span key={i} style={{ display: 'inline-block', whiteSpace: 'pre', transform: `translateY(${(1 - s) * -260}px)`, opacity: Math.min(1, s * 3) }}>
            {ch}
          </span>
        );
      })}
    </div>
  );
};

const HeroLines: React.FC<{ text: string; font: string; maxSize: number; color: string }> = ({ text, font, maxSize, color }) => {
  const lines = text.split('\n');
  const wide = font === FONTS.display ? 0.98 : 0.78; // rough glyph width / size
  return (
    <>
      {lines.map((ln, i) => {
        const size = Math.min(maxSize, Math.floor(1000 / (Math.max(3, Array.from(ln).length) * wide)));
        return <DropLetters key={i} text={ln} font={font} size={size} color={color} delay={2 + i * 8} />;
      })}
    </>
  );
};

const PosterScene: React.FC<{ scene: MemeScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const push = interpolate(frame, [0, scene.durationInFrames], [1, 1.03]);
  const kickerP = interpolate(frame, [26, 44], [0, 100], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const lineP = interpolate(frame, [40, 52], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const font = scene.heroFont === 'rounded' ? FONTS.rounded : FONTS.display;
  const reveal = interpolate(frame, [0, 9], [100, 0], { extrapolateRight: 'clamp', easing: (t) => 1 - Math.pow(1 - t, 3) });
  const heroPos: React.CSSProperties = scene.heroBottom !== undefined ? { bottom: 1920 - scene.heroBottom } : { top: scene.heroTop };
  return (
    <AbsoluteFill style={{ backgroundColor: scene.topBgColor }}>
      {scene.showStripe && <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '52%', backgroundColor: scene.bottomStripeColor }} />}
      {scene.mediaSrc && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: scene.mediaTop, bottom: 0, clipPath: `inset(${reveal}% 0 0 0)` }}>
          <MediaLayer src={scene.mediaSrc} type={scene.mediaType} durationInFrames={scene.durationInFrames} position={scene.mediaPosition} />
        </div>
      )}
      {/* serif kicker with mask reveal + hand underline */}
      {scene.kicker && (
        <div style={{ position: 'absolute', top: (scene.heroBottom !== undefined ? scene.heroBottom - 470 : scene.heroTop - 190), left: 0, right: 0, textAlign: 'center', zIndex: 18 }}>
          <span style={{ fontFamily: FONTS.serifItalic, fontWeight: 600, fontSize: 64, color: '#111', clipPath: `inset(0 ${100 - kickerP}% 0 0)`, display: 'inline-block' }}>
            {scene.kicker}
          </span>
          <svg width={480} height={30} style={{ display: 'block', margin: '0 auto' }}>
            <path d="M 5 15 C 120 25, 240 5, 360 16 S 470 14, 475 12" stroke={scene.heroColor} strokeWidth={7} fill="none" strokeLinecap="round" strokeDasharray={520} strokeDashoffset={520 * (1 - lineP)} />
          </svg>
        </div>
      )}
      {/* hero title: parallax (moves less than the cut-out) */}
      <div style={{ position: 'absolute', ...heroPos, left: 0, right: 0, zIndex: 20, transform: `scale(${Math.sqrt(push)})` }}>
        <HeroLines text={scene.heroTitle ?? ''} font={font} maxSize={scene.heroSize} color={scene.heroColor} />
      </div>
      {scene.footnote && frame > scene.footnoteFrame && (
        <div style={{ position: 'absolute', top: (scene.heroBottom !== undefined ? scene.heroBottom - 330 : scene.heroTop - 70), right: 150, fontFamily: FONTS.serifItalic, fontSize: 44, color: scene.heroColor, zIndex: 21 }}>{scene.footnote}</div>
      )}
      {scene.footnote && <StarSticker x={130} y={(scene.heroBottom ?? scene.heroTop + 250) - 270} size={120} color={scene.heroColor} delay={scene.footnoteFrame - 14} />}
      {scene.cutoutSrc && scene.cutoutAlign === 'bottom' && (
        <div style={{ position: 'absolute', inset: 0, transform: `scale(${push})`, transformOrigin: '50% 100%', zIndex: 22 }}>
          <Cutout src={scene.cutoutSrc} height={scene.cutoutHeight} x={scene.cutoutX} delay={8} />
        </div>
      )}
      {scene.cutoutSrc && scene.cutoutAlign === 'media' && (
        // pixel-aligned twin of the media: same box, same zoom -> Evie stands in front of the title
        <div style={{ position: 'absolute', left: 0, right: 0, top: scene.mediaTop, bottom: 0, zIndex: 22, clipPath: `inset(${reveal}% 0 0 0)` }}>
          <MediaLayer src={scene.cutoutSrc} type="image" durationInFrames={scene.durationInFrames} />
        </div>
      )}
      {scene.punch && scene.punchStyle === 'spray' && frame >= scene.punchDelay && (
        <div style={{ position: 'absolute', top: scene.punchTop, left: 0, right: 0, display: 'flex', justifyContent: 'center', zIndex: 24 }}>
          <div style={{ position: 'relative', padding: '6px 34px' }}>
            <SprayBand uid={scene.id} delay={scene.punchDelay} />
            <div style={{ position: 'relative', fontFamily: FONTS.serifItalic, fontWeight: 700, fontSize: 56, lineHeight: 1.08, color: '#FFFFFF', textAlign: 'center', whiteSpace: 'pre-line', opacity: interpolate(frame - scene.punchDelay, [3, 9], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) }}>
              {scene.punch}
            </div>
          </div>
        </div>
      )}
      <CornerLabels topLeft={scene.topLeft} topRight={scene.topRight} color="#111" rule startFrame={20} animate={scene.typeLabels} />
      {(scene.subLeft || scene.subRight) && (
        <div style={{ position: 'absolute', top: 214, left: 70, right: 70, display: 'flex', justifyContent: 'space-between', fontFamily: FONTS.label, fontWeight: 700, fontSize: 22, letterSpacing: '0.32em', color: '#111', zIndex: 30, opacity: interpolate(frame, [30, 40], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) }}>
          <span>{scene.subLeft}</span>
          <span>{scene.subRight}</span>
        </div>
      )}
    </AbsoluteFill>
  );
};

const ZineScene: React.FC<{ scene: MemeScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const wobble = Math.sin(frame / 8) * 3;
  const lines = scene.zineLines ?? [];
  return (
    <AbsoluteFill style={{ backgroundColor: scene.zineBg }}>
      {scene.mediaSrc && !scene.polaroid && <MediaLayer src={scene.mediaSrc} type={scene.mediaType} durationInFrames={scene.durationInFrames} position={scene.mediaPosition} />}
      {scene.mediaSrc && scene.polaroid && <Polaroid scene={scene} />}
      <div style={{ position: 'absolute', top: scene.zineTop, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '0 40px', zIndex: 20 }}>
        {lines.map((line, i) => {
          const s = spring({ frame: frame - 2 - i * 7, fps, config: { damping: 10, stiffness: 160 } });
          const rot = (i % 2 ? 2.5 : -3) + wobble * 0.25;
          const size = Math.min(210, Math.floor(960 / (Math.max(3, line.length) * 0.7)));
          return (
            <div key={i} style={{ fontFamily: FONTS.paint, fontSize: size, lineHeight: 1.02, color: scene.zineColor, textShadow: `8px 12px 0 ${scene.zineShadowColor}, 0 18px 34px rgba(0,0,0,0.30)`, transform: `scale(${s}) rotate(${rot}deg)`, textAlign: 'center', whiteSpace: 'nowrap' }}>
              {line}
            </div>
          );
        })}
      </div>
      {scene.hearts && (
        <>
          <Heart x={130} y={scene.zineTop + 40} size={100} color="#E0241B" delay={18} rotate={-14} />
          <Heart x={960} y={scene.zineTop + 420} size={74} color="#E0241B" delay={22} rotate={12} />
          <StarSticker x={980} y={scene.zineTop - 20} size={80} color="#FFFFFF" delay={26} rotate={0} />
          <StarSticker x={100} y={scene.zineTop + 470} size={64} color="#FFFFFF" delay={30} rotate={0} />
        </>
      )}
      {scene.stickerText && <ArrowNote text={scene.stickerText} x={640} y={1180} delay={34} />}
      {scene.cutoutSrc && <Cutout src={scene.cutoutSrc} height={scene.cutoutHeight} x={scene.cutoutX} delay={10} />}
      <CornerLabels topLeft={scene.topLeft} topRight={scene.topRight} bottomLeft={scene.bottomLeft} bottomRight={scene.bottomRight} color="#FFFFFF" />
    </AbsoluteFill>
  );
};

/** Media inside a tilted instant-photo card with tape and a handwritten note (style B collage). */
const Polaroid: React.FC<{ scene: MemeScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 13, stiffness: 150 } });
  const W = 860, H = 960, PAD = 26, FOOT = 120;
  const tilt = scene.polaroidTilt + (1 - s) * 8;
  return (
    <div style={{ position: 'absolute', left: (1080 - W - 2 * PAD) / 2, top: scene.polaroidTop + (1 - s) * 500, width: W + 2 * PAD, height: H + PAD + FOOT, background: '#FFF8EE', boxShadow: '0 30px 60px rgba(0,0,0,0.35)', transform: `rotate(${tilt}deg)`, zIndex: 10 }}>
      <div style={{ position: 'absolute', left: PAD, top: PAD, width: W, height: H, overflow: 'hidden', background: '#000' }}>
        <MediaLayer src={scene.mediaSrc!} type={scene.mediaType} durationInFrames={scene.durationInFrames} position={scene.mediaPosition} zoom={1.04} />
      </div>
      {/* masking tape */}
      <div style={{ position: 'absolute', top: -30, left: W / 2 - 90, width: 220, height: 64, background: 'rgba(255,236,170,0.82)', transform: 'rotate(4deg)' }} />
      {scene.polaroidNote && (
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 14, textAlign: 'center', fontFamily: FONTS.hand, fontWeight: 700, fontSize: 70, color: '#111' }}>{scene.polaroidNote}</div>
      )}
    </div>
  );
};

/** Full-bleed footage + huge condensed type (style C typographic motion). */
const FullScene: React.FC<{ scene: MemeScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const lines = scene.bigLines ?? [];
  const lastHit = Math.max(0, (lines.length - 1) * 6);
  const shake = frame >= lastHit && frame < lastHit + 6 ? Math.sin(frame * 9) * (lastHit + 6 - frame) * 2.2 : 0;
  return (
    <AbsoluteFill style={{ backgroundColor: scene.bgColor }}>
      <div style={{ position: 'absolute', inset: 0, transform: `translate(${shake}px, ${shake * 0.6}px)` }}>
        {scene.mediaSrc && <MediaLayer src={scene.mediaSrc} type={scene.mediaType} durationInFrames={scene.durationInFrames} position={scene.mediaPosition} zoom={scene.mediaZoom} zoomFrom={scene.mediaZoomFrom} />}
      </div>
      {/* soft top/bottom shade so type always reads, no blur */}
      {scene.mediaSrc && <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.0) 38%, rgba(0,0,0,0.0) 62%, rgba(0,0,0,0.45) 100%)' }} />}
      {scene.uiKind === 'terminal' && <TerminalWindow title={scene.uiTitle} top={scene.uiTop} lines={scene.uiLines} enter={scene.uiEnter} />}
      {scene.uiKind === 'review' && <ReviewCard title={scene.uiTitle} top={scene.uiTop} lines={scene.uiLines} enter={scene.uiEnter} />}
      {scene.uiKind === 'receipt' && <ReceiptTicket title={scene.uiTitle} top={scene.uiTop} lines={scene.uiLines} />}
      <div style={{ position: 'absolute', top: scene.bigTop, left: 40, right: 40, display: 'flex', flexDirection: 'column', alignItems: 'center', zIndex: 20 }}>
        {lines.map((ln, i) => {
          const size = Math.min(scene.bigSize, Math.floor(1000 / (Math.max(2, Array.from(ln).length) * 0.52)));
          const color = i === scene.bigAccentLine ? scene.bigAccentColor : scene.bigColor;
          const base: React.CSSProperties = { fontFamily: FONTS.condensed, fontWeight: 700, fontSize: size, lineHeight: 0.98, color, textTransform: 'uppercase', letterSpacing: '0.01em', textShadow: '0 10px 0 rgba(0,0,0,0.35), 0 0 40px rgba(0,0,0,0.45)', whiteSpace: 'nowrap' };
          if (scene.bigAnim === 'slam') {
            const p = spring({ frame: frame - i * 6, fps, config: { damping: 12, stiffness: 260 } });
            return <div key={i} style={{ ...base, transform: `scale(${2.4 - 1.4 * p})`, opacity: Math.min(1, p * 2.5) }}>{ln}</div>;
          }
          return (
            <div key={i} style={{ ...base, display: 'flex' }}>
              {Array.from(ln).map((ch, j) => {
                const d = i * 8 + j * (scene.bigAnim === 'type' ? 3 : 2);
                if (scene.bigAnim === 'type') return <span key={j} style={{ whiteSpace: 'pre', opacity: frame >= d ? 1 : 0 }}>{ch}</span>;
                const p = spring({ frame: frame - d, fps, config: { damping: 13, stiffness: 190 } });
                const dir = j % 2 ? 1 : -1;
                return <span key={j} style={{ display: 'inline-block', whiteSpace: 'pre', transform: `translate(${(1 - p) * 420 * dir}px, ${(1 - p) * -120}px) rotate(${(1 - p) * 40 * dir}deg)`, opacity: Math.min(1, p * 3) }}>{ch}</span>;
              })}
            </div>
          );
        })}
      </div>
      {scene.memeText && <OutlinedText text={scene.memeText} top={scene.memeTop} size={scene.memeSize} dark={scene.memeInk === 'dark'} />}
      {scene.flash && <AbsoluteFill style={{ backgroundColor: '#FFFFFF', opacity: interpolate(frame, [0, 5], [0.85, 0], { extrapolateRight: 'clamp' }), zIndex: 50 }} />}
      <CornerLabels topLeft={scene.topLeft} topRight={scene.topRight} color="#FFFFFF" startFrame={4} animate={scene.typeLabels} />
    </AbsoluteFill>
  );
};

/** TikTok-native caption: white Inter ExtraBold with a thick black outline, centred. */
const OutlinedText: React.FC<{ text: string; top: number; size: number; dark?: boolean }> = ({ text, top, size, dark }) => (
  <div style={{ position: 'absolute', top, left: 70, right: 70, textAlign: 'center', zIndex: 30, fontFamily: FONTS.caption, fontWeight: 800, fontSize: size, lineHeight: 1.12, color: dark ? '#111' : '#FFFFFF', WebkitTextStroke: dark ? undefined : `${Math.round(size * 0.16)}px #000`, paintOrder: 'stroke fill', whiteSpace: 'pre-line', textShadow: dark ? undefined : '0 4px 14px rgba(0,0,0,0.35)' }}>
    {text}
  </div>
);

/** Classic meme-page layout: white bar on top with plain black text, footage below. No animation on text (that's the genre). */
const MemePageScene: React.FC<{ scene: MemeScene }> = ({ scene }) => {
  const lines = (scene.memeText ?? '').split('\n');
  const longest = Math.max(1, ...lines.map((l) => Array.from(l).length));
  const size = Math.min(scene.memeSize, Math.floor(900 / (longest * 0.55)));
  return (
    <AbsoluteFill style={{ backgroundColor: '#FFFFFF' }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: scene.memeBarH, bottom: 0, overflow: 'hidden', background: '#000' }}>
        {scene.mediaSrc && <MediaLayer src={scene.mediaSrc} type={scene.mediaType} durationInFrames={scene.durationInFrames} position={scene.mediaPosition} zoom={scene.mediaZoom} zoomFrom={scene.mediaZoomFrom} />}
      </div>
      <div style={{ position: 'absolute', left: 64, right: 64, top: 160, height: scene.memeBarH - 190, display: 'flex', alignItems: 'flex-end' }}>
        <div style={{ fontFamily: FONTS.caption, fontWeight: 800, fontSize: size, lineHeight: 1.16, color: '#000', whiteSpace: 'pre-line', letterSpacing: '-0.01em' }}>{scene.memeText}</div>
      </div>
    </AbsoluteFill>
  );
};

const SprayScene: React.FC<{ scene: MemeScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame, fps, config: { damping: 12, stiffness: 170 } });
  const subOpacity = interpolate(frame, [34, 44], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ backgroundColor: '#0D52BA' }}>
      {scene.mediaSrc && <MediaLayer src={scene.mediaSrc} type={scene.mediaType} durationInFrames={scene.durationInFrames} />}
      <div style={{ position: 'absolute', top: 260, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', transform: `scale(${interpolate(pop, [0, 1], [0.85, 1])})`, zIndex: 20 }}>
        <div style={{ fontFamily: FONTS.serif, fontWeight: 600, fontSize: 170, lineHeight: 0.95, color: '#FFF8EE', textAlign: 'center', textShadow: '0 6px 24px rgba(0,0,0,0.18)' }}>
          <div>{scene.sprayMainLine}</div>
          <div style={{ position: 'relative', display: 'inline-block' }}>
            <span>{scene.sprayStrikeLine}</span>
            <SprayStrike color={scene.sprayColor} uid={scene.id} delay={14} />
          </div>
        </div>
        {scene.spraySubLine && (
          <div style={{ marginTop: 36, fontFamily: FONTS.serifItalic, fontWeight: 500, fontSize: 52, color: '#FFFFFF', opacity: subOpacity }}>{scene.spraySubLine}</div>
        )}
        <div style={{ marginTop: 24 }}>
          <Asterisk size={64} color={scene.sprayColor} delay={44} />
        </div>
      </div>
      {scene.cutoutSrc && <Cutout src={scene.cutoutSrc} height={scene.cutoutHeight} x={scene.cutoutX} delay={20} />}
      <BarcodeStamp caption={scene.barcodeCaption} codeText={scene.barcodeText} color="#FFFFFF" delay={60} />
      <CornerLabels topLeft={scene.bottomLeft} topRight={scene.bottomRight} color="#FFFFFF" startFrame={50} />
    </AbsoluteFill>
  );
};

const SceneRenderer: React.FC<{ scene: MemeScene; gain: number }> = ({ scene, gain }) => {
  const body = scene.preset === 'poster' ? <PosterScene scene={scene} /> : scene.preset === 'zine' ? <ZineScene scene={scene} /> : scene.preset === 'full' ? <FullScene scene={scene} /> : scene.preset === 'meme' ? <MemePageScene scene={scene} /> : <SprayScene scene={scene} />;
  return (
    <AbsoluteFill>
      {body}
      {scene.punch && scene.punchStyle === 'plate' && (
        <CaptionPlate text={scene.punch} top={scene.punchTop} delay={scene.punchDelay} size={scene.punchSize} accent={scene.punchAccent} accentColor={scene.punchAccentColor} tilt={scene.preset === 'zine' ? -1.5 : 0} />
      )}
      {scene.sfx.map((c, i) => (
        <Sequence key={i} from={c.frame} layout="none">
          <Audio src={staticFile(c.src)} volume={c.volume * gain} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

export const MemeVideoComposition: React.FC<MemeVideoProps> = ({ scenes, sfxGain }) => {
  let currentStart = 0;
  return (
    <AbsoluteFill style={{ backgroundColor: '#000000' }}>
      {scenes.map((scene) => {
        const from = currentStart;
        currentStart += scene.durationInFrames;
        return (
          <Sequence key={scene.id} from={from} durationInFrames={scene.durationInFrames}>
            <SceneRenderer scene={scene} gain={sfxGain} />
          </Sequence>
        );
      })}
      <FilmGrainOverlay />
    </AbsoluteFill>
  );
};
