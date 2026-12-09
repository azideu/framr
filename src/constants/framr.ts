import type {
  CanvasRatio,
  CaptionLayout,
  CarouselSettings,
  CarouselSlideCount,
  CarouselSlideRatio,
  ExportSettings,
  FrameSettings,
  PresetId,
  WatermarkFont,
  WatermarkPosition,
} from '../types/framr';

export const DEFAULT_FRAME_SETTINGS: FrameSettings = {
  canvasRatio: '1:1',
  borderColor: '#FFFFFF',
  borderSize: 20,
  imageScale: 100,
  verticalOffset: 0,
  frameRounding: 0,
  imageRounding: 0,
  shadowBlur: 0,
  shadowOpacity: 15,
  watermarkActive: false,
  watermarkText: '© Your Name',
  watermarkFont: 'EB Garamond',
  watermarkPosition: 'bottom-center',
  watermarkSize: 2.0,
  watermarkOpacity: 60,
  captionLayout: 'split-gallery',
  exifShowCamera: true,
  exifShowLens: false,
  exifShowExposure: true,
  exifShowDate: false,
};

export const DEFAULT_EXPORT_SETTINGS: ExportSettings = {
  exportFormat: 'image/jpeg',
  exportQuality: 95,
  batchExportMode: 'zip',
};

export const DEFAULT_CAROUSEL_SETTINGS: CarouselSettings = {
  slideRatio: '4:5',
  slideCount: 2,
  autoCount: true,
  showGuides: true,
};

export const CAROUSEL_SLIDE_COUNTS: readonly CarouselSlideCount[] = [2, 3, 4, 5];

export interface CarouselRatioOption {
  value: CarouselSlideRatio;
  name: string;
  desc: string;
  shapeClass: string;
}

export const CAROUSEL_SLIDE_RATIOS: readonly CarouselRatioOption[] = [
  {
    value: '4:5',
    name: 'Portrait (4:5)',
    desc: 'Instagram Carousel',
    shapeClass: 'ratio-4-5',
  },
  {
    value: '1:1',
    name: 'Square (1:1)',
    desc: 'Instagram Square',
    shapeClass: 'ratio-1-1',
  },
];

export interface SamplePhoto {
  id: 'forest' | 'architecture';
  label: string;
  name: string;
  src: string;
}

const baseUrl = import.meta.env.BASE_URL || './';

export const SAMPLES: readonly SamplePhoto[] = [
  {
    id: 'forest',
    label: 'Landscape',
    name: 'forest.png',
    src: `${baseUrl}sample-images/forest.png`,
  },
  {
    id: 'architecture',
    label: 'Architecture',
    name: 'architecture.png',
    src: `${baseUrl}sample-images/architecture.png`,
  },
];

export interface PresetConfig {
  id: PresetId;
  label: string;
  swatchClass: 'white' | 'black' | 'polaroid' | 'cream';
  overrides: Partial<FrameSettings>;
}

export const PRESET_BASE_RESET: Partial<FrameSettings> = {
  imageScale: 100,
  verticalOffset: 0,
  frameRounding: 0,
  imageRounding: 0,
  shadowBlur: 0,
};

export const PRESETS: readonly PresetConfig[] = [
  {
    id: 'gallery-white',
    label: 'Minimal White',
    swatchClass: 'white',
    overrides: {
      borderColor: '#FFFFFF',
      borderSize: 20,
    },
  },
  {
    id: 'obsidian-dark',
    label: 'Obsidian Dark',
    swatchClass: 'black',
    overrides: {
      borderColor: '#0A0A0A',
      borderSize: 20,
    },
  },
  {
    id: 'polaroid',
    label: 'Polaroid Matte (1:1)',
    swatchClass: 'polaroid',
    overrides: {
      canvasRatio: '1:1',
      borderColor: '#F9F6F0',
      borderSize: 40,
      imageScale: 95,
      verticalOffset: -5,
      shadowBlur: 10,
      shadowOpacity: 12,
    },
  },
  {
    id: 'museum-cream',
    label: 'Museum Warm',
    swatchClass: 'cream',
    overrides: {
      borderColor: '#F9F6F0',
      borderSize: 48,
      shadowBlur: 18,
      shadowOpacity: 15,
    },
  },
];

export interface RatioOption {
  value: CanvasRatio;
  name: string;
  desc: string;
  shapeClass: string;
}

export const RATIO_OPTIONS: readonly RatioOption[] = [
  {
    value: '1:1',
    name: 'Square (1:1)',
    desc: 'Instagram Standard',
    shapeClass: 'ratio-1-1',
  },
  {
    value: '4:5',
    name: 'Portrait (4:5)',
    desc: 'Instagram Portrait',
    shapeClass: 'ratio-4-5',
  },
  {
    value: '9:16',
    name: 'Story (9:16)',
    desc: 'Stories / Reels',
    shapeClass: 'ratio-9-16',
  },
  {
    value: 'original',
    name: 'Original Ratio',
    desc: 'Expand border only',
    shapeClass: 'ratio-orig',
  },
];

export interface ColorSwatchOption {
  color: string;
  title: string;
}

export const COLOR_SWATCHES: readonly ColorSwatchOption[] = [
  { color: '#FFFFFF', title: 'Gallery White' },
  { color: '#F9F6F0', title: 'Museum Cream' },
  { color: '#E5E4E2', title: 'Warm Gray' },
  { color: '#1E1E1E', title: 'Deep Charcoal' },
  { color: '#0A0A0A', title: 'Obsidian Black' },
  { color: '#D2D8CF', title: 'Minimal Sage' },
];

export const WATERMARK_FONTS: readonly { value: WatermarkFont; label: string }[] = [
  { value: 'EB Garamond', label: 'EB Garamond (Serif)' },
  { value: 'Inter', label: 'Inter (Minimalist)' },
  { value: 'Alex Brush', label: 'Alex Brush (Autograph)' },
];

export const WATERMARK_POSITIONS: readonly { value: WatermarkPosition; label: string }[] = [
  { value: 'bottom-center', label: 'Bottom Center' },
  { value: 'bottom-right', label: 'Bottom Right' },
  { value: 'bottom-left', label: 'Bottom Left' },
];

export interface CaptionLayoutOption {
  value: CaptionLayout;
  label: string;
  desc: string;
}

export const CAPTION_LAYOUTS: readonly CaptionLayoutOption[] = [
  { value: 'split-gallery', label: 'Split Gallery', desc: 'EXIF left · Sign right' },
  { value: 'exif-centered', label: 'EXIF Plaque', desc: '2-line centered' },
  { value: 'exif-only', label: 'EXIF Single', desc: '1-line technical' },
  { value: 'signature-only', label: 'Signature', desc: 'Free text only' },
];
