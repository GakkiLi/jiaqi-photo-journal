// Author: Jiaqi LI
export function openM9Viewfinder({ controller }) {
  // Authentic Leica M6 back-door ISO/ASA scale (6..6400)
  const ISO_VALUES = [6, 12, 25, 50, 100, 200, 400, 800, 1600, 3200, 6400];
  // Authentic Leica M6 top-plate shutter speed dial (1000..1, flash sync, B)
  const SHUTTERS = [
    { label: '1000', led: '1/1000', seconds: 1 / 1000, frames: 1, simMs: 20 },
    { label: '500', led: '1/500', seconds: 1 / 500, frames: 1, simMs: 36 },
    { label: '250', led: '1/250', seconds: 1 / 250, frames: 1, simMs: 65 },
    { label: '125', led: '1/125', seconds: 1 / 125, frames: 2, simMs: 110 },
    { label: '60', led: '1/60', seconds: 1 / 60, frames: 3, simMs: 220 },
    { label: '⚡', led: '1/50', seconds: 1 / 50, frames: 3, simMs: 260, amber: true, flash: true },
    { label: '30', led: '1/30', seconds: 1 / 30, frames: 5, simMs: 420 },
    { label: '15', led: '1/15', seconds: 1 / 15, frames: 7, simMs: 720 },
    { label: '8', led: '1/8', seconds: 1 / 8, frames: 11, simMs: 1200 },
    { label: '4', led: '1/4', seconds: 1 / 4, frames: 15, simMs: 1950 },
    { label: '2', led: '1/2', seconds: 1 / 2, frames: 19, simMs: 3100 },
    { label: '1', led: '1"', seconds: 1, frames: 24, simMs: 4800 },
    { label: 'B', led: 'B (3")', seconds: 3, frames: 34, simMs: 9200, amber: true }
  ];
  const SHUTTER_STEP_DEG = 24;
  const ISO_STEP_DEG = 24;
  // Baseline proper exposure: ISO 400 at 1/60s (EV = 0)
  const BASE_ISO = 400;
  const BASE_SHUTTER = 1 / 60;

  let isoIndex = 6; // 400
  let shutterIndex = 4; // 60 (1/60)
  let targetFocus = 0.68; // Sweet spot on focus ring (0..1)
  let focusValue = 0.34; // Start slightly off-focus so visitor aligns the yellow patch
  let capturing = false;
  let rafId = 0;
  let lastFrameTime = 0;
  let latestDataUrl = '';
  let latestBlob = null;
  let latestFilename = 'earth-moon.png';
  const FOCUS_MARKS = [
    { pos: 0.0, label: '0.7' },
    { pos: 0.14, label: '0.8' },
    { pos: 0.27, label: '1' },
    { pos: 0.4, label: '1.2' },
    { pos: 0.52, label: '1.5' },
    { pos: 0.64, label: '2' },
    { pos: 0.76, label: '3' },
    { pos: 0.88, label: '5' },
    { pos: 1.0, label: '∞' }
  ];
  const FOCUS_TRACK_TRAVEL = 360;
  let activeFocusDrag = null;
  let activeWheelDrag = null;

  let dialog = document.querySelector('#m9-viewfinder-dialog');
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = 'm9-viewfinder-dialog';
    dialog.className = 'm9-dialog';
    dialog.setAttribute('aria-label', 'M9');
    document.body.append(dialog);
  }

  const formatShutterLed = s => s.led;
  const flashSvg = '<svg class="m9-flash-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M11.5 13.5 7 9.5l2.5-2.5L4.5 2.5"/><path d="M4.5 6V2.5H8"/></svg>';
  const hollowTriangleSvg = '<svg viewBox="0 0 14 12" aria-hidden="true"><polygon points="7,10.5 1.5,1.5 12.5,1.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>';

  dialog.innerHTML = `<div class="m9-shell">
    <button type="button" class="m9-close" data-m9-close aria-label="Close">✕</button>
    <div class="m9-stage">
      <canvas class="m9-live-canvas" width="900" height="600"></canvas>
      <div class="m9-overlay">
        <div class="m9-framelines">
          <svg class="m9-framelines-svg" viewBox="0 0 300 200" preserveAspectRatio="none" aria-hidden="true">
            <!-- Leica M 35mm outer brightlines (open corners + bottom meter gap) -->
            <line x1="30" y1="2" x2="270" y2="2"/>
            <line x1="2" y1="22" x2="2" y2="178"/>
            <line x1="298" y1="22" x2="298" y2="178"/>
            <line x1="30" y1="198" x2="88" y2="198"/>
            <line x1="212" y1="198" x2="270" y2="198"/>
            <!-- Paired 135mm inner corner marks around rangefinder patch -->
            <path d="M111 76V66h10"/>
            <path d="M189 76V66h-10"/>
            <path d="M111 124v10h10"/>
            <path d="M189 124v10h-10"/>
          </svg>
          <div class="m9-led-bar" aria-live="polite">
            <span class="m9-meter">
              <span data-m9-meter="under" aria-label="Underexposed"><svg viewBox="0 0 10 10" aria-hidden="true"><polygon points="1.5,1 9,5 1.5,9"/></svg></span>
              <span data-m9-meter="ok" aria-label="Balanced exposure"><svg viewBox="0 0 10 10" aria-hidden="true"><circle cx="5" cy="5" r="3.4"/></svg></span>
              <span data-m9-meter="over" aria-label="Overexposed"><svg viewBox="0 0 10 10" aria-hidden="true"><polygon points="8.5,1 1,5 8.5,9"/></svg></span>
            </span>
          </div>
        </div>
      </div>
      <div class="m9-shutter-curtain"></div>
      <div class="m9-result" hidden>
        <div class="m9-result-frame"><img alt="Captured Earth-Moon exposure"></div>
        <div class="m9-result-bar">
          <div class="m9-result-meta">
            <span class="m9-result-exif"></span>
          </div>
          <div class="m9-result-actions">
            <button type="button" class="m9-btn m9-icon-btn" data-m9-retake aria-label="Shoot again" title="Shoot again"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg></button>
            <button type="button" class="m9-btn m9-btn-primary m9-icon-btn" data-m9-download aria-label="Save PNG" title="Save PNG"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v12"/><path d="m7 11 5 5 5-5"/><path d="M5 20h14"/></svg></button>
          </div>
        </div>
      </div>
    </div>
    <div class="m9-controls">
      <div class="m9-focus-row">
        <div class="m9-focus-ring" data-m9-focus-ring role="slider" tabindex="0" aria-label="Focus" aria-valuemin="0" aria-valuemax="1" aria-valuenow="${focusValue}">
          <div class="m9-focus-track" data-m9-focus-track>
            <div class="m9-focus-scale">
              ${FOCUS_MARKS.map(m => `<span class="m9-focus-mark" style="left:${80 + m.pos * FOCUS_TRACK_TRAVEL}px">${m.label}</span>`).join('')}
            </div>
            <div class="m9-focus-grip"><span class="m9-focus-tab" aria-hidden="true"></span></div>
          </div>
        </div>
      </div>
      <div class="m9-wheel-slot">
        <div class="m9-wheel-window" data-m9-wheel="shutter" role="slider" tabindex="0" aria-label="Shutter">
          <span class="m9-wheel-pointer" aria-hidden="true">${hollowTriangleSvg}</span>
          <div class="m9-wheel-disc" data-m9-disc="shutter">
            <div class="m9-wheel-knurl"></div>
            ${SHUTTERS.map((s, idx) => `<button type="button" class="m9-wheel-tick${s.amber ? ' is-amber' : ''}" data-m9-shutter="${idx}" style="transform:rotate(${idx * SHUTTER_STEP_DEG}deg)" aria-pressed="${idx === shutterIndex}" aria-label="${s.led}">${s.flash ? flashSvg : s.label}</button>`).join('')}
          </div>
        </div>
        <span class="m9-wheel-tag">S</span>
      </div>
      <div class="m9-shutter-wrap">
        <button type="button" class="m9-shutter-btn" data-m9-shoot aria-label="Shutter" title="Space"></button>
      </div>
      <div class="m9-wheel-slot">
        <div class="m9-wheel-window" data-m9-wheel="iso" role="slider" tabindex="0" aria-label="ISO">
          <span class="m9-wheel-pointer" aria-hidden="true">${hollowTriangleSvg}</span>
          <div class="m9-wheel-disc is-iso" data-m9-disc="iso">
            <div class="m9-wheel-subticks"></div>
            ${ISO_VALUES.map((iso, idx) => `<button type="button" class="m9-wheel-tick" data-m9-iso="${idx}" style="transform:rotate(${idx * ISO_STEP_DEG}deg)" aria-pressed="${idx === isoIndex}">${iso}</button>`).join('')}
          </div>
        </div>
        <span class="m9-wheel-tag">ISO</span>
      </div>
    </div>
  </div>`;

  const liveCanvas = dialog.querySelector('.m9-live-canvas');
  const liveCtx = liveCanvas.getContext('2d', { willReadFrequently: true });
  const curtain = dialog.querySelector('.m9-shutter-curtain');
  const resultPane = dialog.querySelector('.m9-result');
  const resultImg = dialog.querySelector('.m9-result-frame img');
  const resultExif = dialog.querySelector('.m9-result-exif');
  const shootBtn = dialog.querySelector('[data-m9-shoot]');
  const focusRing = dialog.querySelector('[data-m9-focus-ring]');
  const focusTrack = dialog.querySelector('[data-m9-focus-track]');
  const shutterDisc = dialog.querySelector('[data-m9-disc="shutter"]');
  const isoDisc = dialog.querySelector('[data-m9-disc="iso"]');

  const defocusAmount = () => Math.abs(focusValue - targetFocus);
  const isInFocus = () => defocusAmount() <= 0.035;

  function formatFocusDistance(val) {
    if (val >= 0.96) return '∞';
    const meters = 0.7 * Math.pow(18, val);
    return meters < 3 ? `${meters.toFixed(1)}m` : `${Math.round(meters)}m`;
  }

  const currentEV = () => {
    const iso = ISO_VALUES[isoIndex];
    const shutter = SHUTTERS[shutterIndex].seconds;
    return Math.log2(iso / BASE_ISO) + Math.log2(shutter / BASE_SHUTTER);
  };

  function updateReadouts(dragKind = null, dragDeg = 0) {
    const ev = currentEV();
    // Authentic Leica M6 TTL / M9 5-state inward-pointing LED meter: ▶ ● ◀
    dialog.querySelector('[data-m9-meter="under"]').classList.toggle('is-lit', ev <= -0.35);
    dialog.querySelector('[data-m9-meter="ok"]').classList.toggle('is-lit', ev >= -0.65 && ev <= 0.65);
    dialog.querySelector('[data-m9-meter="over"]').classList.toggle('is-lit', ev >= 0.35);
    if (shutterDisc) {
      const deg = dragKind === 'shutter' ? dragDeg : -shutterIndex * SHUTTER_STEP_DEG;
      shutterDisc.style.transform = `rotate(${deg}deg)`;
    }
    if (isoDisc) {
      const deg = dragKind === 'iso' ? dragDeg : -isoIndex * ISO_STEP_DEG;
      isoDisc.style.transform = `rotate(${deg}deg)`;
    }
    if (focusTrack && focusRing) {
      const locked = isInFocus();
      const offsetPx = (0.5 - focusValue) * FOCUS_TRACK_TRAVEL;
      focusTrack.style.transform = `translateX(${offsetPx.toFixed(1)}px)`;
      focusRing.classList.toggle('is-locked', locked);
      focusRing.setAttribute('aria-valuenow', focusValue.toFixed(3));
      focusRing.setAttribute('aria-valuetext', formatFocusDistance(focusValue));
    }
    dialog.querySelectorAll('[data-m9-shutter]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(Number(btn.dataset.m9Shutter) === shutterIndex));
    });
    dialog.querySelectorAll('[data-m9-iso]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(Number(btn.dataset.m9Iso) === isoIndex));
    });
  }

  function drawSourceToTarget(sourceCanvas, targetCtx, width, height, alpha = 1) {
    const sw = sourceCanvas.width;
    const sh = sourceCanvas.height;
    if (!sw || !sh) return;
    // Scale slightly to fit the full Earth-Moon system comfortably inside the 35mm framelines
    const scale = Math.min(width / sw, height / sh) * 0.82;
    const dw = sw * scale;
    const dh = sh * scale;
    const dx = (width - dw) / 2;
    const dy = (height - dh) / 2;
    targetCtx.save();
    targetCtx.globalAlpha = alpha;
    targetCtx.drawImage(sourceCanvas, 0, 0, sw, sh, dx, dy, dw, dh);
    targetCtx.restore();
  }

  function applyM9ToneAndExposure(ctx, width, height, ev, iso, isDarkTheme) {
    const image = ctx.getImageData(0, 0, width, height);
    const data = image.data;
    // Exposure gain in linear-ish tonal space
    const gain = Math.pow(2, ev * 0.72);
    // Lift black floor slightly when heavily overexposed, crush when underexposed
    const lift = ev > 0.8 ? Math.min(180, (ev - 0.8) * 34) : 0;
    const grainStrength = iso <= 160 ? 2 : iso <= 320 ? 5 : iso <= 640 ? 11 : iso <= 1250 ? 22 : 38;

    for (let i = 0; i < data.length; i += 4) {
      let lum = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
      // On light theme, the globe dots are dark on transparent; invert into monochrome space-sky view inside dark M9 viewfinder
      if (!isDarkTheme) {
        const alpha = data[i + 3] / 255;
        lum = (255 - lum) * alpha;
      } else {
        const alpha = data[i + 3] / 255;
        lum = lum * alpha;
      }
      // Subtle space background glow when overexposed
      lum = lum * gain + lift;
      // S-curve contrast for Leica M9 CCD feel
      let norm = Math.max(0, Math.min(1, lum / 255));
      norm = norm < 0.5 ? 2 * norm * norm : 1 - 2 * (1 - norm) * (1 - norm);
      let out = lum * 0.72 + norm * 255 * 0.28;
      if (grainStrength > 0) {
        out += (Math.random() - 0.5) * grainStrength * 2;
      }
      const clamped = Math.max(0, Math.min(255, Math.round(out)));
      data[i] = clamped;
      data[i + 1] = clamped;
      data[i + 2] = clamped;
      data[i + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);

    // Subtle rangefinder lens vignette
    const grad = ctx.createRadialGradient(width / 2, height / 2, width * 0.28, width / 2, height / 2, width * 0.68);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  function renderRangefinderPatch(ctx, width, height) {
    // Draw authentic Leica M9 yellow double-image coincidence patch in center
    const patchW = 148;
    const patchH = 104;
    const px = Math.round((width - patchW) / 2);
    const py = Math.round((height - patchH) / 2);
    const shiftX = Math.round((focusValue - targetFocus) * 115);

    const snapshot = ctx.getImageData(px, py, patchW, patchH);
    const shiftedX = Math.max(0, Math.min(width - patchW, px + shiftX));
    const ghost = ctx.getImageData(shiftedX, py, patchW, patchH);
    const dst = ctx.createImageData(patchW, patchH);
    const s = snapshot.data;
    const g = ghost.data;
    const d = dst.data;
    const locked = isInFocus();

    for (let i = 0; i < d.length; i += 4) {
      // Blend primary optical image + yellow-tinted secondary rangefinder ghost image
      const base = s[i];
      const sec = g[i];
      const r = Math.min(255, Math.round(base * 0.58 + sec * 0.52 + (locked ? 10 : 18)));
      const gr = Math.min(255, Math.round(base * 0.56 + sec * 0.48 + (locked ? 8 : 13)));
      const b = Math.min(255, Math.round(base * 0.52 + sec * 0.34));
      d[i] = r;
      d[i + 1] = gr;
      d[i + 2] = b;
      d[i + 3] = 255;
    }
    ctx.putImageData(dst, px, py);
    ctx.save();
    ctx.strokeStyle = locked ? 'rgba(255, 232, 160, 0.78)' : 'rgba(255, 224, 150, 0.42)';
    ctx.lineWidth = locked ? 1.5 : 1;
    ctx.strokeRect(px + 0.5, py + 0.5, patchW - 1, patchH - 1);
    ctx.restore();
  }

  function renderLive(now) {
    if (!dialog.open) return;
    if (!capturing && resultPane.hidden) {
      const dt = lastFrameTime ? Math.min(48, now - lastFrameTime) : 16;
      lastFrameTime = now;
      const source = controller.renderFrame(dt * 1.4);
      const isDark = document.documentElement.dataset.theme === 'dark';
      liveCtx.clearRect(0, 0, liveCanvas.width, liveCanvas.height);
      // In optical rangefinder live preview, show clear view with gentle hint of exposure
      drawSourceToTarget(source, liveCtx, liveCanvas.width, liveCanvas.height, 1);
      const previewEv = Math.max(-1.2, Math.min(1.2, currentEV() * 0.35));
      applyM9ToneAndExposure(liveCtx, liveCanvas.width, liveCanvas.height, previewEv, 160, isDark);
      renderRangefinderPatch(liveCtx, liveCanvas.width, liveCanvas.height);
    } else {
      lastFrameTime = now;
    }
    rafId = requestAnimationFrame(renderLive);
  }

  async function releaseShutter() {
    if (capturing) return;
    capturing = true;
    shootBtn.disabled = true;
    const shutter = SHUTTERS[shutterIndex];
    const iso = ISO_VALUES[isoIndex];
    const ev = currentEV();
    const isDark = document.documentElement.dataset.theme === 'dark';

    // Close shutter curtain briefly for tactile feedback
    curtain.classList.add('is-closed');
    await new Promise(resolve => setTimeout(resolve, 90));

    // Render 3x high-resolution output (2106x1404 image + 120px EXIF bar = 2106x1524)
    const OUTPUT_SCALE = 3;
    const fullW = 900 * OUTPUT_SCALE;
    const fullH = 600 * OUTPUT_SCALE;
    const cropX = Math.round(fullW * 0.11);
    const cropY = Math.round(fullH * 0.11);
    const cropW = fullW - cropX * 2;
    const cropH = fullH - cropY * 2;

    const sampleCanvas = document.createElement('canvas');
    sampleCanvas.width = cropW;
    sampleCanvas.height = cropH;
    const sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });
    const accum = new Float32Array(cropW * cropH);
    const frames = shutter.frames;
    const stepMs = frames > 1 ? shutter.simMs / (frames - 1) : 0;

    for (let f = 0; f < frames; f++) {
      const source = controller.renderFrame(f === 0 ? 0 : stepMs);
      sampleCtx.clearRect(0, 0, cropW, cropH);
      sampleCtx.save();
      sampleCtx.translate(-cropX, -cropY);
      drawSourceToTarget(source, sampleCtx, fullW, fullH, 1);
      sampleCtx.restore();
      const pixels = sampleCtx.getImageData(0, 0, cropW, cropH).data;
      // Weight slightly toward the end of exposure (second-curtain sync look)
      const weight = (0.75 + 0.5 * (f / Math.max(1, frames - 1))) / frames;
      for (let p = 0, idx = 0; p < pixels.length; p += 4, idx++) {
        const alpha = pixels[p + 3] / 255;
        if (alpha === 0) continue;
        const rawLum = pixels[p] * 0.299 + pixels[p + 1] * 0.587 + pixels[p + 2] * 0.114;
        const bright = isDark ? rawLum * alpha : (255 - rawLum) * alpha;
        // Blend peak retention + average so trails glow smoothly without vanishing
        accum[idx] = Math.max(accum[idx] * 0.92, accum[idx] + bright * weight * 1.45);
      }
    }

    const outCanvas = document.createElement('canvas');
    outCanvas.width = cropW;
    outCanvas.height = cropH;
    const outCtx = outCanvas.getContext('2d');
    const outImage = outCtx.createImageData(cropW, cropH);
    const outData = outImage.data;

    const gain = Math.pow(2, ev * 0.92);
    const lift = ev > 0.7 ? Math.min(210, (ev - 0.7) * 44) : 0;
    const grainStrength = iso <= 50 ? 1 : iso <= 100 ? 3 : iso <= 200 ? 5 : iso <= 400 ? 9 : iso <= 800 ? 15 : iso <= 1600 ? 24 : iso <= 3200 ? 36 : 52;

    for (let idx = 0, outOffset = 0; idx < accum.length; idx++, outOffset += 4) {
      let val = accum[idx] * gain + lift;
      if (ev < -0.6) {
        // Underexposed shadow crush
        val = Math.max(0, val - Math.abs(ev) * 14);
      }
      if (grainStrength > 0) {
        val += (Math.random() - 0.5) * grainStrength * 2;
      }
      const c = Math.max(0, Math.min(255, Math.round(val)));
      outData[outOffset] = c;
      outData[outOffset + 1] = c;
      outData[outOffset + 2] = c;
      outData[outOffset + 3] = 255;
    }
    outCtx.putImageData(outImage, 0, 0);

    // Subtle film/CCD vignette on final image
    const grad = outCtx.createRadialGradient(cropW / 2, cropH / 2, cropW * 0.3, cropW / 2, cropH / 2, cropW * 0.72);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.34)');
    outCtx.fillStyle = grad;
    outCtx.fillRect(0, 0, cropW, cropH);

    // Add minimalist bottom stamp bar scaled to match 3x output
    const stampH = 40 * OUTPUT_SCALE;
    const finalCanvas = document.createElement('canvas');
    finalCanvas.width = cropW;
    finalCanvas.height = cropH + stampH;
    const fCtx = finalCanvas.getContext('2d');
    fCtx.fillStyle = '#0e0e0e';
    fCtx.fillRect(0, 0, finalCanvas.width, finalCanvas.height);
    const defocus = defocusAmount();
    const blurPx = defocus <= 0.035 ? 0 : Math.min(14, (defocus - 0.035) * 26) * OUTPUT_SCALE;
    if (blurPx > 0) {
      fCtx.save();
      fCtx.beginPath();
      fCtx.rect(0, 0, cropW, cropH);
      fCtx.clip();
      fCtx.filter = `blur(${blurPx.toFixed(1)}px)`;
      fCtx.drawImage(outCanvas, 0, 0);
      fCtx.restore();
    } else {
      fCtx.drawImage(outCanvas, 0, 0);
    }
    fCtx.fillStyle = '#a8a8a8';
    fCtx.font = `500 ${12 * OUTPUT_SCALE}px ui-monospace, SFMono-Regular, Consolas, monospace`;
    const evStr = `${ev >= 0 ? '+' : ''}${ev.toFixed(1)} EV`;
    const exifLine = `35mm f/2 · ${formatShutterLed(shutter)} · ISO ${iso} · ${evStr}`;
    fCtx.fillText(exifLine, 16 * OUTPUT_SCALE, cropH + 25 * OUTPUT_SCALE);
    fCtx.textAlign = 'right';
    fCtx.fillStyle = '#6f6f6f';
    fCtx.fillText('lijiaqi.art', cropW - 16 * OUTPUT_SCALE, cropH + 25 * OUTPUT_SCALE);

    latestDataUrl = finalCanvas.toDataURL('image/png');
    latestBlob = await new Promise(resolve => finalCanvas.toBlob(resolve, 'image/png'));
    resultImg.src = latestDataUrl;
    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    latestFilename = `earth-moon-${stamp}.png`;
    resultExif.textContent = exifLine;

    curtain.classList.remove('is-closed');
    resultPane.hidden = false;
    capturing = false;
    shootBtn.disabled = false;
  }

  function cleanup() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    dialog.removeEventListener('click', onClick);
    dialog.removeEventListener('wheel', onWheel);
    dialog.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
    dialog.removeEventListener('keydown', onKeydown);
    dialog.removeEventListener('close', cleanup);
  }

  function onWheel(event) {
    if (!resultPane.hidden) return;
    const wheelSlot = event.target.closest('[data-m9-wheel]');
    if (wheelSlot) {
      event.preventDefault();
      const delta = event.deltaY > 0 ? 1 : -1;
      if (wheelSlot.dataset.m9Wheel === 'shutter') {
        shutterIndex = Math.max(0, Math.min(SHUTTERS.length - 1, shutterIndex + delta));
      } else {
        isoIndex = Math.max(0, Math.min(ISO_VALUES.length - 1, isoIndex + delta));
      }
      updateReadouts();
      return;
    }
    if (!event.target.closest('.m9-stage, [data-m9-focus-ring]')) return;
    event.preventDefault();
    const step = event.deltaY > 0 ? 0.022 : -0.022;
    focusValue = Math.max(0, Math.min(1, focusValue + step));
    updateReadouts();
  }

  function onPointerDown(event) {
    const ring = event.target.closest('[data-m9-focus-ring]');
    if (ring) {
      activeFocusDrag = { startX: event.clientX, startVal: focusValue };
      ring.classList.add('is-dragging');
      return;
    }
    const wheelSlot = event.target.closest('[data-m9-wheel]');
    if (!wheelSlot) return;
    const kind = wheelSlot.dataset.m9Wheel;
    const startIndex = kind === 'shutter' ? shutterIndex : isoIndex;
    const stepDeg = kind === 'shutter' ? SHUTTER_STEP_DEG : ISO_STEP_DEG;
    activeWheelDrag = {
      kind,
      slot: wheelSlot,
      startX: event.clientX,
      startDeg: -startIndex * stepDeg,
      stepDeg,
      maxIndex: (kind === 'shutter' ? SHUTTERS.length : ISO_VALUES.length) - 1,
      moved: false
    };
    wheelSlot.classList.add('is-dragging');
  }

  function onPointerMove(event) {
    if (activeFocusDrag) {
      const dx = event.clientX - activeFocusDrag.startX;
      focusValue = Math.max(0, Math.min(1, activeFocusDrag.startVal - dx / FOCUS_TRACK_TRAVEL));
      updateReadouts();
      return;
    }
    if (!activeWheelDrag) return;
    const dx = event.clientX - activeWheelDrag.startX;
    if (Math.abs(dx) > 4) activeWheelDrag.moved = true;
    if (!activeWheelDrag.moved) return;
    const rawDeg = activeWheelDrag.startDeg + dx * 0.45;
    const minDeg = -activeWheelDrag.maxIndex * activeWheelDrag.stepDeg;
    const clampedDeg = Math.max(minDeg - 8, Math.min(8, rawDeg));
    const snapped = Math.max(0, Math.min(activeWheelDrag.maxIndex, Math.round(-clampedDeg / activeWheelDrag.stepDeg)));
    if (activeWheelDrag.kind === 'shutter') shutterIndex = snapped;
    else isoIndex = snapped;
    updateReadouts(activeWheelDrag.kind, clampedDeg);
  }

  function onPointerUp() {
    if (activeFocusDrag) {
      focusRing?.classList.remove('is-dragging');
      activeFocusDrag = null;
      return;
    }
    if (!activeWheelDrag) return;
    const wasMoved = activeWheelDrag.moved;
    activeWheelDrag.slot.classList.remove('is-dragging');
    activeWheelDrag = null;
    updateReadouts();
    if (wasMoved) {
      const suppress = e => { e.preventDefault(); e.stopPropagation(); };
      dialog.addEventListener('click', suppress, { capture: true, once: true });
      setTimeout(() => dialog.removeEventListener('click', suppress, true), 0);
    }
  }

  async function saveCapturedPhoto() {
    if (!latestBlob && !latestDataUrl) return;
    const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches || navigator.standalone === true;
    if (isCoarsePointer && latestBlob && typeof File === 'function' && typeof navigator.share === 'function') {
      const file = new File([latestBlob], latestFilename, { type: 'image/png' });
      if (!navigator.canShare || navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: latestFilename });
          return;
        } catch (error) {
          if (error?.name === 'AbortError') return;
        }
      }
    }
    const url = latestBlob ? URL.createObjectURL(latestBlob) : latestDataUrl;
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = latestFilename;
    anchor.rel = 'noopener';
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    if (latestBlob) setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  function onClick(event) {
    if (event.target === dialog || event.target.closest('[data-m9-close]')) {
      dialog.close();
      return;
    }
    if (event.target.closest('[data-m9-download]')) {
      saveCapturedPhoto();
      return;
    }
    const shutterBtn = event.target.closest('[data-m9-shutter]');
    if (shutterBtn) {
      shutterIndex = Number(shutterBtn.dataset.m9Shutter);
      updateReadouts();
      return;
    }
    const isoBtn = event.target.closest('[data-m9-iso]');
    if (isoBtn) {
      isoIndex = Number(isoBtn.dataset.m9Iso);
      updateReadouts();
      return;
    }
    if (event.target.closest('[data-m9-shoot]')) {
      if (!resultPane.hidden) resultPane.hidden = true;
      releaseShutter();
      return;
    }
    if (event.target.closest('[data-m9-retake]')) {
      resultPane.hidden = true;
      // Slightly shift target focus on retake for a fresh rangefinder alignment
      targetFocus = 0.25 + Math.random() * 0.55;
      updateReadouts();
    }
  }

  function onKeydown(event) {
    if (event.target === focusRing && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      event.preventDefault();
      focusValue = Math.max(0, Math.min(1, focusValue + (event.key === 'ArrowRight' ? 0.02 : -0.02)));
      updateReadouts();
      return;
    }
    if (event.code === 'Space' && !capturing) {
      event.preventDefault();
      if (!resultPane.hidden) resultPane.hidden = true;
      else releaseShutter();
    }
  }

  dialog.addEventListener('click', onClick);
  dialog.addEventListener('wheel', onWheel, { passive: false });
  dialog.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  dialog.addEventListener('keydown', onKeydown);
  dialog.addEventListener('close', cleanup);

  updateReadouts();
  if (!dialog.open) dialog.showModal();
  lastFrameTime = 0;
  rafId = requestAnimationFrame(renderLive);
}
