// script.js — WebGL setup, UI controls, camera and benchmark loop
// Requires i18n.js (I18n) and shader.js (VERTEX_SRC, FRAGMENT_SRC) to be loaded first.

(function () {
  const canvas = document.getElementById('glCanvas');
  const gl = canvas.getContext('webgl', {
    antialias: false,
    alpha: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false
  }) || canvas.getContext('experimental-webgl');

  const errorBanner = document.getElementById('errorBanner');
  if (!gl) {
    errorBanner.classList.add('show');
    return;
  }

  // Detect GPU name if available
  const gpuValEl = document.getElementById('gpuVal');
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      let name = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || 'WebGL GPU';
      name = name.replace(/^ANGLE\s*\([^,]*,\s*/i, '').replace(/\s*Direct3D.*$/i, '').replace(/\)$/, '').trim();
      if (name.length > 26) name = name.slice(0, 25) + '…';
      gpuValEl.textContent = name;
      gpuValEl.title = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || name;
    } else {
      gpuValEl.textContent = gl.getParameter(gl.RENDERER) || 'WebGL GPU';
    }
  } catch (e) {
    gpuValEl.textContent = 'WebGL GPU';
  }
  // The detected GPU name is not translatable, so stop i18n from overwriting it
  gpuValEl.removeAttribute('data-i18n');

  function compileShader(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error('Shader compile error: ' + log);
    }
    return shader;
  }

  let program;
  try {
    const vs = compileShader(gl.VERTEX_SHADER, VERTEX_SRC);
    const fs = compileShader(gl.FRAGMENT_SHADER, FRAGMENT_SRC);
    program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error('Program link error: ' + gl.getProgramInfoLog(program));
    }
    gl.useProgram(program);
  } catch (err) {
    errorBanner.classList.add('show');
    const errorTextEl = document.getElementById('errorText');
    errorTextEl.removeAttribute('data-i18n');
    errorTextEl.textContent = err.message;
    return;
  }

  // Full-screen quad
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW
  );
  const aPos = gl.getAttribLocation(program, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  // Uniforms
  const uRes = gl.getUniformLocation(program, 'uRes');
  const uTime = gl.getUniformLocation(program, 'uTime');
  const uRot = gl.getUniformLocation(program, 'uRot');
  const uDist = gl.getUniformLocation(program, 'uDist');
  const uSteps = gl.getUniformLocation(program, 'uSteps');
  const uIter = gl.getUniformLocation(program, 'uIter');
  const uPower = gl.getUniformLocation(program, 'uPower');
  const uAO = gl.getUniformLocation(program, 'uAO');
  const uSSAA = gl.getUniformLocation(program, 'uSSAA');
  const uMorph = gl.getUniformLocation(program, 'uMorph');

  // Presets (badge/label text comes from languages.js: 'badge.<key>' and 'short.<key>')
  const PRESETS = {
    light: { scale: 0.75, steps: 96, iter: 8, ao: false, ssaa: false },
    high: { scale: 1.0, steps: 144, iter: 10, ao: true, ssaa: false },
    bm: { scale: 1.25, steps: 180, iter: 12, ao: true, ssaa: false },
    ultra: { scale: 1.75, steps: 280, iter: 18, ao: true, ssaa: true },
    // Absolute ceiling: every slider at its maximum (see index.html) + AO + 4× SSAA
    limit: { scale: 2.5, steps: 360, iter: 22, ao: true, ssaa: true }
  };

  // Heavier presets rank higher; those with a warning dialog must be confirmed first
  const LOAD_RANK = { light: 0, high: 1, bm: 2, ultra: 3, limit: 4 };

  // ── Benchmark scale (Tier) ──
  // Highest tier first. `min` is the lowest "Điểm số" (score) that reaches the tier.
  // The cut-offs are estimates: tune them here once real devices have been measured.
  // Tier names live in languages.js as 'tier.<key>'; `rgb` tints the badge in the HUD and the dialog.
  const TIERS = [
    { key: 'S', min: 12000, rgb: '192,132,252' },
    { key: 'A', min: 4000, rgb: '34,211,238' },
    { key: 'B', min: 1500, rgb: '52,211,153' },
    { key: 'C', min: 600, rgb: '251,191,36' },
    { key: 'D', min: 250, rgb: '251,146,60' },
    { key: 'E', min: 0, rgb: '251,113,133' }
  ];
  const TIER_WINDOW = 8;         // samples kept (one per ~350 ms, so ~3 s)
  const TIER_MIN_SAMPLES = 3;    // samples needed before a tier is shown
  const TIER_HYSTERESIS = 0.08;  // a border must be crossed by 8% before the tier changes
  const TIER_CAP_FPS = 57;       // at or above this FPS the score is probably capped by the display refresh rate

  const state = {
    preset: 'bm',
    scale: 1.25,
    steps: 180,
    iter: 12,
    power: 8.0,
    ao: true,
    ssaa: false,
    morph: false,
    autoRotate: true,
    rotateSpeed: 0.45,
    // 360° orbit camera state (radians)
    yaw: 0.85,
    pitch: 0.35,
    roll: 0.08,
    velYaw: 0,
    velPitch: 0,
    dist: 3.65,
    targetDist: 3.65,
    dragging: false,
    lastInteract: 0,
    hudVisible: true
  };

  // Build 3x3 rotation matrix from yaw, pitch, roll (column-major for WebGL)
  function getRotationMatrix(yaw, pitch, roll) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const cx = Math.cos(pitch), sx = Math.sin(pitch);
    const cz = Math.cos(roll), sz = Math.sin(roll);

    // R = Ry * Rx * Rz
    const m00 = cy * cz + sy * sx * sz;
    const m01 = -cy * sz + sy * sx * cz;
    const m02 = sy * cx;

    const m10 = cx * sz;
    const m11 = cx * cz;
    const m12 = -sx;

    const m20 = -sy * cz + cy * sx * sz;
    const m21 = sy * sz + cy * sx * cz;
    const m22 = cy * cx;

    return new Float32Array([
      m00, m10, m20,
      m01, m11, m21,
      m02, m12, m22
    ]);
  }

  // UI Elements
  const presetBadge = document.getElementById('presetBadge');
  const loadLabel = document.getElementById('loadLabel');
  const fpsVal = document.getElementById('fpsVal');
  const msVal = document.getElementById('msVal');
  const resVal = document.getElementById('resVal');
  const scoreVal = document.getElementById('scoreVal');
  const sparkCanvas = document.getElementById('sparkline');
  const sparkCtx = sparkCanvas.getContext('2d');
  const hudStats = document.getElementById('hudStats');
  const settingsPanel = document.getElementById('settingsPanel');
  const btnAutoRotate = document.getElementById('btnAutoRotate');
  const btnSettings = document.getElementById('btnSettings');
  const btnFullscreen = document.getElementById('btnFullscreen');
  const btnResetCam = document.getElementById('btnResetCam');
  const btnToggleHUD = document.getElementById('btnToggleHUD');
  const hintEl = document.getElementById('hint');
  const tierVal = document.getElementById('tierVal');
  const btnTierScale = document.getElementById('btnTierScale');

  const rngScale = document.getElementById('rngScale');
  const rngSteps = document.getElementById('rngSteps');
  const rngIter = document.getElementById('rngIter');
  const rngPower = document.getElementById('rngPower');
  const rngSpeed = document.getElementById('rngSpeed');
  const chkAO = document.getElementById('chkAO');
  const chkSSAA = document.getElementById('chkSSAA');
  const chkMorph = document.getElementById('chkMorph');

  const lblScale = document.getElementById('lblScale');
  const lblSteps = document.getElementById('lblSteps');
  const lblIter = document.getElementById('lblIter');
  const lblPower = document.getElementById('lblPower');
  const lblSpeed = document.getElementById('lblSpeed');
  const presetBtns = Array.from(document.querySelectorAll('.preset-btn'));

  function resize() {
    const w = Math.max(1, Math.floor(window.innerWidth * state.scale));
    const h = Math.max(1, Math.floor(window.innerHeight * state.scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    resVal.textContent = w + ' × ' + h;
  }

  function syncUI() {
    rngScale.value = state.scale;
    rngSteps.value = state.steps;
    rngIter.value = state.iter;
    rngPower.value = state.power;
    rngSpeed.value = state.rotateSpeed;
    chkAO.checked = state.ao;
    chkSSAA.checked = state.ssaa;
    chkMorph.checked = state.morph;

    lblScale.textContent = state.scale.toFixed(2) + '×';
    lblSteps.textContent = state.steps;
    lblIter.textContent = state.iter;
    lblPower.textContent = state.power.toFixed(1);
    lblSpeed.textContent = state.rotateSpeed.toFixed(2);

    btnAutoRotate.classList.toggle('active', state.autoRotate);

    presetBtns.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.preset === state.preset);
    });
    const presetKey = PRESETS[state.preset] ? state.preset : 'custom';
    presetBadge.textContent = I18n.t('badge.' + presetKey);
    loadLabel.textContent = I18n.t('short.' + presetKey);
  }

  function applyPreset(key) {
    const p = PRESETS[key];
    if (!p) return;
    state.preset = key;
    state.scale = p.scale;
    state.steps = p.steps;
    state.iter = p.iter;
    state.ao = p.ao;
    state.ssaa = p.ssaa;
    syncUI();
    resize();
  }

  // ── Dialogs: Confirm / Cancel warnings for the heavy presets (Destroyer, Limit) and the Tier scale ──
  // confirmBtn / onConfirm are optional: a dialog with a single Close button passes it as cancelBtn only.
  function createModal(modalEl, cancelBtn, confirmBtn, onConfirm, onOpen) {
    let returnFocus = null;

    function isOpen() {
      return modalEl.classList.contains('show');
    }

    function open(opener) {
      returnFocus = opener || null;
      if (onOpen) onOpen();
      modalEl.classList.add('show');
      // Cancel is the safe default, so a stray Enter/Space can never confirm
      cancelBtn.focus();
    }

    function close() {
      modalEl.classList.remove('show');
      if (returnFocus) returnFocus.focus();
      returnFocus = null;
    }

    cancelBtn.addEventListener('click', close);
    if (confirmBtn) {
      confirmBtn.addEventListener('click', () => {
        close();
        if (onConfirm) onConfirm();
      });
    }
    // Clicking the dimmed backdrop counts as Cancel
    modalEl.addEventListener('click', (e) => {
      if (e.target === modalEl) close();
    });
    // Keep Tab focus inside the dialog
    const lastBtn = confirmBtn || cancelBtn;
    modalEl.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      if (e.shiftKey && document.activeElement === cancelBtn) {
        e.preventDefault();
        lastBtn.focus();
      } else if (!e.shiftKey && document.activeElement === lastBtn) {
        e.preventDefault();
        cancelBtn.focus();
      }
    });

    return { open, close, isOpen };
  }

  const ultraModal = createModal(
    document.getElementById('ultraModal'),
    document.getElementById('btnUltraCancel'),
    document.getElementById('btnUltraConfirm'),
    () => applyPreset('ultra')
  );

  // "Reach the limit" shows the real numbers it will use on this screen
  const limitSpecsEl = document.getElementById('limitSpecs');
  const limitResEl = document.getElementById('limitRes');

  function fmt(key, vars) {
    return I18n.t(key).replace(/\{(\w+)\}/g, (m, name) => (name in vars ? vars[name] : m));
  }

  function renderLimitInfo() {
    const p = PRESETS.limit;
    const w = Math.max(1, Math.floor(window.innerWidth * p.scale));
    const h = Math.max(1, Math.floor(window.innerHeight * p.scale));
    limitSpecsEl.textContent = fmt('limitSpecs', { scale: p.scale.toFixed(2), steps: p.steps, iter: p.iter });
    limitResEl.textContent = fmt('limitRes', { w: w, h: h, mp: ((w * h) / 1e6).toFixed(1) });
  }

  const limitModal = createModal(
    document.getElementById('limitModal'),
    document.getElementById('btnLimitCancel'),
    document.getElementById('btnLimitConfirm'),
    () => applyPreset('limit'),
    renderLimitInfo
  );

  const CONFIRM_MODALS = { ultra: ultraModal, limit: limitModal };

  // ── Benchmark scale (Tier) ──
  // The score is sampled every ~350 ms. The tier comes from the median of the last few samples
  // (one hitch can't drag it down) and only changes once a border is clearly crossed.
  const tierWindow = [];      // { score, fps } samples for the current workload
  let tierSig = '';
  let tierIdx = -1;           // index into TIERS; -1 = not measured yet
  let tierScore = null;       // stable (median) score
  let tierFps = 0;            // stable (median) FPS

  function median(values) {
    const s = values.slice().sort((a, b) => a - b);
    const mid = s.length >> 1;
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  }

  function rawTierIndex(score) {
    for (let i = 0; i < TIERS.length; i++) {
      if (score >= TIERS[i].min) return i;
    }
    return TIERS.length - 1;
  }

  function updateTier(score, fps) {
    // A different workload makes the older samples meaningless, so start measuring again
    const sig = [canvas.width, canvas.height, state.steps, state.iter, state.ao, state.ssaa].join('|');
    if (sig !== tierSig) {
      tierSig = sig;
      tierWindow.length = 0;
    }
    tierWindow.push({ score: score, fps: fps });
    if (tierWindow.length > TIER_WINDOW) tierWindow.shift();

    if (tierWindow.length < TIER_MIN_SAMPLES) {
      tierIdx = -1;
      tierScore = null;
      tierFps = 0;
      return;
    }

    tierScore = median(tierWindow.map(s => s.score));
    tierFps = median(tierWindow.map(s => s.fps));

    let idx = rawTierIndex(tierScore);
    if (tierIdx >= 0 && idx !== tierIdx) {
      if (idx < tierIdx) {
        // Moving up: must clear the next tier's border by the margin
        if (tierScore < TIERS[tierIdx - 1].min * (1 + TIER_HYSTERESIS)) idx = tierIdx;
      } else if (tierScore >= TIERS[tierIdx].min * (1 - TIER_HYSTERESIS)) {
        // Moving down: must fall clearly below the current tier's border
        idx = tierIdx;
      }
    }
    tierIdx = idx;
  }

  function tierRangeText(i) {
    const loc = I18n.getLocale();
    if (i === 0) return '≥ ' + TIERS[0].min.toLocaleString(loc);
    return TIERS[i].min.toLocaleString(loc) + ' – ' + (TIERS[i - 1].min - 1).toLocaleString(loc);
  }

  function renderTierHud() {
    if (tierIdx < 0) {
      tierVal.textContent = '--';
      tierVal.style.removeProperty('--tier-rgb');
      return;
    }
    const tier = TIERS[tierIdx];
    tierVal.textContent = tier.key + ' · ' + I18n.t('tier.' + tier.key);
    tierVal.style.setProperty('--tier-rgb', tier.rgb);
  }

  // The dialog rows are built once from TIERS (highest tier on top); renderTierModal only updates them
  const tierSummaryEl = document.getElementById('tierSummary');
  const tierScoreEl = document.getElementById('tierScore');
  const tierSummaryNameEl = document.getElementById('tierSummaryName');
  const tierBigEl = document.getElementById('tierBig');
  const tierCapNoteEl = document.getElementById('tierCapNote');

  const tierRows = TIERS.map((tier) => {
    const li = document.createElement('li');
    li.className = 'tier-row';
    li.style.setProperty('--tier-rgb', tier.rgb);

    const letter = document.createElement('span');
    letter.className = 'tier-letter';
    letter.textContent = tier.key;

    const text = document.createElement('span');
    text.className = 'tier-text';
    const name = document.createElement('span');
    name.className = 'tier-name';
    const you = document.createElement('span');
    you.className = 'tier-you';
    text.append(name, you);

    const range = document.createElement('span');
    range.className = 'tier-range';

    li.append(letter, text, range);
    document.getElementById('tierList').appendChild(li);
    return { li: li, name: name, you: you, range: range };
  });

  function renderTierModal() {
    const measured = tierIdx >= 0;
    const tier = measured ? TIERS[tierIdx] : null;

    tierSummaryEl.style.setProperty('--tier-rgb', tier ? tier.rgb : '226,232,240');
    tierScoreEl.textContent = measured ? Math.round(tierScore).toLocaleString(I18n.getLocale()) : '--';
    tierSummaryNameEl.textContent = tier ? tier.key + ' · ' + I18n.t('tier.' + tier.key) : I18n.t('tierMeasuring');
    tierBigEl.textContent = tier ? tier.key : '?';

    tierRows.forEach((row, i) => {
      row.name.textContent = I18n.t('tier.' + TIERS[i].key);
      row.you.textContent = I18n.t('tierYou');
      row.range.textContent = tierRangeText(i);
      row.li.classList.toggle('current', i === tierIdx);
      if (i === tierIdx) row.li.setAttribute('aria-current', 'true');
      else row.li.removeAttribute('aria-current');
    });

    // At the refresh-rate cap the score stops growing, so the tier would read too low
    tierCapNoteEl.hidden = !(measured && tierFps >= TIER_CAP_FPS);
    tierCapNoteEl.textContent = fmt('tierCapNote', { fps: TIER_CAP_FPS });
  }

  const tierModal = createModal(
    document.getElementById('tierModal'),
    document.getElementById('btnTierClose'),
    null,
    null,
    renderTierModal
  );

  const ALL_MODALS = [ultraModal, limitModal, tierModal];

  tierVal.addEventListener('click', () => tierModal.open(tierVal));
  btnTierScale.addEventListener('click', () => tierModal.open(btnTierScale));

  function needsConfirm(target) {
    if (!CONFIRM_MODALS[target] || state.preset === target) return false;
    // Stepping down from a heavier preset is safe; from 'custom' we can't tell, so ask
    const from = LOAD_RANK[state.preset];
    return from === undefined || from < LOAD_RANK[target];
  }

  presetBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.preset;
      if (needsConfirm(target)) {
        CONFIRM_MODALS[target].open(btn);
        return;
      }
      applyPreset(target);
    });
  });

  rngScale.addEventListener('input', () => {
    state.preset = 'custom';
    state.scale = parseFloat(rngScale.value);
    syncUI();
    resize();
  });

  rngSteps.addEventListener('input', () => {
    state.preset = 'custom';
    state.steps = parseInt(rngSteps.value, 10);
    syncUI();
  });

  rngIter.addEventListener('input', () => {
    state.preset = 'custom';
    state.iter = parseInt(rngIter.value, 10);
    syncUI();
  });

  rngPower.addEventListener('input', () => {
    state.power = parseFloat(rngPower.value);
    syncUI();
  });

  rngSpeed.addEventListener('input', () => {
    state.rotateSpeed = parseFloat(rngSpeed.value);
    syncUI();
  });

  chkAO.addEventListener('change', () => {
    state.preset = 'custom';
    state.ao = chkAO.checked;
    syncUI();
  });

  chkSSAA.addEventListener('change', () => {
    state.preset = 'custom';
    state.ssaa = chkSSAA.checked;
    syncUI();
  });

  chkMorph.addEventListener('change', () => {
    state.morph = chkMorph.checked;
  });

  btnAutoRotate.addEventListener('click', () => {
    state.autoRotate = !state.autoRotate;
    syncUI();
  });

  btnSettings.addEventListener('click', () => {
    settingsPanel.classList.toggle('hidden');
    btnSettings.classList.toggle('active', !settingsPanel.classList.contains('hidden'));
  });

  btnFullscreen.addEventListener('click', () => {
    if (!document.fullscreenElement) {
      (document.documentElement.requestFullscreen && document.documentElement.requestFullscreen()).catch(() => {});
    } else {
      (document.exitFullscreen && document.exitFullscreen()).catch(() => {});
    }
  });

  function resetCamera() {
    state.yaw = 0.85;
    state.pitch = 0.35;
    state.roll = 0.08;
    state.velYaw = 0;
    state.velPitch = 0;
    state.targetDist = 3.65;
  }

  btnResetCam.addEventListener('click', resetCamera);

  function updateHudButton() {
    btnToggleHUD.textContent = I18n.t(state.hudVisible ? 'hideHud' : 'showHud');
  }

  function toggleHUD() {
    state.hudVisible = !state.hudVisible;
    hudStats.style.display = state.hudVisible ? 'flex' : 'none';
    updateHudButton();
  }

  btnToggleHUD.addEventListener('click', toggleHUD);

  window.addEventListener('keydown', (e) => {
    // While a warning is showing: Esc cancels, every other shortcut is ignored
    const openModal = ALL_MODALS.find(m => m.isOpen());
    if (openModal) {
      if (e.key === 'Escape') openModal.close();
      return;
    }
    if (e.key === 'h' || e.key === 'H') toggleHUD();
    if (e.key === 'r' || e.key === 'R') resetCamera();
    if (e.key === ' ') {
      state.autoRotate = !state.autoRotate;
      syncUI();
    }
  });

  // Fade hint after a few seconds
  setTimeout(() => hintEl.classList.add('fade'), 5500);

  // 360° Touch & Mouse Orbit Controls (with multi-touch pinch zoom)
  const pointers = new Map();
  let lastPinchDist = null;
  let lastTapTime = 0;

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    state.dragging = true;
    state.lastInteract = performance.now();
    hintEl.classList.add('fade');

    if (pointers.size === 2) {
      const pts = Array.from(pointers.values());
      lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    }

    // Double tap detection for touch reset
    const now = performance.now();
    if (pointers.size === 1 && now - lastTapTime < 280) {
      resetCamera();
    }
    lastTapTime = now;
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    const prev = pointers.get(e.pointerId);
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    state.lastInteract = performance.now();

    if (pointers.size === 1) {
      const sensitivity = 0.0075;
      state.yaw -= dx * sensitivity;
      state.pitch -= dy * sensitivity;
      state.velYaw = -dx * sensitivity * 0.65;
      state.velPitch = -dy * sensitivity * 0.65;
    } else if (pointers.size === 2) {
      const pts = Array.from(pointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      if (lastPinchDist !== null) {
        const delta = (lastPinchDist - dist) * 0.0055;
        state.targetDist = Math.max(1.48, Math.min(5.6, state.targetDist + delta));
      }
      lastPinchDist = dist;
    }
  });

  function endPointer(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) lastPinchDist = null;
    if (pointers.size === 0) state.dragging = false;
  }

  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    state.targetDist = Math.max(1.48, Math.min(5.6, state.targetDist + e.deltaY * 0.0014));
  }, { passive: false });

  window.addEventListener('resize', resize);

  // FPS / Frame Time Sparkline & Benchmark Score
  const fpsHistory = [];
  let frames = 0;
  let lastFpsTime = performance.now();
  let lastFrameTime = performance.now();

  function drawSparkline() {
    const w = sparkCanvas.width;
    const h = sparkCanvas.height;
    sparkCtx.clearRect(0, 0, w, h);
    if (fpsHistory.length < 2) return;

    const maxVal = Math.max(60, ...fpsHistory);
    sparkCtx.beginPath();
    for (let i = 0; i < fpsHistory.length; i++) {
      const x = (i / (Math.max(1, 59))) * w;
      const y = h - 3 - (Math.min(fpsHistory[i], maxVal) / maxVal) * (h - 6);
      if (i === 0) sparkCtx.moveTo(x, y);
      else sparkCtx.lineTo(x, y);
    }
    const latest = fpsHistory[fpsHistory.length - 1];
    sparkCtx.strokeStyle = latest >= 50 ? '#34d399' : latest >= 25 ? '#fbbf24' : '#fb7185';
    sparkCtx.lineWidth = 2;
    sparkCtx.lineJoin = 'round';
    sparkCtx.stroke();
  }

  function computeScore(fps) {
    const pixels = canvas.width * canvas.height;
    const workFactor = (state.steps / 100) * (state.iter / 10) * (state.ao ? 1.85 : 1.0) * (state.ssaa ? 4.0 : 1.0);
    return Math.round((pixels / 1e6) * workFactor * fps * 10);
  }

  // Initial setup
  syncUI();
  updateHudButton();
  resize();
  renderTierHud();
  renderTierModal();

  // Refresh text that is generated in JS whenever the language changes
  I18n.onChange(() => {
    syncUI();
    updateHudButton();
    if (limitModal.isOpen()) renderLimitInfo();
    renderTierHud();
    renderTierModal();
  });

  function render(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) * 0.001));
    lastFrameTime = now;

    // Smooth inertia when released
    if (!state.dragging) {
      state.yaw += state.velYaw;
      state.pitch += state.velPitch;
      state.velYaw *= 0.92;
      state.velPitch *= 0.92;

      // Auto-rotate resumes seamlessly after drag
      if (state.autoRotate && (now - state.lastInteract > 1200 || state.lastInteract === 0)) {
        state.yaw += state.rotateSpeed * dt;
        state.pitch += state.rotateSpeed * 0.22 * dt * Math.cos(now * 0.00035);
        state.roll += state.rotateSpeed * 0.14 * dt;
      }
    }

    // Smooth zoom
    state.dist += (state.targetDist - state.dist) * 0.14;

    const rotMat = getRotationMatrix(state.yaw, state.pitch, state.roll);
    const morphVal = state.morph ? Math.sin(now * 0.00085) * 0.65 : 0.0;

    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, now * 0.001);
    gl.uniformMatrix3fv(uRot, false, rotMat);
    gl.uniform1f(uDist, state.dist);
    gl.uniform1i(uSteps, state.steps);
    gl.uniform1i(uIter, state.iter);
    gl.uniform1f(uPower, state.power);
    gl.uniform1i(uAO, state.ao ? 1 : 0);
    gl.uniform1i(uSSAA, state.ssaa ? 1 : 0);
    gl.uniform1f(uMorph, morphVal);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Update metrics every 350ms
    frames++;
    const elapsed = now - lastFpsTime;
    if (elapsed >= 350) {
      const fps = (frames * 1000) / elapsed;
      const ms = elapsed / frames;
      frames = 0;
      lastFpsTime = now;

      fpsVal.textContent = fps >= 10 ? fps.toFixed(0) : fps.toFixed(1);
      fpsVal.style.color = fps >= 50 ? 'var(--ok)' : fps >= 25 ? 'var(--warn)' : 'var(--hot)';
      msVal.textContent = ms.toFixed(1) + ' ms';
      const score = computeScore(fps);
      scoreVal.textContent = score.toLocaleString(I18n.getLocale());
      updateTier(score, fps);
      renderTierHud();
      if (tierModal.isOpen()) renderTierModal();

      fpsHistory.push(fps);
      if (fpsHistory.length > 60) fpsHistory.shift();
      drawSparkline();
    }

    requestAnimationFrame(render);
  }

  requestAnimationFrame(render);
})();
