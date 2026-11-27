// Author: Jiaqi LI
const siteWeather = (() => {
  const VALID_MODES = new Set(['rain', 'snow', 'thunder']);
  const CACHE_KEY = 'jiaqi-photo-weather-v1';
  const CACHE_TTL_MS = 30 * 60 * 1000;
  const FETCH_TIMEOUT_MS = 4500;
  const LIGHT_RGB = '92,94,90';
  const DARK_RGB = '184,186,182';

  let canvas = null;
  let ctx = null;
  let button = null;
  let mode = 'none';
  let enabled = false;
  let rafId = 0;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let lastFrame = 0;
  let particles = [];
  let ripples = [];
  let lightning = null;
  let nextFlashAt = 0;

  const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const isDarkTheme = () => document.documentElement.dataset.theme === 'dark';
  const rand = (min, max) => min + Math.random() * (max - min);
  const t = text => (window.siteI18n ? siteI18n.t(text) : text);

  function dotColor() {
    return isDarkTheme() ? DARK_RGB : LIGHT_RGB;
  }

  function updateButton() {
    if (!button) return;
    const active = VALID_MODES.has(mode);
    button.hidden = !active;
    if (!active) return;
    const titleKey = enabled ? 'Hide weather effect' : 'Show weather effect';
    button.dataset.i18nAriaLabel = 'Weather effect';
    button.dataset.i18nTitle = titleKey;
    button.setAttribute('aria-label', t('Weather effect'));
    button.setAttribute('title', t(titleKey));
    button.setAttribute('aria-pressed', String(enabled));
    button.dataset.weatherMode = mode;
  }

  function initParticles() {
    particles = [];
    ripples = [];
    lightning = null;
    if (!width || !height || !VALID_MODES.has(mode)) return;
    const areaFactor = Math.min(1.4, Math.max(0.6, (width * height) / (1440 * 900)));

    if (mode === 'rain' || mode === 'thunder') {
      const isThunder = mode === 'thunder';
      const count = Math.round((isThunder ? 115 : 80) * areaFactor);
      for (let i = 0; i < count; i++) {
        particles.push({
          x: rand(-80, width + 80),
          y: rand(-height, height),
          speed: isThunder ? rand(720, 1020) : rand(450, 700),
          vx: isThunder ? -175 : -78,
          dots: isThunder ? 5 : 4,
          spacing: isThunder ? 8 : 6.6,
          r: rand(1.0, 1.5),
          alpha: isThunder ? rand(0.28, 0.52) : rand(0.22, 0.44)
        });
      }
      nextFlashAt = performance.now() + rand(1800, 4200);
    } else if (mode === 'snow') {
      const count = Math.round(42 * areaFactor);
      for (let i = 0; i < count; i++) {
        const tier = Math.random() < 0.45 ? 1 : Math.random() < 0.8 ? 2 : 3;
        particles.push({
          x: rand(0, width),
          y: rand(-40, height),
          vy: tier === 1 ? rand(22, 38) : tier === 2 ? rand(30, 48) : rand(36, 56),
          phase: rand(0, Math.PI * 2),
          sway: rand(14, 34),
          freq: rand(0.45, 1.0),
          angle: rand(0, Math.PI * 2),
          spin: rand(-0.6, 0.6),
          tier,
          step: tier === 1 ? rand(3.2, 4.2) : tier === 2 ? rand(4.0, 5.2) : rand(4.8, 6.2),
          dotR: tier === 1 ? rand(0.95, 1.25) : tier === 2 ? rand(1.1, 1.45) : rand(1.2, 1.55),
          alpha: tier === 1 ? rand(0.24, 0.40) : rand(0.30, 0.52)
        });
      }
    }
  }

  function resize() {
    if (!canvas || !ctx) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (enabled && VALID_MODES.has(mode)) initParticles();
  }

  function spawnRipple(x, y) {
    if (ripples.length > 24) return;
    ripples.push({ x, y, r: 2, maxR: rand(16, 28), alpha: rand(0.26, 0.42) });
  }

  function spawnLightning() {
    const startX = rand(width * 0.16, width * 0.84);
    const pts = [{ x: startX, y: 0 }];
    let x = startX;
    let y = 0;
    for (let i = 1; i <= 10; i++) {
      x += rand(-34, 34);
      y += (height * 0.46) / 10;
      pts.push({ x, y });
    }
    lightning = { pts, alpha: 0.68, flash: 0.085 };
  }

  function drawDottedSnowflake(cx, cy, p) {
    ctx.globalAlpha = p.alpha;
    ctx.beginPath();
    const centerR = p.dotR * 1.15;
    ctx.moveTo(cx + centerR, cy);
    ctx.arc(cx, cy, centerR, 0, Math.PI * 2);
    const rings = p.tier === 1 ? 1 : p.tier === 2 ? 2 : 3;
    const branchR = p.dotR * 0.72;
    const branchLen = p.step * 0.85;
    for (let arm = 0; arm < 6; arm++) {
      const ang = p.angle + (arm * Math.PI) / 3;
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      for (let k = 1; k <= rings; k++) {
        const dist = k * p.step;
        const r = Math.max(0.65, p.dotR * (1 - k * 0.14));
        const dx = cx + cos * dist;
        const dy = cy + sin * dist;
        ctx.moveTo(dx + r, dy);
        ctx.arc(dx, dy, r, 0, Math.PI * 2);
      }
      if (p.tier === 3) {
        const bx = cx + cos * (2 * p.step);
        const by = cy + sin * (2 * p.step);
        for (const side of [-1, 1]) {
          const bang = ang + side * (Math.PI / 3);
          const dx = bx + Math.cos(bang) * branchLen;
          const dy = by + Math.sin(bang) * branchLen;
          ctx.moveTo(dx + branchR, dy);
          ctx.arc(dx, dy, branchR, 0, Math.PI * 2);
        }
      }
    }
    ctx.fill();
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (ctx) ctx.clearRect(0, 0, width, height);
    if (canvas) canvas.hidden = true;
  }

  function frame(now) {
    if (!enabled || !VALID_MODES.has(mode) || document.hidden) {
      rafId = 0;
      return;
    }
    const dt = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
    lastFrame = now;
    ctx.clearRect(0, 0, width, height);

    ctx.fillStyle = `rgb(${dotColor()})`;

    if (mode === 'rain' || mode === 'thunder') {
      for (const p of particles) {
        p.x += p.vx * dt;
        p.y += p.speed * dt;
        const len = Math.hypot(p.vx, p.speed);
        const ux = p.vx / len;
        const uy = p.speed / len;
        for (let k = 0; k < p.dots; k++) {
          const fade = 1 - k / p.dots;
          ctx.globalAlpha = p.alpha * fade;
          ctx.beginPath();
          ctx.arc(p.x - ux * k * p.spacing, p.y - uy * k * p.spacing, p.r * (0.65 + 0.35 * fade), 0, Math.PI * 2);
          ctx.fill();
        }
        if (p.y > height + 30) {
          if (Math.random() < 0.25) spawnRipple(p.x, height - rand(6, 44));
          p.y = rand(-120, -10);
          p.x = rand(-80, width + 120);
        }
      }
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += 42 * dt;
        const progress = rp.r / rp.maxR;
        if (progress >= 1) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = rp.alpha * (1 - progress);
        ctx.beginPath();
        for (let d = 0; d < 12; d++) {
          const ang = (d / 12) * Math.PI * 2;
          const dx = rp.x + Math.cos(ang) * rp.r;
          const dy = rp.y + Math.sin(ang) * rp.r * 0.34;
          ctx.moveTo(dx + 1.05, dy);
          ctx.arc(dx, dy, 1.05, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      if (mode === 'thunder') {
        if (now >= nextFlashAt) {
          spawnLightning();
          nextFlashAt = now + rand(2800, 6000);
        }
        if (lightning) {
          if (lightning.flash > 0.005) {
            ctx.globalAlpha = lightning.flash;
            ctx.fillRect(0, 0, width, height);
            lightning.flash *= 0.84;
          }
          ctx.globalAlpha = lightning.alpha;
          ctx.beginPath();
          for (let i = 0; i < lightning.pts.length - 1; i++) {
            const a = lightning.pts[i];
            const b = lightning.pts[i + 1];
            for (let j = 0; j < 8; j++) {
              const stepT = j / 8;
              const dx = a.x + (b.x - a.x) * stepT;
              const dy = a.y + (b.y - a.y) * stepT;
              ctx.moveTo(dx + 1.45, dy);
              ctx.arc(dx, dy, 1.45, 0, Math.PI * 2);
            }
          }
          ctx.fill();
          lightning.alpha -= 2.4 * dt;
          if (lightning.alpha <= 0) lightning = null;
        }
      }
    } else if (mode === 'snow') {
      for (const p of particles) {
        p.phase += p.freq * dt;
        p.angle += p.spin * dt;
        p.y += p.vy * dt;
        drawDottedSnowflake(p.x + Math.sin(p.phase) * p.sway, p.y, p);
        if (p.y > height + 30) {
          p.y = -30;
          p.x = rand(0, width);
        }
      }
    }

    ctx.globalAlpha = 1;
    rafId = requestAnimationFrame(frame);
  }

  function startLoop() {
    if (!canvas || !ctx || !enabled || !VALID_MODES.has(mode)) return;
    canvas.hidden = false;
    canvas.dataset.weatherMode = mode;
    canvas.dataset.dotColor = dotColor();
    if (!particles.length) initParticles();
    if (!document.hidden && !rafId) {
      lastFrame = performance.now();
      rafId = requestAnimationFrame(frame);
    }
  }

  function applyMode(nextMode) {
    mode = VALID_MODES.has(nextMode) ? nextMode : 'none';
    if (mode === 'none') {
      enabled = false;
      stopLoop();
      updateButton();
      return;
    }
    enabled = !reducedMotion();
    updateButton();
    if (enabled) {
      resize();
      initParticles();
      startLoop();
    } else {
      stopLoop();
    }
  }

  function readCachedMode() {
    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || Date.now() - Number(parsed.at) > CACHE_TTL_MS) return null;
      return typeof parsed.mode === 'string' ? parsed.mode : null;
    } catch {
      return null;
    }
  }

  function writeCachedMode(nextMode) {
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({ mode: nextMode, at: Date.now() }));
    } catch {}
  }

  function previewQueryMode() {
    const query = new URLSearchParams(window.location.search).get('weather');
    if (query && VALID_MODES.has(query)) return query;
    const hashQuery = window.location.hash.includes('?')
      ? new URLSearchParams(window.location.hash.split('?')[1]).get('weather')
      : null;
    return hashQuery && VALID_MODES.has(hashQuery) ? hashQuery : null;
  }

  async function detectWeather() {
    const forced = previewQueryMode();
    if (forced) {
      applyMode(forced);
      return;
    }
    const cached = readCachedMode();
    if (cached !== null) {
      applyMode(cached);
      return;
    }
    if (window.location.protocol === 'file:') return;
    try {
      const response = await fetch(new URL('api/weather', document.baseURI), {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
      });
      if (!response.ok) return;
      const data = await response.json();
      const detected = VALID_MODES.has(data?.mode) ? data.mode : 'none';
      writeCachedMode(detected);
      applyMode(detected);
    } catch {
      // Fail silently so weather lookup never affects core site functionality.
    }
  }

  function toggle() {
    if (!VALID_MODES.has(mode)) return;
    enabled = !enabled;
    updateButton();
    if (enabled) {
      resize();
      initParticles();
      startLoop();
    } else {
      stopLoop();
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    canvas = document.getElementById('weather-layer');
    button = document.getElementById('weather-toggle');
    if (!canvas || !button) return;
    ctx = canvas.getContext('2d');
    if (!ctx) return;

    button.addEventListener('click', toggle);
    window.addEventListener('resize', resize);
    window.addEventListener('themechange', () => {
      if (canvas) canvas.dataset.dotColor = dotColor();
    });
    window.addEventListener('languagechange', updateButton);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      } else if (enabled && VALID_MODES.has(mode)) {
        startLoop();
      }
    });

    // Defer weather fetch slightly so primary gallery content loads first.
    if (previewQueryMode()) {
      detectWeather();
    } else {
      setTimeout(detectWeather, 350);
    }
  });

  return {
    get state() {
      return { mode, enabled, dotColor: dotColor() };
    }
  };
})();
