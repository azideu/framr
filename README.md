# Framr — Fine Art Photographer Borders & Matte Exporter

Framr is a client-side web application designed for photographers to format their images with professional gallery-style matte frames and borders, ideal for Instagram layouts (1:1, 4:5, 9:16) or high-resolution print previews.

Unlike other photo-framing utilities, **Framr preserves 100% of your uploaded photo's original pixel dimensions during export**. It handles live previews with responsive CSS layouts and runs a mathematical solver on an offscreen HTML5 canvas (plus a parallel Web Worker pool for batch exports) when downloading.

---

## Key Features

- **Single & Batch Modes**: Frame an individual photo or import a batch queue with filmstrip navigation, live per-item status badges, and single-ZIP or individual-file export.
- **Dynamic Aspect Ratios**: Fit any orientation inside **Instagram Square (1:1)**, **Instagram Portrait (4:5)**, **Instagram Story (9:16)**, or preserve your **Original Aspect Ratio** while adding uniform borders.
- **Curated Color Palettes**: Switch between fine-art swatches (*Gallery White*, *Museum Cream*, *Warm Gray*, *Deep Charcoal*, *Obsidian Black*, *Minimalist Sage*) or pick any custom hex color.
- **Advanced Spacing & Styling Controls**:
  - *Border Thickness* (Whitagram-compatible 0–100 scale, up to 25% per side)
  - *Image Scale / Zoom* (50% to 150%) and *Vertical Offset* (-20% to +20%)
  - *Frame & Inner Image Rounding* (0px to 40px)
  - *Print Matte Drop Shadow* with contrast-aware ambient shadow intensity
- **Typography Signatures & Watermarks**: Add a signature in *EB Garamond* (Serif), *Inter* (Minimalist), or *Alex Brush* (Autograph) with adjustable size, opacity, and corner placement.
- **Lossless Exports & Zero-Dependency ZIP**: High-resolution **PNG** or customizable quality **JPEG**, plus a built-in PKWARE STORE ZIP builder for batch exports.

---

## Architecture & Tech Stack

- **React 19 + TypeScript**: Modular components (`src/components/`), custom state/export hooks (`src/hooks/`), and strict TypeScript types (`src/types/`).
- **Vite 6**: Fast HMR development, ES module Web Worker bundling (`src/engine/batchWorker.ts`), and static production builds (`dist/`) ready for GitHub Pages.
- **Pure Canvas & ZIP Engine (`src/engine/`)**: Shared rendering pipeline (`canvasRenderer.ts`), layout solver (`layout.ts`), color luminance utilities (`color.ts`), concurrent thumbnail generator (`thumbnailGenerator.ts`), and zero-dependency ZIP writer (`zip.ts`).

---

## Local Development

```bash
# Install dependencies
npm install

# Start Vite dev server
npm run dev

# Run unit tests
npm test

# Type-check and build production bundle
npm run build

# Preview production build locally
npm run preview
```

---

## Deployment

The included GitHub Actions workflow in `.github/workflows/deploy.yml` runs `npm ci` and `npm run build`, then deploys `dist/` automatically to GitHub Pages on pushes to `main` or `master`.

---

*Crafted for photographers who value every pixel.*
