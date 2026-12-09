# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary users**: Enthusiast and working photographers preparing single photos or multi-photo shoots for Instagram (`1:1`, `4:5`, `9:16`) and photography portfolios.
- **Core job**: Frame, mat, optionally sign, and export full-resolution photographs cleanly without cropping away pixels, losing resolution, or uploading files to external servers.

## Product Purpose

Framr is a client-side fine-art photo framing and matte exporter. It solves the tedium and quality loss of preparing photos for social feeds and portfolio previews by pairing instant live CSS previews with a lossless high-resolution HTML5 Canvas exporter for both individual photos and batch shoots.

Success means a photographer can import a photo or an entire shoot, dial in matte framing in seconds (with per-frame zoom/offset tweaks where needed), and download crisp, full-pixel-resolution JPEGs, PNGs, or a ZIP archive on the first try.

## Positioning

- **100% client-side, privacy-first processing**: Photos stay strictly in browser memory (`File`, `ImageBitmap`, `Canvas` / `OffscreenCanvas`); nothing is ever uploaded to a backend.
- **Lossless pixel preservation**: A mathematical layout solver computes export canvas dimensions directly from the source photo's full pixel dimensions rather than downscaling to a fixed preset canvas size.
- **Zero-dependency batch engine**: Parallel Web Worker rendering (`OffscreenCanvas`) paired with a built-in PKWARE STORE ZIP builder runs offline/statically without server round-trips or third-party ZIP libraries.

## Operating Context

- **Environment**: Desktop-first studio workspace (`sidebar + spotlight preview + contact-sheet filmstrip`) with responsive mobile web support (`<= 1100px` and `<= 680px` breakpoints).
- **Real-world inputs**: Local JPG, PNG, and WebP photos, including long camera and drone filenames (e.g. `DJI_20260830131952_0080_D.jpg`), mixed landscape and portrait orientations, and large multi-photo batches.
- **Hosting & runtime**: Static React 19 + TypeScript + Vite single-page bundle deployed to GitHub Pages via `.github/workflows/deploy.yml`.

## Capabilities and Constraints

- **Confirmed capabilities**:
  - **Modes**: Single photo mode and Batch contact-sheet mode (with automatic escalation when dropping multiple files).
  - **Framing & Matting**: Aspect ratios (`1:1`, `4:5`, `9:16`, `original`), curated matte swatches + custom hex picker, Whitagram-compatible border thickness (`0–100` scale mapping to `0–25%` per side of longest edge), image zoom (`50–150%`), vertical matte offset (`-20%` to `+20%`), outer frame rounding, inner image rounding, contrast-aware drop shadows, and quick presets (`Minimal White`, `Obsidian Dark`, `Polaroid Matte`, `Museum Warm`).
  - **Batch Contact Sheet**: Direct drag-and-drop import, drag-to-reorder tiles, `Shift`/`Cmd`/`Ctrl`-click multi-select and bulk removal, inline `Clear` confirmation, 6-second deferred URL revocation with **Undo**, keyboard stepping (`←`/`→`/`Home`/`End`/`Escape`), per-photo `Image Scale / Zoom` and `Vertical Offset` overrides (`All` vs `This Photo` scope with tile indicator dots), per-item export status badges with failure details, **Retry Failed (N)** recovery, and cancellable ZIP or individual-file export.
  - **Signature Watermark**: Toggleable signature text (`EB Garamond`, `Inter`, `Alex Brush`), bottom corner/center placement, size, and opacity (rendered on main-thread canvas when active).
  - **Export**: JPEG (`70–100%` quality) and lossless PNG.
- **Hard constraints**:
  - Images must never leave the client browser (no backend upload/processing APIs).
  - Exports must preserve 100% of the source photo's original pixel dimensions.
  - Instant zero-account workflow (no sign-up, login gate, paywall, or blocking onboarding modal).
  - Must build as a static bundle compatible with subpath hosting on GitHub Pages (`base: './'`).
- **Terminology**: Use photography/darkroom terms consistently (`Photos`, `Frames`, `Batch Queue`, `Shared framing`), not generic converter jargon (`items`, `records`, `files`).
- **Open / undecided decisions**:
  - Whether per-photo overrides in Batch mode will eventually expand beyond `Image Scale` and `Vertical Offset` (e.g., per-photo aspect ratio or watermark visibility) remains open; currently only zoom and vertical offset are per-photo while all other framing settings are shared.

## Brand Commitments

- **Name & positioning**: **FRAMR** (`Studio` badge, *Fine Art Borders & Matte Exporter*).
- **Voice**: Concise, restrained studio-grade language; actionable labels and concrete error/recovery messages.

## Evidence on Hand

- Bundled sample photos for immediate evaluation: `public/sample-images/forest.png` and `public/sample-images/architecture.png`.
- Automated unit test coverage for pure color, layout solver, override resolution, array reorder, filename truncation, CRC-32, and ZIP archive structure in `src/engine/__tests__/engine.test.ts`.
- **Absences**: No external customer testimonials, press quotes, usage metrics, or paid tiers exist in this project; future surfaces must not fabricate them.

## Product Principles

1. **Preserve every pixel**: Never sacrifice original image resolution or truthfulness of aspect ratio for preview convenience.
2. **Privacy and immediacy first**: Keep all image decoding, rendering, and packaging 100% local in the browser with zero account friction.
3. **Speak like a photographer's darkroom**: Surface true photo orientations, frame indices, and distinguishing filename suffixes so contact-sheet curation feels effortless.
4. **Make destructive curation forgiving**: Guard bulk clears, defer blob revocation with Undo, and offer targeted retry recovery when exports fail.

## Accessibility & Inclusion

- Target **WCAG 2.1 AA** across desktop and mobile web: `>= 4.5:1` contrast on labels/metadata, visible `:focus-visible` outlines, semantic list/button controls (no nested interactive descendants), full keyboard navigation (`Tab`, `ArrowLeft`/`ArrowRight`, `Home`/`End`, `Escape`), accessible status labels (`role="status"`, `aria-live="polite"`), touch-safe action targets on coarse pointers, and `@media (prefers-reduced-motion: reduce)` support.
