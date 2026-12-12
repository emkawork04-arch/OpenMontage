import { z } from 'zod';

// One sound cue inside a scene: file in public/sfx, frame offset from scene start.
export const SfxCueSchema = z.object({
  src: z.string(),
  frame: z.number().min(0),
  volume: z.number().min(0).max(2).default(0.8),
});

export const MemeSceneSchema = z.object({
  id: z.string(),
  preset: z.enum(['poster', 'zine', 'spray', 'full', 'meme']),
  durationInFrames: z.number().min(15),
  // Background photo/video. Optional: 'poster' can be a pure cream editorial layout.
  mediaSrc: z.string().optional(),
  mediaType: z.enum(['video', 'image']).default('image'),
  mediaPosition: z.string().default('50% 50%'), // CSS object-position for the cover crop
  mediaZoomFrom: z.number().default(1), // 'meme'/'full': slow push from..to (punch-in = e.g. 1.35 -> 1.45)
  mediaZoom: z.number().default(1.06),
  // classic meme-page text: 'meme' = black text on a white top bar; 'full' = white outlined text over footage
  memeText: z.string().optional(),
  memeBarH: z.number().default(560),
  memeSize: z.number().default(74),
  memeTop: z.number().default(300), // 'full' only
  memeInk: z.enum(['light', 'dark']).default('light'), // 'dark' = plain black text for light backgrounds
  bgColor: z.string().default('#000000'), // 'full' background when there is no media
  // UI overlays for 'full': fake terminal / code-review card / printing order ticket
  uiKind: z.enum(['none', 'terminal', 'review', 'receipt']).default('none'),
  uiTitle: z.string().optional(),
  uiTop: z.number().default(1080),
  uiEnter: z.boolean().default(true), // window pops in at frame 0
  uiLines: z.array(z.object({ t: z.string(), at: z.number().default(0), c: z.string().optional() })).default([]),
  // EVIE addition: transparent PNG of the animal, drawn ABOVE the title (text-behind-animal).
  cutoutSrc: z.string().optional(),
  cutoutHeight: z.number().default(1000), // px on the 1920 canvas
  cutoutX: z.number().default(0), // horizontal offset from centre, px
  // 'media': cut-out is a pixel-aligned twin of mediaSrc (same crop), drawn over the title inside the media box
  cutoutAlign: z.enum(['bottom', 'media']).default('bottom'),
  mediaTop: z.number().default(806), // 'poster': media box from this y to the bottom
  heroBottom: z.number().optional(), // 'poster': anchor title by its bottom edge (overrides heroTop)
  punch: z.string().optional(), // 'poster': serif punchline on a pink spray band
  punchTop: z.number().default(1370),
  punchDelay: z.number().default(26),
  // 'plate' (default since 2026-12-12, Emil's feedback): big white Inter ExtraBold on a black plate, any preset.
  // 'spray': the old white serif on a pink spray band ('poster' only).
  punchStyle: z.enum(['plate', 'spray']).default('plate'),
  punchSize: z.number().default(74),
  punchAccent: z.string().optional(), // word(s) inside punch drawn in this highlight colour, e.g. 'близко'
  punchAccentColor: z.string().default('#FFD23F'),

  // Corner micro-labels (kept inside IG/TikTok safe zones)
  typeLabels: z.boolean().default(true), // corner labels type in letter by letter
  topLeft: z.string().optional(),
  topRight: z.string().optional(),
  bottomLeft: z.string().optional(),
  bottomRight: z.string().optional(),

  // 'poster'
  heroTitle: z.string().optional(),
  heroFont: z.enum(['display', 'rounded']).default('display'),
  heroSize: z.number().default(250),
  heroTop: z.number().default(640), // px from top
  kicker: z.string().optional(), // serif line above the title
  footnote: z.string().optional(), // red serif joke, e.g. "*почти"
  footnoteFrame: z.number().default(64),
  subLeft: z.string().optional(),
  subRight: z.string().optional(),
  topBgColor: z.string().default('#F2EADF'),
  heroColor: z.string().default('#E0241B'),
  bottomStripeColor: z.string().default('#E0241B'),
  showStripe: z.boolean().default(false),

  // 'zine'
  zineLines: z.array(z.string()).optional(),
  zineColor: z.string().default('#FF4FA3'),
  zineShadowColor: z.string().default('#C2186F'),
  zineBg: z.string().default('#2E7BF0'),
  zineTop: z.number().default(330),
  stickerText: z.string().optional(), // handwritten note with arrow
  hearts: z.boolean().default(true),
  polaroid: z.boolean().default(false), // media inside a tilted white instant-photo card
  polaroidTop: z.number().default(560),
  polaroidTilt: z.number().default(-3),
  polaroidNote: z.string().optional(), // handwritten note on the card's bottom margin

  // 'full': full-bleed footage + big condensed type (Typographic Motion)
  bigLines: z.array(z.string()).optional(),
  bigTop: z.number().default(250),
  bigSize: z.number().default(230),
  bigColor: z.string().default('#FFFFFF'),
  bigAccentLine: z.number().default(-1), // index of the line drawn in bigAccentColor
  bigAccentColor: z.string().default('#FFD23F'),
  bigAnim: z.enum(['slam', 'fly', 'type']).default('slam'),
  flash: z.boolean().default(false), // white flash on the cut

  // 'spray'
  sprayMainLine: z.string().optional(),
  sprayStrikeLine: z.string().optional(),
  spraySubLine: z.string().optional(),
  sprayColor: z.string().default('#FF4FA3'),
  barcodeText: z.string().default('10 20 30 40 50'),
  barcodeCaption: z.string().optional(),

  sfx: z.array(SfxCueSchema).default([]),
});

export const MemeVideoSchema = z.object({
  fps: z.number().default(30),
  sfxGain: z.number().default(1), // 1 = loud version, ~0.35 = quiet version for trending sound

  width: z.number().default(1080),
  height: z.number().default(1920),
  scenes: z.array(MemeSceneSchema),
});

export type MemeScene = z.infer<typeof MemeSceneSchema>;
export type MemeVideoProps = z.infer<typeof MemeVideoSchema>;

// Demo built from real Evie material (media files live in public/media, not in git).
const defaultInput: z.input<typeof MemeVideoSchema> = {
  fps: 30,
  sfxGain: 1,
  width: 1080,
  height: 1920,
  scenes: [
    {
      id: 'scene-1',
      preset: 'poster',
      durationInFrames: 105,
      mediaType: 'image',
      cutoutSrc: 'media/evie_grin.png',
      cutoutHeight: 980,
      cutoutX: 20,
      cutoutAlign: 'bottom', mediaTop: 806, punchTop: 1370, punchDelay: 26, footnoteFrame: 64, typeLabels: true,
      topLeft: 'EVIE STUDIO',
      topRight: 'ISSUE Nº 01',
      heroTitle: 'ЭЙВИ',
      heroFont: 'display',
      heroSize: 250,
      heroTop: 820,
      kicker: 'хорошая девочка*',
      footnote: '*почти',
      subLeft: 'ТБИЛИСИ',
      subRight: 'ЗИМА 2026',
      topBgColor: '#F2EADF',
      heroColor: '#E0241B',
      bottomStripeColor: '#E0241B',
      showStripe: false,
      zineColor: '#FF4FA3', zineShadowColor: '#C2186F', zineBg: '#2E7BF0', zineTop: 330, hearts: true,
      sprayColor: '#FF4FA3', barcodeText: '10 20 30 40 50',
      sfx: [
        { src: 'sfx/trans_whoosh.wav', frame: 0, volume: 0.5 },
        { src: 'sfx/game_hit.wav', frame: 8, volume: 0.35 },
        { src: 'sfx/tech_keyboard.wav', frame: 30, volume: 0.3 },
        { src: 'sfx/meme_ok.wav', frame: 66, volume: 0.8 },
      ],
    },
    {
      id: 'scene-2',
      preset: 'zine',
      durationInFrames: 105,
      mediaSrc: 'media/evie_stare.mp4',
      mediaType: 'video',
      cutoutHeight: 1000, cutoutX: 0,
      cutoutAlign: 'bottom', mediaTop: 806, punchTop: 1370, punchDelay: 26, footnoteFrame: 64, typeLabels: true,
      topLeft: 'LIVE',
      topRight: '00:03',
      zineLines: ['ВОТ ТАКАЯ', 'ПРИНЦЕССА'],
      zineColor: '#FF4FA3',
      zineShadowColor: '#C2186F',
      zineBg: '#2E7BF0',
      zineTop: 190,
      stickerText: 'это я',
      hearts: true,
      heroFont: 'display', heroSize: 250, heroTop: 640, topBgColor: '#F2EADF', heroColor: '#E0241B', bottomStripeColor: '#E0241B', showStripe: false,
      sprayColor: '#FF4FA3', barcodeText: '10 20 30 40 50',
      sfx: [
        { src: 'sfx/trans_flick.wav', frame: 0, volume: 0.7 },
        { src: 'sfx/toon_pop.wav', frame: 4, volume: 0.7 },
        { src: 'sfx/toon_pop.wav', frame: 11, volume: 0.7 },
        { src: 'sfx/toon_blink.wav', frame: 40, volume: 0.9 },
      ],
    },
    {
      id: 'scene-3',
      preset: 'spray',
      durationInFrames: 120,
      mediaSrc: 'media/sky_meadow.jpg',
      mediaType: 'image',
      cutoutSrc: 'media/evie_smug.png',
      cutoutHeight: 860,
      cutoutX: -150,
      cutoutAlign: 'bottom', mediaTop: 806, punchTop: 1370, punchDelay: 26, footnoteFrame: 64, typeLabels: true,
      sprayMainLine: 'не',
      sprayStrikeLine: 'грусти',
      spraySubLine: 'всё равно покормят',
      sprayColor: '#FF4FA3',
      barcodeCaption: 'life goes on',
      barcodeText: 'EVIE 2026',
      bottomLeft: 'EVIE STUDIO',
      bottomRight: 'NO STRESS',
      heroFont: 'display', heroSize: 250, heroTop: 640, topBgColor: '#F2EADF', heroColor: '#E0241B', bottomStripeColor: '#E0241B', showStripe: false,
      zineColor: '#FF4FA3', zineShadowColor: '#C2186F', zineBg: '#2E7BF0', zineTop: 330, hearts: true,
      sfx: [
        { src: 'sfx/trans_whoosh.wav', frame: 0, volume: 0.5 },
        { src: 'sfx/trans_flick.wav', frame: 14, volume: 0.8 },
        { src: 'sfx/meme_bass.wav', frame: 30, volume: 0.8 },
        { src: 'sfx/meme_yeey.wav', frame: 70, volume: 0.7 },
      ],
    },
  ],
};

export const defaultMemeVideoProps: MemeVideoProps = MemeVideoSchema.parse(defaultInput);
