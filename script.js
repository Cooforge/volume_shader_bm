(function () {
  'use strict';

  const canvas = document.getElementById('gl-canvas');
  const graphCanvas = document.getElementById('fps-graph');
  const gCtx = graphCanvas.getContext('2d');

  const gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance' })
          || canvas.getContext('webgl', { antialias: false, powerPreference: 'high-performance' })
          || canvas.getContext('experimental-webgl');

  if (!gl) {
    document.getElementById('webgl-fallback').classList.add('show');
    return;
  }

  // Detect GPU name if allowed
  let gpuName = 'WebGL Hardware Renderer';
  try {
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      const r = gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL);
      if (r) gpuName = r.replace(/^ANGLE \((.*)\)$/, '$1').trim();
    }
  } catch (e) {}
  document.getElementById('gpu-info').textContent = 'GPU: ' + gpuName;
  document.getElementById('gpu-info').title = 'GPU: ' + gpuName;

  // Fullscreen quad vertex shader
  const VERT_SRC = `
    attribute vec2 a_pos;
    void main() {
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  // High-precision multi-scene raymarching fragment shader
  const FRAG_SRC = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
    #else
      precision mediump float;
    #endif

    uniform vec2 u_res;
    uniform float u_time;
    uniform float u_yaw;
    uniform float u_pitch;
    uniform float u_dist;
    uniform int u_scene;
    uniform int u_steps;
    uniform float u_shadow;
    uniform float u_glow;
    uniform int u_palette;

    #define PI 3.14159265359

    mat2 rot(float a) {
      float s = sin(a), c = cos(a);
      return mat2(c, -s, s, c);
    }

    float smin(float a, float b, float k) {
      float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
      return mix(b, a, h) - k * h * (1.0 - h);
    }

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash(i);
      float b = hash(i + vec2(1.0, 0.0));
      float c = hash(i + vec2(0.0, 1.0));
      float d = hash(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      mat2 m = mat2(0.8, -0.6, 0.6, 0.8);
      for (int i = 0; i < 4; i++) {
        v += a * noise(p);
        p = m * p * 2.03 + 17.1;
        a *= 0.5;
      }
      return v;
    }

    vec3 palette(float t, vec3 a, vec3 b, vec3 c, vec3 d) {
      return a + b * cos(6.28318 * (c * t + d));
    }

    vec3 getThemeColor(float t) {
      if (u_palette == 1) {
        // Solar Lava / Magma
        return palette(t, vec3(0.55, 0.22, 0.08), vec3(0.45, 0.35, 0.18), vec3(1.0, 0.85, 0.55), vec3(0.0, 0.12, 0.28));
      } else if (u_palette == 2) {
        // Aurora Ice
        return palette(t, vec3(0.18, 0.42, 0.58), vec3(0.28, 0.42, 0.40), vec3(1.0, 1.0, 0.9), vec3(0.45, 0.62, 0.78));
      } else if (u_palette == 3) {
        // Toxic Emerald / Bio
        return palette(t, vec3(0.12, 0.45, 0.26), vec3(0.28, 0.45, 0.24), vec3(1.0, 1.0, 0.8), vec3(0.28, 0.10, 0.52));
      } else if (u_palette == 4) {
        // Royal Gold / Obsidian
        return palette(t, vec3(0.50, 0.36, 0.14), vec3(0.42, 0.32, 0.18), vec3(1.0, 0.95, 0.8), vec3(0.0, 0.08, 0.22));
      }
      // Cyber Neon (Deep Electric Magenta / Cyan / Violet)
      return palette(t, vec3(0.32, 0.28, 0.55), vec3(0.52, 0.44, 0.45), vec3(1.0, 1.0, 1.0), vec3(0.05, 0.25, 0.58));
    }

    vec3 getGlowTint() {
      if (u_palette == 1) return vec3(1.0, 0.36, 0.06);
      if (u_palette == 2) return vec3(0.12, 0.82, 1.0);
      if (u_palette == 3) return vec3(0.12, 1.0, 0.45);
      if (u_palette == 4) return vec3(1.0, 0.74, 0.16);
      return u_scene == 2 ? vec3(0.85, 0.16, 1.0)
           : u_scene == 3 ? vec3(1.0, 0.32, 0.68)
           : vec3(0.12, 0.62, 1.0);
    }

    vec3 acesFilm(vec3 x) {
      float a = 2.51;
      float b = 0.03;
      float c = 2.43;
      float d = 0.59;
      float e = 0.14;
      return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
    }

    // Global orbit trap for coloring
    float g_trap = 0.0;
    float g_mat = 0.0;

    // Scene 0: Mandelbulb 3D Fractal
    float sdMandelbulb(vec3 p) {
      vec3 z = p;
      float dr = 1.0;
      float r = 0.0;
      float trap = 100.0;
      float power = 8.0 + sin(u_time * 0.25) * 0.8;
      for (int i = 0; i < 7; i++) {
        r = length(z);
        if (r > 2.0) break;
        float theta = acos(clamp(z.z / max(r, 0.0001), -1.0, 1.0));
        float phi = atan(z.y, z.x);
        dr = pow(max(r, 0.0001), power - 1.0) * power * dr + 1.0;
        float zr = pow(max(r, 0.0001), power);
        theta *= power;
        phi *= power;
        z = zr * vec3(sin(theta) * cos(phi), sin(phi) * sin(theta), cos(theta));
        z += p;
        trap = min(trap, length(z.xz));
      }
      g_trap = trap;
      return 0.5 * log(max(r, 0.0001)) * r / max(dr, 0.0001);
    }

    // Scene 1: Organic Chrome Metaballs
    float sdMetaballs(vec3 p) {
      float t = u_time * 0.85;
      float d = length(p - vec3(sin(t * 1.1) * 0.85, cos(t * 0.9) * 0.55, sin(t * 0.7) * 0.7)) - 0.58;
      float d2 = length(p - vec3(cos(t * 0.8) * 0.95, sin(t * 1.2) * 0.6, cos(t * 0.6) * 0.75)) - 0.50;
      float d3 = length(p - vec3(sin(t * 0.6 + 2.1) * 0.75, sin(t * 0.85 + 1.2) * 0.8, cos(t * 1.05) * 0.5)) - 0.46;
      float d4 = length(p - vec3(cos(t * 1.3 + 4.0) * 0.65, cos(t * 0.7 + 3.0) * 0.7, sin(t * 0.9 + 2.0) * 0.85)) - 0.44;
      float d5 = length(p - vec3(0.0, sin(t * 0.5) * 0.2, 0.0)) - 0.52;
      d = smin(d, d2, 0.55);
      d = smin(d, d3, 0.55);
      d = smin(d, d4, 0.55);
      d = smin(d, d5, 0.6);

      // Orbiting ring
      vec3 q = p;
      q.xz *= rot(t * 0.35);
      q.yz *= rot(t * 0.22);
      float ring = length(vec2(length(q.xz) - 1.55, q.y)) - 0.08;
      g_mat = ring < d ? 1.0 : 0.0;
      g_trap = length(p);
      return smin(d, ring, 0.12);
    }

    // Scene 2: Volumetric Neon Warp Lattice
    float sdTunnel(vec3 p) {
      vec3 q = p;
      q.z += u_time * 1.8;
      float twist = sin(q.z * 0.25) * 0.5;
      q.xy *= rot(q.z * 0.18 + twist);

      // Outer cylindrical lattice
      vec3 rep = mod(q + 1.5, 3.0) - 1.5;
      float box = length(max(abs(rep) - vec3(0.28, 0.28, 1.8), 0.0)) - 0.04;
      float cyl = 2.6 - length(q.xy);

      // Inner floating geometric core
      vec3 coreP = p;
      coreP.xy *= rot(u_time * 0.5);
      coreP.xz *= rot(u_time * 0.35);
      float core = length(max(abs(coreP) - vec3(0.42), 0.0)) - 0.12;
      float sphereCut = length(coreP) - 0.56;
      core = max(core, -sphereCut + 0.08);

      // Cross struts
      vec3 s = abs(rep);
      float beam = min(min(length(s.xy), length(s.yz)), length(s.xz)) - 0.08;
      float world = min(max(box, -cyl), beam);
      g_mat = core < world ? 1.0 : 0.0;
      g_trap = length(rep);
      return min(world, core);
    }

    // Scene 3: Cosmic Terrain Canyon
    float sdTerrain(vec3 p) {
      vec2 uv = p.xz * 0.42 + vec2(0.0, u_time * 0.35);
      float h = fbm(uv) * 1.65 - 0.95;
      float ridge = abs(sin(uv.x * 1.7 + fbm(uv * 0.8))) * 0.35;
      h += ridge * 0.5;

      // Center floating monolith
      vec3 m = p - vec3(0.0, 0.65 + sin(u_time * 0.9) * 0.15, 0.0);
      m.xz *= rot(u_time * 0.4);
      m.yz *= rot(0.35);
      float mono = length(max(abs(m) - vec3(0.32, 0.52, 0.32), 0.0)) - 0.04;
      float terr = p.y - h;
      g_mat = mono < terr ? 1.0 : 0.0;
      g_trap = h;
      return min(terr, mono);
    }

    // Scene 4: Twisted Crystal Torus Knot
    float sdCrystal(vec3 p) {
      vec3 q = p;
      q.xz *= rot(u_time * 0.28);
      q.yz *= rot(sin(u_time * 0.35) * 0.4);

      float a = atan(q.z, q.x);
      vec2 t = vec2(length(q.xz) - 1.15, q.y);
      t *= rot(a * 2.5 + u_time * 0.7);
      vec2 d2 = abs(t) - vec2(0.28, 0.14);
      float knot = length(max(d2, 0.0)) + min(max(d2.x, d2.y), 0.0) - 0.06;

      // Inner faceted prism
      vec3 ip = q;
      ip.xy *= rot(-u_time * 0.6);
      ip.xz *= rot(u_time * 0.45);
      float prism = (abs(ip.x) + abs(ip.y) + abs(ip.z) - 0.62) * 0.577;

      g_mat = prism < knot ? 1.0 : 0.0;
      g_trap = length(t);
      return min(knot, prism);
    }

    float map(vec3 p) {
      if (u_scene == 0) return sdMandelbulb(p);
      if (u_scene == 1) return sdMetaballs(p);
      if (u_scene == 2) return sdTunnel(p);
      if (u_scene == 3) return sdTerrain(p);
      return sdCrystal(p);
    }

    vec3 calcNormal(vec3 p) {
      vec2 e = vec2(0.0015, -0.0015);
      return normalize(
        e.xyy * map(p + e.xyy) +
        e.yyx * map(p + e.yyx) +
        e.yxy * map(p + e.yxy) +
        e.xxx * map(p + e.xxx)
      );
    }

    float calcSoftShadow(vec3 ro, vec3 rd) {
      float res = 1.0;
      float t = 0.04;
      for (int i = 0; i < 16; i++) {
        float h = map(ro + rd * t);
        if (h < 0.001) return 0.12;
        res = min(res, 10.0 * h / t);
        t += clamp(h, 0.03, 0.35);
        if (t > 6.0) break;
      }
      return clamp(res, 0.12, 1.0);
    }

    float calcAO(vec3 p, vec3 n) {
      float occ = 0.0;
      float sca = 1.0;
      for (int i = 0; i < 5; i++) {
        float h = 0.03 + 0.14 * float(i) / 4.0;
        float d = map(p + h * n);
        occ += (h - d) * sca;
        sca *= 0.78;
      }
      return clamp(1.0 - 2.2 * occ, 0.0, 1.0);
    }

    void main() {
      vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / min(u_res.x, u_res.y);

      // 360° spherical orbit camera
      float cp = cos(u_pitch);
      vec3 ro = vec3(
        sin(u_yaw) * cp,
        sin(u_pitch),
        cos(u_yaw) * cp
      ) * u_dist;

      vec3 ta = vec3(0.0, u_scene == 3 ? 0.15 : 0.0, 0.0);
      vec3 fw = normalize(ta - ro);
      vec3 upRef = abs(fw.y) > 0.98 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
      vec3 ri = normalize(cross(fw, upRef));
      vec3 up = cross(ri, fw);
      vec3 rd = normalize(uv.x * ri + uv.y * up + 1.45 * fw);

      // Sky / background gradient (true linear dark values so gamma stays deep OLED black)
      vec3 skyCol = vec3(0.002, 0.003, 0.007);
      float skyGrad = clamp(rd.y * 0.5 + 0.5, 0.0, 1.0);
      if (u_scene == 0) {
        skyCol = mix(vec3(0.001, 0.002, 0.006), vec3(0.009, 0.004, 0.022), skyGrad);
      } else if (u_scene == 1) {
        skyCol = mix(vec3(0.002, 0.004, 0.011), vec3(0.016, 0.030, 0.058), skyGrad);
      } else if (u_scene == 2) {
        skyCol = vec3(0.001, 0.001, 0.005);
      } else if (u_scene == 3) {
        skyCol = mix(vec3(0.032, 0.008, 0.045), vec3(0.002, 0.005, 0.016), clamp(rd.y * 1.4 + 0.1, 0.0, 1.0));
      } else {
        skyCol = mix(vec3(0.001, 0.004, 0.010), vec3(0.018, 0.005, 0.028), skyGrad);
      }

      vec3 col = skyCol;
      float t = 0.0;
      float d = 0.0;
      float glowAcc = 0.0;
      bool hit = false;
      int maxSteps = u_steps;

      for (int i = 0; i < 160; i++) {
        if (i >= maxSteps) break;
        vec3 p = ro + rd * t;
        d = map(p);
        if (u_glow > 0.01) {
          glowAcc += (0.018 / (0.08 + abs(d) * 2.5));
        }
        if (d < 0.0018 * (1.0 + t * 0.12)) {
          hit = true;
          break;
        }
        t += d * (u_scene == 0 ? 0.85 : 0.92);
        if (t > 24.0) break;
      }

      vec3 lightDir = normalize(vec3(0.65, 0.82, 0.45));
      vec3 lightDir2 = normalize(vec3(-0.7, 0.25, -0.6));

      if (hit) {
        vec3 p = ro + rd * t;
        vec3 n = calcNormal(p);
        vec3 v = -rd;
        vec3 h = normalize(lightDir + v);
        float diff = max(dot(n, lightDir), 0.0);
        float diff2 = max(dot(n, lightDir2), 0.0);
        float spec = pow(max(dot(n, h), 0.0), u_scene == 1 ? 64.0 : 32.0);
        float fres = pow(1.0 - max(dot(n, v), 0.0), 4.0);

        float sh = u_shadow > 0.5 ? calcSoftShadow(p + n * 0.008, lightDir) : 1.0;
        float ao = u_shadow > 0.5 ? calcAO(p, n) : 1.0;

        vec3 glowAccent = getGlowTint();
        vec3 albedo = vec3(0.5);
        if (u_scene == 0) {
          albedo = getThemeColor(g_trap * 1.15 + u_time * 0.07);
        } else if (u_scene == 1) {
          vec3 refl = reflect(rd, n);
          vec3 env = mix(vec3(0.02, 0.04, 0.10), glowAccent * 1.15, clamp(refl.y * 0.5 + 0.5, 0.0, 1.0));
          env += pow(max(dot(refl, lightDir), 0.0), 28.0) * vec3(1.0, 0.96, 0.90) * 2.2;
          albedo = g_mat > 0.5 ? glowAccent * 1.25 : env;
        } else if (u_scene == 2) {
          float grid = smoothstep(0.08, 0.015, abs(fract(p.z * 0.6 + u_time * 1.08) - 0.5));
          albedo = g_mat > 0.5
            ? glowAccent * 1.3
            : mix(vec3(0.025, 0.032, 0.065), getThemeColor(p.z * 0.18 + u_time * 0.2), grid * 0.95);
        } else if (u_scene == 3) {
          albedo = g_mat > 0.5
            ? glowAccent * 1.35
            : mix(vec3(0.04, 0.02, 0.07), getThemeColor(g_trap * 0.55 + 0.2), smoothstep(-0.65, 0.75, g_trap));
        } else {
          albedo = g_mat > 0.5
            ? glowAccent * 1.35
            : getThemeColor(g_trap * 1.65 + n.y * 0.4 + u_time * 0.09);
        }

        // Convert albedo from perceptual vibe to punchy linear response
        albedo = pow(max(albedo, vec3(0.0)), vec3(1.45));

        vec3 lin = albedo * (0.14 * ao + diff * sh * 1.85 * vec3(1.0, 0.97, 0.94));
        lin += albedo * diff2 * 0.45 * mix(vec3(0.25, 0.48, 1.0), glowAccent, 0.5);
        lin += spec * sh * vec3(1.0, 0.98, 0.95) * (u_scene == 1 ? 2.1 : 0.95);
        lin += fres * glowAccent * 1.25 * ao;

        float fog = exp(-0.012 * t * t);
        col = mix(skyCol, lin, fog);
      }

      // Tight vibrant volumetric glow without milky haze
      vec3 glowTint = getGlowTint();
      col += glowTint * pow(glowAcc * 0.018, 1.35) * 0.55 * u_glow;

      // Subtle directional glow in sky
      float sun = max(dot(rd, lightDir), 0.0);
      col += glowTint * pow(sun, 42.0) * 0.18;

      // True ACES Filmic tone mapping + subtle saturation lift + gamma
      col = acesFilm(col * 1.18);
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, 1.18);
      col = clamp(col, 0.0, 1.0);
      col = pow(col, vec3(0.4545));

      // Crisp cinematic vignette
      vec2 q = gl_FragCoord.xy / u_res;
      float vig = pow(16.0 * q.x * q.y * (1.0 - q.x) * (1.0 - q.y), 0.18);
      col *= mix(0.72, 1.0, vig);

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  function compileShader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error('Shader error:', gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  }

  const vs = compileShader(gl.VERTEX_SHADER, VERT_SRC);
  const fs = compileShader(gl.FRAGMENT_SHADER, FRAG_SRC);
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error('Link error:', gl.getProgramInfoLog(program));
    document.getElementById('webgl-fallback').classList.add('show');
    return;
  }

  gl.useProgram(program);

  const quadBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
    -1, -1, 1, -1, -1, 1,
    -1,  1, 1, -1,  1, 1
  ]), gl.STATIC_DRAW);

  const posLoc = gl.getAttribLocation(program, 'a_pos');
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

  const loc = {
    res: gl.getUniformLocation(program, 'u_res'),
    time: gl.getUniformLocation(program, 'u_time'),
    yaw: gl.getUniformLocation(program, 'u_yaw'),
    pitch: gl.getUniformLocation(program, 'u_pitch'),
    dist: gl.getUniformLocation(program, 'u_dist'),
    scene: gl.getUniformLocation(program, 'u_scene'),
    steps: gl.getUniformLocation(program, 'u_steps'),
    shadow: gl.getUniformLocation(program, 'u_shadow'),
    glow: gl.getUniformLocation(program, 'u_glow'),
    palette: gl.getUniformLocation(program, 'u_palette')
  };

  // App State
  const QUALITY_STEPS = [52, 88, 124, 156];
  const SCENE_NAMES = ['Mandelbulb 3D', 'Cầu Lỏng Chrome', 'Đường Hầm Neon', 'Hẻm Núi Vũ Trụ', 'Tinh Thể Torus'];
  const SCENE_WEIGHT = [1.35, 1.05, 1.15, 1.2, 1.1];

  const state = {
    scene: 0,
    quality: 1,
    steps: QUALITY_STEPS[1],
    scale: 1.0,
    glow: 1.0,
    palette: 0,
    speed: 1.0,
    shadow: true,
    autoRotate: true,
    invert: false,
    paused: false,
    hudVisible: true,
    // Camera orbit state
    yaw: 0.45,
    pitch: 0.28,
    dist: 3.2,
    targetYaw: 0.45,
    targetPitch: 0.28,
    targetDist: 3.2,
    velYaw: 0,
    velPitch: 0,
    simTime: 0,
    // Benchmark state
    benchActive: false,
    benchDuration: 10000,
    benchStart: 0,
    benchFrames: [],
    lastReport: ''
  };

  // Resize canvas with render scale
  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2.0);
    const w = Math.max(1, Math.round(window.innerWidth * dpr * state.scale));
    const h = Math.max(1, Math.round(window.innerHeight * dpr * state.scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);

    // Resize graph canvas
    const gw = graphCanvas.clientWidth || 240;
    const gh = graphCanvas.clientHeight || 52;
    const gdpr = Math.min(window.devicePixelRatio || 1, 2);
    graphCanvas.width = gw * gdpr;
    graphCanvas.height = gh * gdpr;
    gCtx.setTransform(gdpr, 0, 0, gdpr, 0, 0);

    document.getElementById('res-val').textContent = `${w}×${h}`;
  }

  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  // Pointer / Touch 360° Orbit Controls
  const pointers = new Map();
  let isDragging = false;
  let lastX = 0, lastY = 0;
  let pinchStartDist = 0;
  let pinchStartCamDist = state.dist;
  let hintHidden = false;

  function hideHint() {
    if (!hintHidden) {
      hintHidden = true;
      document.getElementById('gesture-hint').classList.add('fade');
    }
  }

  function getPinchDistance() {
    const pts = Array.from(pointers.values());
    if (pts.length < 2) return 0;
    const dx = pts[0].x - pts[1].x;
    const dy = pts[0].y - pts[1].y;
    return Math.hypot(dx, dy);
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (state.benchActive) return;
    hideHint();
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      isDragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      state.velYaw = 0;
      state.velPitch = 0;
    } else if (pointers.size === 2) {
      isDragging = false;
      pinchStartDist = getPinchDistance();
      pinchStartCamDist = state.targetDist;
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId) || state.benchActive) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size === 1 && isDragging) {
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;

      const dir = state.invert ? -1 : 1;
      const sens = 0.0068;
      const dYaw = -dx * sens * dir;
      const dPitch = dy * sens * dir;

      state.targetYaw += dYaw;
      state.targetPitch = Math.max(-1.48, Math.min(1.48, state.targetPitch + dPitch));
      state.velYaw = dYaw;
      state.velPitch = dPitch;
    } else if (pointers.size === 2 && pinchStartDist > 0) {
      const curDist = getPinchDistance();
      const ratio = pinchStartDist / Math.max(curDist, 10);
      state.targetDist = Math.max(1.6, Math.min(6.5, pinchStartCamDist * ratio));
      syncZoomUI();
    }
  });

  function endPointer(e) {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinchStartDist = 0;
    if (pointers.size === 0) isDragging = false;
  }

  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('pointerleave', endPointer);

  canvas.addEventListener('wheel', (e) => {
    if (state.benchActive) return;
    e.preventDefault();
    hideHint();
    state.targetDist = Math.max(1.6, Math.min(6.5, state.targetDist + e.deltaY * 0.0025));
    syncZoomUI();
  }, { passive: false });

  canvas.addEventListener('dblclick', () => {
    if (!state.benchActive) resetCamera();
  });

  function syncZoomUI() {
    document.getElementById('rng-zoom').value = state.targetDist.toFixed(2);
    document.getElementById('lbl-zoom').textContent = state.targetDist.toFixed(2);
  }

  function resetCamera() {
    state.targetYaw = 0.45;
    state.targetPitch = 0.28;
    state.targetDist = state.scene === 2 ? 3.8 : 3.2;
    state.velYaw = 0;
    state.velPitch = 0;
    syncZoomUI();
    showToast('Đã đặt lại góc nhìn 360°');
  }

  // Toast helper
  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  // Scene switcher
  function setScene(idx) {
    state.scene = idx;
    document.querySelectorAll('.scene-btn').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.scene) === idx);
    });
    if (idx === 2) {
      state.targetDist = 3.8;
    } else if (state.targetDist > 4.6) {
      state.targetDist = 3.2;
    }
    syncZoomUI();
  }

  document.querySelectorAll('.scene-btn').forEach((btn) => {
    btn.addEventListener('click', () => setScene(Number(btn.dataset.scene)));
  });

  // Quality presets
  document.querySelectorAll('#quality-presets .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const q = Number(btn.dataset.q);
      state.quality = q;
      state.steps = QUALITY_STEPS[q];
      document.getElementById('steps-val').textContent = String(state.steps);
      document.querySelectorAll('#quality-presets .seg-btn').forEach((b) => {
        b.classList.toggle('active', Number(b.dataset.q) === q);
      });
    });
  });

  // Palette presets
  document.querySelectorAll('#palette-presets .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.palette = Number(btn.dataset.p);
      document.querySelectorAll('#palette-presets .seg-btn').forEach((b) => {
        b.classList.toggle('active', Number(b.dataset.p) === state.palette);
      });
    });
  });

  // Sliders
  document.getElementById('rng-scale').addEventListener('input', (e) => {
    state.scale = parseFloat(e.target.value);
    document.getElementById('lbl-scale').textContent = state.scale.toFixed(2) + '×';
    resizeCanvas();
  });

  document.getElementById('rng-glow').addEventListener('input', (e) => {
    state.glow = parseFloat(e.target.value);
    document.getElementById('lbl-glow').textContent = state.glow.toFixed(2);
  });

  document.getElementById('rng-speed').addEventListener('input', (e) => {
    state.speed = parseFloat(e.target.value);
    document.getElementById('lbl-speed').textContent = state.speed.toFixed(2) + '×';
  });

  document.getElementById('rng-zoom').addEventListener('input', (e) => {
    state.targetDist = parseFloat(e.target.value);
    document.getElementById('lbl-zoom').textContent = state.targetDist.toFixed(2);
  });

  // Toggles
  document.getElementById('chk-shadow').addEventListener('change', (e) => {
    state.shadow = e.target.checked;
  });
  document.getElementById('chk-autorotate').addEventListener('change', (e) => {
    state.autoRotate = e.target.checked;
  });
  document.getElementById('chk-invert').addEventListener('change', (e) => {
    state.invert = e.target.checked;
  });
  document.getElementById('chk-pause').addEventListener('change', (e) => {
    state.paused = e.target.checked;
  });

  // Top Buttons
  const drawer = document.getElementById('controls-drawer');
  document.getElementById('btn-settings').addEventListener('click', (e) => {
    const collapsed = drawer.classList.toggle('collapsed');
    e.currentTarget.classList.toggle('active', !collapsed);
  });

  document.getElementById('btn-reset').addEventListener('click', resetCamera);

  function toggleHUD() {
    state.hudVisible = !state.hudVisible;
    document.getElementById('hud-layer').classList.toggle('hidden-hud', !state.hudVisible);
    document.getElementById('hud-eye').textContent = state.hudVisible ? '👁' : '🙈';
  }
  document.getElementById('btn-hud').addEventListener('click', toggleHUD);

  function toggleFullscreen() {
    const doc = document;
    const el = document.documentElement;
    if (!doc.fullscreenElement && !doc.webkitFullscreenElement) {
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (req) {
        Promise.resolve(req.call(el)).catch(() => {
          showToast('Chế độ xem toàn màn hình sẵn sàng');
        });
      } else {
        showToast('Trình duyệt không hỗ trợ Fullscreen API');
      }
    } else {
      const exit = doc.exitFullscreen || doc.webkitExitFullscreen;
      if (exit) Promise.resolve(exit.call(doc)).catch(() => {});
    }
  }
  document.getElementById('btn-fullscreen').addEventListener('click', toggleFullscreen);

  // Benchmark Logic
  function startBenchmark() {
    if (state.benchActive) return;
    document.getElementById('result-modal').classList.remove('open');
    state.benchActive = true;
    state.benchStart = performance.now();
    state.benchFrames = [];
    document.getElementById('bench-banner').classList.add('show');
    document.getElementById('btn-bench').classList.add('active');
    document.getElementById('bench-label').textContent = `Benchmark 360° • ${SCENE_NAMES[state.scene]}`;
    drawer.classList.add('collapsed');
  }

  function finishBenchmark() {
    state.benchActive = false;
    document.getElementById('bench-banner').classList.remove('show');
    document.getElementById('btn-bench').classList.remove('active');

    const frames = state.benchFrames.slice().sort((a, b) => a - b); // frame times ms
    if (frames.length < 5) {
      showToast('Chưa đủ dữ liệu khung hình để tính điểm.');
      return;
    }
    const sumFt = frames.reduce((s, v) => s + v, 0);
    const avgFt = sumFt / frames.length;
    const avgFps = 1000 / Math.max(avgFt, 0.001);
    const minFps = 1000 / Math.max(frames[frames.length - 1], 0.001);
    const maxFps = 1000 / Math.max(frames[0], 0.001);
    const p99Idx = Math.min(frames.length - 1, Math.floor(frames.length * 0.99));
    const lowFps = 1000 / Math.max(frames[p99Idx], 0.001);

    // Score scales with FPS, pixel count, raymarch steps, shadow & scene complexity
    const mpix = (canvas.width * canvas.height) / 1e6;
    const complexity = (state.steps / 88) * SCENE_WEIGHT[state.scene] * (state.shadow ? 1.25 : 1.0);
    const score = Math.round(avgFps * Math.max(0.5, mpix) * complexity * 18);

    let tier = 'Cơ bản';
    let tierColor = '#94a3b8';
    if (score >= 4500) { tier = 'Siêu cấp (Ultra GPU)'; tierColor = '#34d399'; }
    else if (score >= 2500) { tier = 'Cao cấp (Flagship)'; tierColor = '#38bdf8'; }
    else if (score >= 1200) { tier = 'Khá (Tốt)'; tierColor = '#fbbf24'; }
    else { tier = 'Phổ thông / Tích hợp'; tierColor = '#fb7185'; }

    document.getElementById('res-score').textContent = score.toLocaleString('vi-VN');
    const tierEl = document.getElementById('res-tier');
    tierEl.textContent = tier;
    tierEl.style.color = tierColor;
    tierEl.style.borderColor = tierColor + '55';
    tierEl.style.background = tierColor + '22';

    document.getElementById('res-avg-fps').textContent = `${avgFps.toFixed(1)} FPS`;
    document.getElementById('res-low-fps').textContent = `${lowFps.toFixed(1)} FPS`;
    document.getElementById('res-minmax').textContent = `${minFps.toFixed(0)} / ${maxFps.toFixed(0)}`;
    document.getElementById('res-ft').textContent = `${avgFt.toFixed(2)} ms`;
    document.getElementById('res-meta').textContent = `${SCENE_NAMES[state.scene]} • ${canvas.width}×${canvas.height} • ${state.steps} bước RM`;

    state.lastReport = [
      `GPU Shader Benchmark Report`,
      `Cảnh: ${SCENE_NAMES[state.scene]}`,
      `GPU: ${gpuName}`,
      `Độ phân giải render: ${canvas.width}×${canvas.height} (${state.scale.toFixed(2)}×)`,
      `Bước Raymarch: ${state.steps} | Bóng đổ & AO: ${state.shadow ? 'Bật' : 'Tắt'}`,
      `Điểm GPU: ${score} (${tier})`,
      `FPS TB: ${avgFps.toFixed(1)} | 1% Low: ${lowFps.toFixed(1)} | Min/Max: ${minFps.toFixed(0)}/${maxFps.toFixed(0)}`,
      `Frame Time TB: ${avgFt.toFixed(2)} ms`
    ].join('\n');

    document.getElementById('result-modal').classList.add('open');
  }

  document.getElementById('btn-bench').addEventListener('click', startBenchmark);
  document.getElementById('btn-rerun').addEventListener('click', startBenchmark);
  document.getElementById('btn-close-modal').addEventListener('click', () => {
    document.getElementById('result-modal').classList.remove('open');
  });

  document.getElementById('btn-copy-result').addEventListener('click', () => {
    const txt = state.lastReport || '';
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(() => showToast('Đã sao chép báo cáo')).catch(() => fallbackCopy(txt));
    } else {
      fallbackCopy(txt);
    }
  });

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast('Đã sao chép báo cáo');
    } catch (e) {
      showToast('Không thể sao chép tự động');
    }
    document.body.removeChild(ta);
  }

  // Keyboard Shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (k >= '1' && k <= '5') {
      setScene(Number(k) - 1);
    } else if (k === 'r') {
      resetCamera();
    } else if (k === 'h') {
      toggleHUD();
    } else if (k === 'f') {
      toggleFullscreen();
    } else if (k === ' ') {
      e.preventDefault();
      state.paused = !state.paused;
      document.getElementById('chk-pause').checked = state.paused;
      showToast(state.paused ? 'Đã tạm dừng Shader' : 'Đã tiếp tục Shader');
    }
  });

  // Telemetry tracking
  const ftHistory = [];
  const MAX_HISTORY = 90;
  let lastTime = performance.now();
  let uiTick = 0;

  function drawGraph() {
    const w = graphCanvas.clientWidth || 240;
    const h = graphCanvas.clientHeight || 52;
    gCtx.clearRect(0, 0, w, h);

    // Reference lines: 60fps (16.67ms) & 30fps (33.33ms), max scale 50ms
    const maxMs = 50;
    gCtx.strokeStyle = 'rgba(52, 211, 153, 0.25)';
    gCtx.lineWidth = 1;
    gCtx.setLineDash([3, 3]);
    const y60 = h - (16.67 / maxMs) * h;
    gCtx.beginPath(); gCtx.moveTo(0, y60); gCtx.lineTo(w, y60); gCtx.stroke();

    gCtx.strokeStyle = 'rgba(251, 191, 36, 0.22)';
    const y30 = h - (33.33 / maxMs) * h;
    gCtx.beginPath(); gCtx.moveTo(0, y30); gCtx.lineTo(w, y30); gCtx.stroke();
    gCtx.setLineDash([]);

    if (ftHistory.length < 2) return;

    gCtx.beginPath();
    const step = w / (MAX_HISTORY - 1);
    for (let i = 0; i < ftHistory.length; i++) {
      const x = w - (ftHistory.length - 1 - i) * step;
      const v = Math.min(ftHistory[i], maxMs);
      const y = h - (v / maxMs) * (h - 4) - 2;
      if (i === 0) gCtx.moveTo(x, y);
      else gCtx.lineTo(x, y);
    }
    gCtx.strokeStyle = '#38bdf8';
    gCtx.lineWidth = 1.6;
    gCtx.stroke();

    gCtx.lineTo(w, h);
    gCtx.lineTo(w - (ftHistory.length - 1) * step, h);
    gCtx.closePath();
    const grad = gCtx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0.0)');
    gCtx.fillStyle = grad;
    gCtx.fill();
  }

  // Main Render Loop
  function render(now) {
    const dtMs = Math.max(0.1, Math.min(now - lastTime, 250));
    const dt = dtMs * 0.001;
    lastTime = now;

    if (!state.paused) {
      state.simTime += dt * state.speed;
    }

    if (state.benchActive) {
      const elapsed = now - state.benchStart;
      const prog = Math.min(1, elapsed / state.benchDuration);
      state.targetYaw = 0.45 + prog * Math.PI * 2.0; // Full 360° sweep
      state.targetPitch = 0.22 + Math.sin(prog * Math.PI * 2.0) * 0.35;
      state.yaw = state.targetYaw;
      state.pitch = state.targetPitch;
      state.dist = state.targetDist;

      if (elapsed > 250) { // Skip first 250ms warm-up
        state.benchFrames.push(dtMs);
      }

      document.getElementById('bench-fill').style.width = (prog * 100).toFixed(1) + '%';
      document.getElementById('bench-time').textContent = Math.max(0, (state.benchDuration - elapsed) / 1000).toFixed(1) + 's';

      if (elapsed >= state.benchDuration) {
        finishBenchmark();
      }
    } else {
      // Smooth inertia & damping
      if (!isDragging) {
        if (state.autoRotate && pointers.size === 0) {
          state.targetYaw += dt * 0.22;
        }
        state.targetYaw += state.velYaw;
        state.targetPitch = Math.max(-1.48, Math.min(1.48, state.targetPitch + state.velPitch));
        state.velYaw *= 0.92;
        state.velPitch *= 0.92;
      }
      const smooth = 1 - Math.exp(-12 * dt);
      state.yaw += (state.targetYaw - state.yaw) * smooth;
      state.pitch += (state.targetPitch - state.pitch) * smooth;
      state.dist += (state.targetDist - state.dist) * smooth;
    }

    // Draw Shader
    gl.uniform2f(loc.res, canvas.width, canvas.height);
    gl.uniform1f(loc.time, state.simTime);
    gl.uniform1f(loc.yaw, state.yaw);
    gl.uniform1f(loc.pitch, state.pitch);
    gl.uniform1f(loc.dist, state.dist);
    gl.uniform1i(loc.scene, state.scene);
    gl.uniform1i(loc.steps, state.steps);
    gl.uniform1f(loc.shadow, state.shadow ? 1.0 : 0.0);
    gl.uniform1f(loc.glow, state.glow);
    gl.uniform1i(loc.palette, state.palette);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // Update frame history
    ftHistory.push(dtMs);
    if (ftHistory.length > MAX_HISTORY) ftHistory.shift();

    uiTick++;
    if (uiTick % 4 === 0 && ftHistory.length >= 2) {
      const avgFt = ftHistory.reduce((a, b) => a + b, 0) / ftHistory.length;
      const curFps = 1000 / Math.max(dtMs, 0.1);
      const avgFps = 1000 / Math.max(avgFt, 0.1);
      const sorted = ftHistory.slice().sort((a, b) => a - b);
      const p99 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.99))];
      const lowFps = 1000 / Math.max(p99, 0.1);
      const mpixPerSec = ((canvas.width * canvas.height) / 1e6) * avgFps;

      const fpsEl = document.getElementById('fps-val');
      const dotEl = document.getElementById('status-dot');
      fpsEl.textContent = Math.round(avgFps);

      let c = '#34d399';
      if (avgFps < 30) c = '#fb7185';
      else if (avgFps < 55) c = '#fbbf24';
      fpsEl.style.color = c;
      dotEl.style.background = c;
      dotEl.style.boxShadow = `0 0 10px ${c}`;

      document.getElementById('ft-val').textContent = dtMs.toFixed(1) + ' ms';
      document.getElementById('ft-avg').textContent = `TB: ${avgFt.toFixed(1)} ms`;
      document.getElementById('low-val').textContent = `${Math.round(lowFps)} FPS`;
      document.getElementById('mpix-val').textContent = `${mpixPerSec.toFixed(0)} MP/s`;

      const yawDeg = (((state.yaw * 180 / Math.PI) % 360) + 360) % 360;
      const pitchDeg = state.pitch * 180 / Math.PI;
      document.getElementById('angle-readout').textContent = `${yawDeg.toFixed(0)}° / ${pitchDeg.toFixed(0)}°`;

      drawGraph();
    }

    requestAnimationFrame(render);
  }

  requestAnimationFrame(render);
})();
