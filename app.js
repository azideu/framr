/**
 * Framr — Photographer's Frame Web Application
 * Core Logic & Canvas Engine
 */

document.addEventListener('DOMContentLoaded', () => {
  
  // ==========================================================================
  // 1. DOM Elements & State Setup
  // ==========================================================================
  
  const state = {
    image: null, // HTMLImageElement loaded in memory
    imageName: 'forest.png',
    canvasRatio: '1:1', // '1:1', '4:5', '9:16', 'original'
    borderColor: '#FFFFFF',
    borderSize: 8, // percentage 0-30
    imageScale: 100, // percentage 50-150
    verticalOffset: 0, // percentage -20 to 20
    frameRounding: 0, // px for preview
    imageRounding: 0, // px for preview
    shadowBlur: 0, // px for preview
    shadowOpacity: 15, // percentage 0-100
    
    watermarkActive: false,
    watermarkText: '© Your Name',
    watermarkFont: 'EB Garamond', // 'EB Garamond', 'Inter', 'Alex Brush'
    watermarkPosition: 'bottom-center', // 'bottom-center', 'bottom-right', 'bottom-left'
    watermarkSize: 2.0, // percentage of canvas longest side
    watermarkOpacity: 60, // percentage 10-100
    
    exportFormat: 'image/jpeg',
    exportQuality: 95
  };

  // Preview elements
  const previewOuterFrame = document.getElementById('preview-outer-frame');
  const previewInnerCanvas = document.getElementById('preview-inner-canvas');
  const previewImageContainer = document.getElementById('preview-image-container');
  const previewImg = document.getElementById('preview-img');
  const previewWatermark = document.getElementById('preview-watermark');
  const exportResBadge = document.getElementById('export-res-badge');
  
  // Upload and Selection elements
  const imageInput = document.getElementById('image-input');
  const imageDropZone = document.getElementById('image-drop-zone');
  const sampleForestBtn = document.getElementById('sample-forest');
  const sampleArchitectureBtn = document.getElementById('sample-architecture');
  
  // Customization elements
  const ratioBtns = document.querySelectorAll('.ratio-btn');
  const colorSwatches = document.querySelectorAll('.color-swatch-btn');
  const customColorPicker = document.getElementById('custom-color-picker');
  
  // Sliders & Values
  const borderSizeSlider = document.getElementById('border-size-slider');
  const borderSizeVal = document.getElementById('border-size-val');
  
  const imageScaleSlider = document.getElementById('image-scale-slider');
  const imageScaleVal = document.getElementById('image-scale-val');
  
  const verticalOffsetSlider = document.getElementById('vertical-offset-slider');
  const verticalOffsetVal = document.getElementById('vertical-offset-val');
  
  const frameRoundingSlider = document.getElementById('frame-rounding-slider');
  const frameRoundingVal = document.getElementById('frame-rounding-val');
  
  const imageRoundingSlider = document.getElementById('image-rounding-slider');
  const imageRoundingVal = document.getElementById('image-rounding-val');
  
  const shadowBlurSlider = document.getElementById('shadow-blur-slider');
  const shadowBlurVal = document.getElementById('shadow-blur-val');
  const shadowOpacitySlider = document.getElementById('shadow-opacity-slider');
  const shadowOpacityVal = document.getElementById('shadow-opacity-val');
  const shadowOpacityGroup = document.getElementById('shadow-opacity-group');
  
  // Watermark Elements
  const watermarkToggle = document.getElementById('watermark-toggle');
  const watermarkOptionsPanel = document.getElementById('watermark-options-panel');
  const watermarkTextInput = document.getElementById('watermark-text');
  const watermarkFontSelect = document.getElementById('watermark-font');
  const watermarkPositionSelect = document.getElementById('watermark-position');
  const watermarkSizeSlider = document.getElementById('watermark-size-slider');
  const watermarkSizeVal = document.getElementById('watermark-size-val');
  const watermarkOpacitySlider = document.getElementById('watermark-opacity-slider');
  const watermarkOpacityVal = document.getElementById('watermark-opacity-val');
  
  // Actions
  const presetBtns = document.querySelectorAll('.preset-btn');
  const exportFormatSelect = document.getElementById('export-format');
  const jpgQualityGroup = document.getElementById('jpg-quality-group');
  const exportQualitySlider = document.getElementById('export-quality');
  const exportQualityVal = document.getElementById('export-quality-val');
  const downloadBtn = document.getElementById('download-btn');
  const resetBtn = document.getElementById('reset-btn');
  const themeToggle = document.getElementById('theme-toggle');

  // ==========================================================================
  // 2. Initial Setup & Event Listeners
  // ==========================================================================
  
  // Force default gallery dark-theme
  document.body.classList.remove('light-theme');
  document.body.classList.add('dark-theme');

  // Load active preloaded image
  loadImage(previewImg.src, 'forest.png');

  // Theme Toggle Event (Enforced dark mode only)
  themeToggle.addEventListener('click', () => {
    document.body.classList.remove('light-theme');
    document.body.classList.add('dark-theme');
    localStorage.setItem('theme', 'dark');
  });

  // Reset Button Event
  resetBtn.addEventListener('click', resetToDefaults);

  // ==========================================================================
  // 3. Image Import & Loader Logic
  // ==========================================================================
  
  // Input File Selection
  imageInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) handleFileImport(file);
  });

  // Drag and Drop Zone Triggers
  ['dragenter', 'dragover'].forEach(eventName => {
    imageDropZone.addEventListener(eventName, (e) => {
      e.preventDefault();
      imageDropZone.classList.add('drag-over');
    }, false);
  });

  ['dragleave', 'drop'].forEach(eventName => {
    imageDropZone.addEventListener(eventName, (e) => {
      e.preventDefault();
      imageDropZone.classList.remove('drag-over');
    }, false);
  });

  imageDropZone.addEventListener('drop', (e) => {
    const dt = e.dataTransfer;
    const file = dt.files[0];
    if (file) handleFileImport(file);
  });

  // Click sample images
  sampleForestBtn.addEventListener('click', () => {
    setSampleActive(sampleForestBtn);
    loadImage(sampleForestBtn.dataset.src, 'forest.png');
  });

  sampleArchitectureBtn.addEventListener('click', () => {
    setSampleActive(sampleArchitectureBtn);
    loadImage(sampleArchitectureBtn.dataset.src, 'architecture.png');
  });

  function setSampleActive(activeBtn) {
    document.querySelectorAll('.sample-thumb-btn').forEach(btn => btn.classList.remove('active'));
    activeBtn.classList.add('active');
  }

  function handleFileImport(file) {
    if (!file.type.startsWith('image/')) {
      alert('Please upload a valid image file (JPEG, PNG, WebP).');
      return;
    }
    
    // Clear sample active indicators
    document.querySelectorAll('.sample-thumb-btn').forEach(btn => btn.classList.remove('active'));
    
    const reader = new FileReader();
    reader.onload = (e) => {
      loadImage(e.target.result, file.name);
    };
    reader.readAsDataURL(file);
  }

  // General Image Loading into Memory
  function loadImage(src, name) {
    const img = new Image();
    // Only request CORS if the image is from an external HTTP source, to avoid blocking local file:// preview loading
    if (src.startsWith('http') && !src.includes(window.location.host)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      state.image = img;
      state.imageName = name;
      
      // Update Preview Display
      previewImg.src = src;
      
      // Recalculate and update the UI
      updateUI();
    };
    img.onerror = () => {
      alert('Failed to load image. If importing from local directory, ensure it is a valid format.');
    };
    img.src = src;
  }

  // ==========================================================================
  // 4. Customization Handler Events
  // ==========================================================================

  // Ratio Buttons Selection
  ratioBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      ratioBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.canvasRatio = btn.dataset.ratio;
      updateUI();
    });
  });

  // Frame swatches click
  colorSwatches.forEach(swatch => {
    swatch.addEventListener('click', () => {
      colorSwatches.forEach(s => s.classList.remove('active'));
      swatch.classList.add('active');
      state.borderColor = swatch.dataset.color;
      customColorPicker.value = swatch.dataset.color;
      updateUI();
    });
  });

  // Custom Color Picker input
  customColorPicker.addEventListener('input', (e) => {
    // Deactivate preset swatches unless one matches exactly
    colorSwatches.forEach(s => s.classList.remove('active'));
    state.borderColor = e.target.value;
    updateUI();
  });

  // Bind sliders to state changes
  borderSizeSlider.addEventListener('input', (e) => {
    state.borderSize = parseFloat(e.target.value);
    borderSizeVal.textContent = state.borderSize + '%';
    updateUI();
  });

  imageScaleSlider.addEventListener('input', (e) => {
    state.imageScale = parseInt(e.target.value);
    imageScaleVal.textContent = state.imageScale + '%';
    updateUI();
  });

  verticalOffsetSlider.addEventListener('input', (e) => {
    state.verticalOffset = parseFloat(e.target.value);
    verticalOffsetVal.textContent = state.verticalOffset + '%';
    updateUI();
  });

  frameRoundingSlider.addEventListener('input', (e) => {
    state.frameRounding = parseInt(e.target.value);
    frameRoundingVal.textContent = state.frameRounding + 'px';
    updateUI();
  });

  imageRoundingSlider.addEventListener('input', (e) => {
    state.imageRounding = parseInt(e.target.value);
    imageRoundingVal.textContent = state.imageRounding + 'px';
    updateUI();
  });

  shadowBlurSlider.addEventListener('input', (e) => {
    state.shadowBlur = parseInt(e.target.value);
    shadowBlurVal.textContent = state.shadowBlur + 'px';
    
    // Toggle shadow intensity slider row
    if (state.shadowBlur > 0) {
      shadowOpacityGroup.style.display = 'flex';
    } else {
      shadowOpacityGroup.style.display = 'none';
    }
    updateUI();
  });

  shadowOpacitySlider.addEventListener('input', (e) => {
    state.shadowOpacity = parseInt(e.target.value);
    shadowOpacityVal.textContent = state.shadowOpacity + '%';
    updateUI();
  });

  // Watermark Toggles and Sliders
  watermarkToggle.addEventListener('change', (e) => {
    state.watermarkActive = e.target.checked;
    if (state.watermarkActive) {
      watermarkOptionsPanel.classList.remove('collapsed');
      watermarkOptionsPanel.classList.add('expanded');
      previewWatermark.classList.remove('hidden');
    } else {
      watermarkOptionsPanel.classList.remove('expanded');
      watermarkOptionsPanel.classList.add('collapsed');
      previewWatermark.classList.add('hidden');
    }
    updateUI();
  });

  watermarkTextInput.addEventListener('input', (e) => {
    state.watermarkText = e.target.value;
    updateUI();
  });

  watermarkFontSelect.addEventListener('change', (e) => {
    state.watermarkFont = e.target.value;
    updateUI();
  });

  watermarkPositionSelect.addEventListener('change', (e) => {
    state.watermarkPosition = e.target.value;
    updateUI();
  });

  watermarkSizeSlider.addEventListener('input', (e) => {
    state.watermarkSize = parseFloat(e.target.value);
    watermarkSizeVal.textContent = state.watermarkSize.toFixed(1) + '%';
    updateUI();
  });

  watermarkOpacitySlider.addEventListener('input', (e) => {
    state.watermarkOpacity = parseInt(e.target.value);
    watermarkOpacityVal.textContent = state.watermarkOpacity + '%';
    updateUI();
  });

  // Export Settings selectors
  exportFormatSelect.addEventListener('change', (e) => {
    state.exportFormat = e.target.value;
    if (state.exportFormat === 'image/jpeg') {
      jpgQualityGroup.style.display = 'flex';
    } else {
      jpgQualityGroup.style.display = 'none';
    }
  });

  exportQualitySlider.addEventListener('input', (e) => {
    state.exportQuality = parseInt(e.target.value);
    exportQualityVal.textContent = state.exportQuality + '%';
  });

  // Preset Buttons Click Handler
  presetBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const presetType = btn.dataset.preset;
      applyPresetLook(presetType);
    });
  });

  // ==========================================================================
  // 5. Presets Processor & Defaults Reset
  // ==========================================================================
  
  function applyPresetLook(presetType) {
    // Default resets
    state.imageScale = 100;
    state.verticalOffset = 0;
    state.frameRounding = 0;
    state.imageRounding = 0;
    state.shadowBlur = 0;
    
    switch (presetType) {
      case 'gallery-white':
        state.borderColor = '#FFFFFF';
        state.borderSize = 8;
        break;
      case 'obsidian-dark':
        state.borderColor = '#0A0A0A';
        state.borderSize = 8;
        break;
      case 'polaroid':
        state.canvasRatio = '1:1';
        state.borderColor = '#F9F6F0';
        state.borderSize = 10;
        state.imageScale = 95;
        state.verticalOffset = -5; // Push up beautifully
        state.shadowBlur = 10;
        state.shadowOpacity = 12;
        break;
      case 'museum-cream':
        state.borderColor = '#F9F6F0';
        state.borderSize = 12;
        state.shadowBlur = 18;
        state.shadowOpacity = 15;
        break;
    }

    // Sync all controls to the new state
    syncControlsToState();
    updateUI();
  }

  function syncControlsToState() {
    // Sync buttons
    ratioBtns.forEach(b => {
      if (b.dataset.ratio === state.canvasRatio) b.classList.add('active');
      else b.classList.remove('active');
    });

    colorSwatches.forEach(s => {
      if (s.dataset.color.toLowerCase() === state.borderColor.toLowerCase()) s.classList.add('active');
      else s.classList.remove('active');
    });
    customColorPicker.value = state.borderColor;

    // Sync sliders
    borderSizeSlider.value = state.borderSize;
    borderSizeVal.textContent = state.borderSize + '%';
    
    imageScaleSlider.value = state.imageScale;
    imageScaleVal.textContent = state.imageScale + '%';
    
    verticalOffsetSlider.value = state.verticalOffset;
    verticalOffsetVal.textContent = state.verticalOffset + '%';
    
    frameRoundingSlider.value = state.frameRounding;
    frameRoundingVal.textContent = state.frameRounding + 'px';
    
    imageRoundingSlider.value = state.imageRounding;
    imageRoundingVal.textContent = state.imageRounding + 'px';
    
    shadowBlurSlider.value = state.shadowBlur;
    shadowBlurVal.textContent = state.shadowBlur + 'px';
    
    if (state.shadowBlur > 0) {
      shadowOpacityGroup.style.display = 'flex';
      shadowOpacitySlider.value = state.shadowOpacity;
      shadowOpacityVal.textContent = state.shadowOpacity + '%';
    } else {
      shadowOpacityGroup.style.display = 'none';
    }
  }

  function resetToDefaults() {
    state.canvasRatio = '1:1';
    state.borderColor = '#FFFFFF';
    state.borderSize = 8;
    state.imageScale = 100;
    state.verticalOffset = 0;
    state.frameRounding = 0;
    state.imageRounding = 0;
    state.shadowBlur = 0;
    state.shadowOpacity = 15;
    
    state.watermarkActive = false;
    state.watermarkText = '© Your Name';
    state.watermarkFont = 'EB Garamond';
    state.watermarkPosition = 'bottom-center';
    state.watermarkSize = 2.0;
    state.watermarkOpacity = 60;
    
    watermarkToggle.checked = false;
    watermarkOptionsPanel.classList.remove('expanded');
    watermarkOptionsPanel.classList.add('collapsed');
    previewWatermark.classList.add('hidden');

    syncControlsToState();
    updateUI();
  }

  // ==========================================================================
  // 6. Real-time Preview Render (Instant CSS variables)
  // ==========================================================================
  
  function updateUI() {
    if (!state.image) return;

    // 1. Aspect Ratio Configuration
    let arStyle = '1 / 1';
    if (state.canvasRatio === '4:5') arStyle = '4 / 5';
    else if (state.canvasRatio === '9:16') arStyle = '9 / 16';
    else if (state.canvasRatio === 'original') {
      arStyle = `${state.image.width} / ${state.image.height}`;
    }
    previewOuterFrame.style.aspectRatio = arStyle;

    // 2. Background Border Color
    previewOuterFrame.style.backgroundColor = state.borderColor;

    // 3. Border Padding Size
    previewInnerCanvas.style.padding = `${state.borderSize}%`;

    // 4. Image Rounding
    previewImageContainer.style.borderRadius = `${state.imageRounding}px`;

    // 5. Outer Frame Rounding
    previewOuterFrame.style.borderRadius = `${state.frameRounding}px`;

    // 6. Image Zoom & Offset Positioning
    const offsetPercent = state.verticalOffset;
    previewImg.style.transform = `scale(${state.imageScale / 100}) translateY(${offsetPercent}%)`;

    // 7. Dynamic Drop Shadow
    if (state.shadowBlur > 0) {
      const rgb = hexToRgb(state.borderColor);
      // If border is bright, shadow is dark. If border is dark, shadow has white glow, or standard subtle ambient occlusion.
      const shadowColorStr = isColorDark(rgb) 
        ? `rgba(255, 255, 255, ${state.shadowOpacity / 200})` 
        : `rgba(0, 0, 0, ${state.shadowOpacity / 100})`;
      
      const offset = state.shadowBlur * 0.3; // subtle y-offset
      previewImageContainer.style.boxShadow = `0px ${offset}px ${state.shadowBlur}px ${shadowColorStr}`;
    } else {
      previewImageContainer.style.boxShadow = 'none';
    }

    // 8. Watermark Text Settings
    if (state.watermarkActive) {
      previewWatermark.textContent = state.watermarkText;
      
      // Font selection
      if (state.watermarkFont === 'EB Garamond') {
        previewWatermark.style.fontFamily = "'EB Garamond', serif";
        previewWatermark.style.fontStyle = 'italic';
      } else if (state.watermarkFont === 'Alex Brush') {
        previewWatermark.style.fontFamily = "'Alex Brush', cursive";
        previewWatermark.style.fontStyle = 'normal';
      } else {
        previewWatermark.style.fontFamily = "'Inter', sans-serif";
        previewWatermark.style.fontStyle = 'normal';
      }

      // Placement & Class bindings
      previewWatermark.className = 'preview-watermark-overlay'; // clear previous
      previewWatermark.classList.add(`pos-${state.watermarkPosition}`);
      
      // Scale dynamically based on longest screen size of container
      const sizeMultiplier = state.watermarkSize * 6; // scaled relative to viewport
      previewWatermark.style.fontSize = `${sizeMultiplier}px`;
      
      // Text color contrast (Black text on white canvas, white text on dark canvas)
      const borderRgb = hexToRgb(state.borderColor);
      const isDark = isColorDark(borderRgb);
      previewWatermark.style.color = isDark ? '#FFFFFF' : '#000000';
      previewWatermark.style.opacity = state.watermarkOpacity / 100;
    }

    // 9. High-Res Export Dimensions Badge
    const dims = calculateExportDimensions();
    exportResBadge.textContent = `Target Export: ${dims.w} × ${dims.h} px (${(dims.w * dims.h / 1000000).toFixed(1)} MP)`;
  }

  // ==========================================================================
  // 7. Math Layout Solvers (Calculates lossless coordinate mapping)
  // ==========================================================================

  function calculateExportDimensions() {
    if (!state.image) return { w: 0, h: 0 };
    
    const W = state.image.width;
    const H = state.image.height;
    const P = state.borderSize / 100; // 0.0 to 0.30
    
    let canvasW = W;
    let canvasH = H;
    
    // We want the border size to represent a constant percentage of the LONGEST side of the canvas.
    // Therefore, Border Thickness B = longestSide * P.
    // Inner box represents (1 - 2P) of the canvas dimensions along its axes, if it spans fully.

    if (state.canvasRatio === 'original') {
      // Uniform border padding around original aspect ratio
      // Canvas dimensions increase to accommodate the padding on both sides
      // W = W_inner = CanvasW - 2 * CanvasW * P = CanvasW * (1 - 2P) => CanvasW = W / (1 - 2P)
      canvasW = Math.round(W / (1 - 2 * P));
      canvasH = Math.round(H / (1 - 2 * P));
    } else {
      // We have a target aspect ratio for the canvas, e.g. 1:1, 4:5, 9:16
      let ratioParts = state.canvasRatio.split(':');
      const targetRatio = parseInt(ratioParts[0]) / parseInt(ratioParts[1]); // e.g. 1.0, 0.8, 0.5625
      
      // Canvas aspect ratio R_c = targetRatio.
      // Longest side is canvasH (if R_c < 1, vertical) or canvasW (if R_c >= 1, horizontal).
      // Let's solve the bounds to ensure the image sits inside at full resolution:
      // Inside padding: Border width B = max(canvasW, canvasH) * P.
      // Image is centered in a box of size (canvasW - 2B) x (canvasH - 2B).
      
      // Let's run a precise Solver for Canvas size W_c & H_c:
      if (targetRatio === 1) {
        // Square: canvasW = canvasH = S.
        // Longest side is S. Border B = S * P.
        // Inner box = S(1 - 2P) x S(1 - 2P).
        // Since image is fit inside, the limiting axis determines scale:
        if (W >= H) {
          // Limited by width: W = S * (1 - 2P) => S = W / (1 - 2P)
          canvasW = canvasH = Math.round(W / (1 - 2 * P));
        } else {
          // Limited by height: H = S * (1 - 2P) => S = H / (1 - 2P)
          canvasW = canvasH = Math.round(H / (1 - 2 * P));
        }
      } else {
        // Vertical aspect ratios (4:5, 9:16)
        // targetRatio < 1 => canvasH is the longest side.
        // Border B = canvasH * P.
        // canvasW = canvasH * targetRatio.
        // Inner box width = canvasW - 2B = canvasH * (targetRatio - 2P).
        // Inner box height = canvasH - 2B = canvasH * (1 - 2P).
        
        // Let's check which axis is limiting.
        // Ratio of the inner box = InnerBoxW / InnerBoxH = (targetRatio - 2P) / (1 - 2P).
        const innerBoxRatio = (targetRatio - 2 * P) / (1 - 2 * P);
        const imageRatio = W / H;
        
        if (imageRatio >= innerBoxRatio) {
          // Image is wider than the inner box ratio. Limited by width:
          // W = canvasW - 2B = canvasH * (targetRatio - 2P)
          // canvasH = W / (targetRatio - 2P)
          canvasH = Math.round(W / (targetRatio - 2 * P));
          canvasW = Math.round(canvasH * targetRatio);
        } else {
          // Image is taller than the inner box ratio. Limited by height:
          // H = canvasH - 2B = canvasH * (1 - 2P)
          // canvasH = H / (1 - 2P)
          canvasH = Math.round(H / (1 - 2 * P));
          canvasW = Math.round(canvasH * targetRatio);
        }
      }
    }
    
    return { w: canvasW, h: canvasH };
  }

  // ==========================================================================
  // 8. High-Resolution Canvas Rendering & Export
  // ==========================================================================

  function renderHighResCanvas() {
    return new Promise((resolve) => {
      const img = state.image;
      const { w: canvasW, h: canvasH } = calculateExportDimensions();
      
      const canvas = document.createElement('canvas');
      canvas.width = canvasW;
      canvas.height = canvasH;
      const ctx = canvas.getContext('2d');
      
      // 1. Draw Background Frame
      ctx.fillStyle = state.borderColor;
      
      if (state.frameRounding > 0) {
        // Apply rounding to the outer frame
        // Translate slider px into equivalent high-res px
        // previewWidth is approx 500px, so we scale the radius relative to export dimensions
        const scaleFactor = canvasW / Math.min(previewOuterFrame.clientWidth || 500, 500);
        const highResFrameRadius = state.frameRounding * scaleFactor;
        
        ctx.beginPath();
        ctx.roundRect(0, 0, canvasW, canvasH, highResFrameRadius);
        ctx.fill();
        ctx.clip(); // Clip everything else within the rounded frame
      } else {
        ctx.fillRect(0, 0, canvasW, canvasH);
      }
      
      // Calculate Border thickness in high-res pixels
      const longestSide = Math.max(canvasW, canvasH);
      const B = longestSide * (state.borderSize / 100);
      
      // Inner Bounding Box
      const boxX = B;
      const boxY = B;
      const boxW = canvasW - 2 * B;
      const boxH = canvasH - 2 * B;
      
      // 2. Compute drawing position for the image (contain fit)
      const imageRatio = img.width / img.height;
      const boxRatio = boxW / boxH;
      
      let drawW, drawH;
      if (imageRatio >= boxRatio) {
        // Limited by width
        drawW = boxW;
        drawH = boxW / imageRatio;
      } else {
        // Limited by height
        drawH = boxH;
        drawW = boxH * imageRatio;
      }
      
      // Apply scaling/zoom modifier
      const scaleMultiplier = state.imageScale / 100;
      drawW *= scaleMultiplier;
      drawH *= scaleMultiplier;
      
      // Center coordinates inside the bounding box
      let drawX = boxX + (boxW - drawW) / 2;
      let drawY = boxY + (boxH - drawH) / 2;
      
      // Apply vertical offset relative to bounding box height
      const offsetPixels = (state.verticalOffset / 100) * boxH;
      drawY += offsetPixels;
      
      // 3. Draw Matte Shadow (if active)
      if (state.shadowBlur > 0) {
        ctx.save();
        
        const rgb = hexToRgb(state.borderColor);
        const shadowColorStr = isColorDark(rgb) 
          ? `rgba(255, 255, 255, ${state.shadowOpacity / 200})` 
          : `rgba(0, 0, 0, ${state.shadowOpacity / 100})`;
          
        const scaleFactor = canvasW / (previewOuterFrame.clientWidth || 500);
        const highResShadowBlur = state.shadowBlur * scaleFactor;
        
        ctx.shadowColor = shadowColorStr;
        ctx.shadowBlur = highResShadowBlur;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = highResShadowBlur * 0.3; // realistic offset
        
        // Draw a filled base behind the image to throw the shadow
        ctx.fillStyle = state.borderColor;
        
        if (state.imageRounding > 0) {
          const highResImageRadius = state.imageRounding * scaleFactor;
          ctx.beginPath();
          ctx.roundRect(drawX, drawY, drawW, drawH, highResImageRadius);
          ctx.fill();
        } else {
          ctx.fillRect(drawX, drawY, drawW, drawH);
        }
        
        ctx.restore();
      }
      
      // 4. Draw Clipped Image
      ctx.save();
      
      if (state.imageRounding > 0) {
        const scaleFactor = canvasW / (previewOuterFrame.clientWidth || 500);
        const highResImageRadius = state.imageRounding * scaleFactor;
        
        ctx.beginPath();
        ctx.roundRect(drawX, drawY, drawW, drawH, highResImageRadius);
        ctx.clip();
      }
      
      ctx.drawImage(img, drawX, drawY, drawW, drawH);
      ctx.restore();
      
      // 5. Render Watermark / Signature text
      if (state.watermarkActive) {
        ctx.save();
        
        // Determine font size based on percentage of longest side
        const fontSizePx = longestSide * (state.watermarkSize / 100);
        
        // Set Font Family & Style
        let fontStyle = '';
        if (state.watermarkFont === 'EB Garamond') {
          fontStyle = `italic ${fontSizePx}px 'EB Garamond', serif`;
        } else if (state.watermarkFont === 'Alex Brush') {
          fontStyle = `${fontSizePx * 1.2}px 'Alex Brush', cursive`; // script fonts need slightly larger scale
        } else {
          fontStyle = `500 ${fontSizePx}px 'Inter', sans-serif`;
        }
        ctx.font = fontStyle;
        
        // Contrast color
        const borderRgb = hexToRgb(state.borderColor);
        const isDark = isColorDark(borderRgb);
        ctx.fillStyle = isDark ? '#FFFFFF' : '#000000';
        ctx.globalAlpha = state.watermarkOpacity / 100;
        ctx.textBaseline = 'middle';
        
        // Text positioning coordinates
        const textWidth = ctx.measureText(state.watermarkText).width;
        const textHeight = fontSizePx;
        
        // Standard photographer margins relative to longest side
        const marginX = canvasW * 0.04;
        const marginY = canvasH - (longestSide * 0.025);
        
        let targetX = canvasW / 2;
        let targetY = marginY;
        
        if (state.watermarkPosition === 'bottom-center') {
          ctx.textAlign = 'center';
          targetX = canvasW / 2;
        } else if (state.watermarkPosition === 'bottom-left') {
          ctx.textAlign = 'left';
          targetX = marginX;
        } else if (state.watermarkPosition === 'bottom-right') {
          ctx.textAlign = 'right';
          targetX = canvasW - marginX;
        }
        
        ctx.fillText(state.watermarkText, targetX, targetY);
        ctx.restore();
      }
      
      resolve(canvas);
    });
  }

  // Action Button for Export Download
  downloadBtn.addEventListener('click', async () => {
    if (!state.image) return;
    
    // UI Visual feedback
    downloadBtn.disabled = true;
    downloadBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Rendering Pro High-Res...';
    
    // Add brief delay to let UI thread update spinner
    setTimeout(async () => {
      try {
        const canvas = await renderHighResCanvas();
        
        // Set output mime and construct file name
        const mimeType = state.exportFormat;
        const extension = mimeType === 'image/png' ? 'png' : 'jpg';
        const rawName = state.imageName.substring(0, state.imageName.lastIndexOf('.')) || state.imageName;
        const outFilename = `${rawName}_framed.${extension}`;
        
        // Export base64 data URL
        const qualityVal = state.exportQuality / 100;
        const dataUrl = canvas.toDataURL(mimeType, mimeType === 'image/jpeg' ? qualityVal : undefined);
        
        // Trigger download
        const link = document.createElement('a');
        link.download = outFilename;
        link.href = dataUrl;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } catch (err) {
        console.error('Error rendering image: ', err);
        alert('An error occurred during rendering. Try reduction in image sizing.');
      } finally {
        downloadBtn.disabled = false;
        downloadBtn.innerHTML = '<i class="fa-solid fa-download"></i> Download High-Res Image';
      }
    }, 100);
  });

  // ==========================================================================
  // 9. Utility Functions (Hex/RGB conversion, luminance checking)
  // ==========================================================================
  
  function hexToRgb(hex) {
    // Expand shorthand form (e.g. "03F") to full form (e.g. "0033FF")
    const shorthandRegex = /^#?([a-f\d])([a-f\d])([a-f\d])$/i;
    const fullHex = hex.replace(shorthandRegex, (m, r, g, b) => r + r + g + g + b + b);
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(fullHex);
    return result ? {
      r: parseInt(result[1], 16),
      g: parseInt(result[2], 16),
      b: parseInt(result[3], 16)
    } : { r: 255, g: 255, b: 255 };
  }

  function isColorDark(rgb) {
    // Relative luminance formula to determine dark contrast
    const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b);
    return luminance < 128; // returns true if dark color, false if light
  }

});
