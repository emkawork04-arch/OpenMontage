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
  CornerLabels,
  Cutout,
  FilmGrainOverlay,
  Heart,
  SprayStrike,
  StarSticker,
} from './components/MemeStyleComponents';
import { FONTS, loadEvieFonts } from './fonts';

loadEvieFonts();

const resolve = (src: string) => (src.startsWith('http') ? src : staticFile(src));

const MediaLayer: React.FC<{ src: string; type: 'video' | 'image'; durationInFrames: number }> = ({ src, type, durationInFrames }) => {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, durationInFrames], [1, 1.06], { extrapolateRight: 'clamp' });
  const style: React.CSSProperties = { width: '100%', height: '100%', objectFit: 'cover' };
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

const PosterScene: React.FC<{ scene: MemeScene }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const push = interpolate(frame, [0, scene.durationInFrames], [1, 1.03]);
  const kickerP = interpolate(frame, [26, 44], [0, 100], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const lineP = interpolate(frame, [40, 52], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const font = scene.heroFont === 'rounded' ? FONTS.rounded : FONTS.display;
  return (
    <AbsoluteFill style={{ backgroundColor: scene.topBgColor }}>
      {scene.showStripe && <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '52%', backgroundColor: scene.bottomStripeColor }} />}
      {scene.mediaSrc && (
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '58%' }}>
          <MediaLayer src={scene.mediaSrc} type={scene.mediaType} durationInFrames={scene.durationInFrames} />
        </div>
      )}
      {/* serif kicker with mask reveal + hand underline */}
      {scene.kicker && (
        <div style={{ position: 'absolute', top: scene.heroTop - 190, left: 0, right: 0, textAlign: 'center', zIndex: 18 }}>
          <span style={{ fontFamily: FONTS.serifItalic, fontWeight: 600, fontSize: 64, color: '#111', clipPath: `inset(0 ${100 - kickerP}% 0 0)`, display: 'inline-block' }}>
            {scene.kicker}
          </span>
          <svg width={480} height={30} style={{ display: 'block', margin: '0 auto' }}>
            <path d="M 5 15 C 120 25, 240 5, 360 16 S 470 14, 475 12" stroke={scene.heroColor} strokeWidth={7} fill="none" strokeLinecap="round" strokeDasharray={520} strokeDashoffset={520 * (1 - lineP)} />
          </svg>
        </div>
      )}
      {/* hero title: parallax (moves less than the cut-out) */}
      <div style={{ position: 'absolute', top: scene.heroTop, left: 0, right: 0, zIndex: 20, transform: `scale(${Math.sqrt(push)})` }}>
        <DropLetters text={scene.heroTitle ?? ''} font={font} size={scene.heroSize} color={scene.heroColor} delay={2} />
      </div>
      {scene.footnote && frame > 64 && (
        <div style={{ position: 'absolute', top: scene.heroTop - 70, right: 150, fontFamily: FONTS.serifItalic, fontSize: 44, color: scene.heroColor, zIndex: 21 }}>{scene.footnote}</div>
      )}
      <StarSticker x={130} y={scene.heroTop - 20} size={120} color={scene.heroColor} delay={50} />
      {scene.cutoutSrc && (
        <div style={{ position: 'absolute', inset: 0, transform: `scale(${push})`, transformOrigin: '50% 100%', zIndex: 22 }}>
          <Cutout src={scene.cutoutSrc} height={scene.cutoutHeight} x={scene.cutoutX} delay={8} />
        </div>
      )}
      <CornerLabels topLeft={scene.topLeft} topRight={scene.topRight} color="#111" rule startFrame={20} />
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
      {scene.mediaSrc && <MediaLayer src={scene.mediaSrc} type={scene.mediaType} durationInFrames={scene.durationInFrames} />}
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

const SceneRenderer: React.FC<{ scene: MemeScene }> = ({ scene }) => {
  const body = scene.preset === 'poster' ? <PosterScene scene={scene} /> : scene.preset === 'zine' ? <ZineScene scene={scene} /> : <SprayScene scene={scene} />;
  return (
    <AbsoluteFill>
      {body}
      {scene.sfx.map((c, i) => (
        <Sequence key={i} from={c.frame} layout="none">
          <Audio src={staticFile(c.src)} volume={c.volume} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};

export const MemeVideoComposition: React.FC<MemeVideoProps> = ({ scenes }) => {
  let currentStart = 0;
  return (
    <AbsoluteFill style={{ backgroundColor: '#000000' }}>
      {scenes.map((scene) => {
        const from = currentStart;
        currentStart += scene.durationInFrames;
        return (
          <Sequence key={scene.id} from={from} durationInFrames={scene.durationInFrames}>
            <SceneRenderer scene={scene} />
          </Sequence>
        );
      })}
      <FilmGrainOverlay />
    </AbsoluteFill>
  );
};
