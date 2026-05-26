# Framr — Fine Art Photographer Borders & Matte Exporter

Framr is a premium, client-side web application designed for photographers to format their images with professional gallery-style matte frames and borders, perfect for Instagram layouts (1:1, 4:5, 9:16) or high-quality print previews.

Unlike other photo-framing utilities, **Framr preserves 100% of your uploaded photo's original pixel dimensions during export**. It handles live previews at highly performant CSS speeds, and runs a dedicated mathematical solver on an offscreen HTML5 canvas when downloading, giving you lossless high-resolution output.

---

## Key Features

- **Dynamic Aspect Ratios**: Easily fit any orientation inside **Instagram Square (1:1)**, **Instagram Portrait (4:5)**, **Instagram Story (9:16)**, or preserve your **Original Aspect Ratio** while adding uniform borders.
- **Curated Color Palettes**: Switch between fine-art Swatches such as *Gallery White*, *Museum Cream*, *Warm Gray*, *Deep Charcoal*, *Obsidian Black*, and *Minimalist Sage*, or choose a custom hex color via the integrated palette picker.
- **Advanced Spacing Controls**:
  - *Border Thickness*: Uniform outer margins (0% to 30% of canvas).
  - *Image Zoom & Crop*: Scale your photo inside the frame (50% to 150%).
  - *Vertical Offset (Matte Style)*: Shift the photo vertically to leave a wider border on the bottom for a classic Polaroid or museum gallery mounting style.
- **Styling Details**:
  - *Outer Frame Rounding* (0px to 40px)
  - *Inner Image Rounding* (0px to 40px)
  - *Print Matte Drop Shadow*: Adds subtle ambient occlusion drop shadows beneath the photo to simulate real gallery matting depth.
- **Typography Signatures & Watermarks**: Add a delicate signature. Choose between *EB Garamond* (Elegant Serif), *Inter* (Minimalist Sans-serif), or *Alex Brush* (Autograph Cursive Script) with adjustable size, opacity, and multi-corner placements.
- **Lossless Exports**: High-speed offscreen rendering that supports lossless **PNG** or customizable quality **JPEG** with file download capabilities.

---

## Technologies Used

1. **HTML5**: Structured semantic nodes.
2. **Vanilla CSS3**: Flexible grid and flex layouts, custom-styled sliders, CSS Variables, dark/light theme properties, and hardware-accelerated transforms for 60fps responsive previews.
3. **Vanilla JavaScript (ES6)**: File reader engines, color luminance analyzers, custom bounding box math solvers, offscreen `<canvas>` drawing, and dynamic content download routines.

---

## Deployment & Hosting

### Deploying to GitHub Pages
Framr has **zero dependencies** and requires **no build/compile step**. Hosting it is as simple as publishing static files!

1. Create a new repository on GitHub.
2. Initialize git in your local directory:
   ```bash
   git init
   git add .
   git commit -m "Initial commit of Framr"
   ```
3. Link your local repo to GitHub:
   ```bash
   git remote add origin https://github.com/your-username/your-repo-name.git
   ```
4. Push to the default branch (e.g. `main`):
   ```bash
   git branch -M main
   git push -u origin main
   ```
5. The included GitHub Actions workflow inside `.github/workflows/deploy.yml` will automatically build, package, and deploy your site to GitHub Pages!

---

## Local Development

To run the application locally:
1. Double-click the `index.html` file in any web browser, or
2. Run a simple static web server:
   ```bash
   # Using Python
   python -m http.server 8000
   
   # Or using Node.js (npx)
   npx serve .
   ```
3. Open `http://localhost:8000` or `http://localhost:3000` in your web browser.

---

*Crafted for photographers who value every pixel.*
