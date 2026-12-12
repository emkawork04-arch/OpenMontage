import { continueRender, delayRender, staticFile } from 'remotion';

// EVIE DESIGN_SYSTEM fonts (all OFL, all with Cyrillic). System fonts like Impact/Georgia
// have no Cyrillic in the render container, so every preset uses these.
export const FONTS = {
  display: 'Dela Gothic One',
  rounded: 'Rubik Bubbles',
  paint: 'Rubik Spray Paint',
  serif: 'Playfair Display',
  serifItalic: 'Playfair Display Italic',
  hand: 'Caveat',
  label: 'Montserrat',
  caption: 'Inter',
  condensed: 'Oswald',
  mono: 'JetBrains Mono',
} as const;

const files: [string, string, FontFaceDescriptors?][] = [
  [FONTS.display, 'fonts/DelaGothicOne-Regular.ttf'],
  [FONTS.rounded, 'fonts/RubikBubbles-Regular.ttf'],
  [FONTS.paint, 'fonts/RubikSprayPaint-Regular.ttf'],
  [FONTS.serif, 'fonts/PlayfairDisplay.ttf', { weight: '400 900' }],
  [FONTS.serifItalic, 'fonts/PlayfairDisplay-Italic.ttf', { weight: '400 900' }],
  [FONTS.hand, 'fonts/Caveat.ttf', { weight: '400 700' }],
  [FONTS.label, 'fonts/Montserrat.ttf', { weight: '100 900' }],
  [FONTS.caption, 'fonts/Inter-ExtraBold.otf', { weight: '800' }],
  [FONTS.caption, 'fonts/Inter-Black.otf', { weight: '900' }],
  [FONTS.condensed, 'fonts/Oswald.ttf', { weight: '200 700' }],
  [FONTS.mono, 'fonts/JetBrainsMono-Bold.ttf', { weight: '700' }],
];

let loaded = false;
export const loadEvieFonts = () => {
  if (loaded || typeof document === 'undefined') return;
  loaded = true;
  const handle = delayRender('Loading EVIE fonts', { timeoutInMilliseconds: 90000, retries: 2 });
  Promise.all(
    files.map(([family, file, desc]) => {
      const face = new FontFace(family, `url(${staticFile(file)})`, desc);
      return face.load().then((f) => (document.fonts as unknown as Set<FontFace>).add(f));
    }),
  )
    .then(() => continueRender(handle))
    .catch((e) => {
      console.error(e);
      continueRender(handle);
    });
};
