// shader.js — GLSL source for Volume Shader BM (3D Mandelbulb)
// Loaded before script.js; exposes VERTEX_SRC and FRAGMENT_SRC as globals.

const VERTEX_SRC = `
  attribute vec2 aPos;
  void main() {
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

// Authentic high-detail Mandelbulb Volume Shader BM
// Tuned to match the reference spectral color palette:
// outer emerald/teal tips -> royal blue -> violet/magenta -> orange/amber collars -> bright lime inner crevices
const FRAGMENT_SRC = `
  precision highp float;

  uniform vec2 uRes;
  uniform float uTime;
  uniform mat3 uRot;
  uniform float uDist;
  uniform int uSteps;
  uniform int uIter;
  uniform float uPower;
  uniform int uAO;
  uniform int uSSAA;
  uniform float uMorph;

  // Cosine spectral palette tuned to the reference Mandelbulb
  vec3 fractalPalette(float t, vec4 trap, float depth) {
    float p = fract(t);

    // Color stops carefully matched to reference image:
    // 0.00 - emerald green / seafoam tips
    // 0.18 - cyan / teal
    // 0.34 - deep royal blue / indigo
    // 0.50 - vibrant purple / magenta
    // 0.68 - fiery red-orange / amber
    // 0.85 - bright lime / chartreuse inner folds
    // 1.00 - wrap back to emerald green
    vec3 c0 = vec3(0.06, 0.72, 0.34);
    vec3 c1 = vec3(0.02, 0.56, 0.66);
    vec3 c2 = vec3(0.11, 0.16, 0.78);
    vec3 c3 = vec3(0.68, 0.06, 0.58);
    vec3 c4 = vec3(0.84, 0.28, 0.05);
    vec3 c5 = vec3(0.46, 0.82, 0.09);

    vec3 col;
    if (p < 0.18) {
      col = mix(c0, c1, smoothstep(0.0, 0.18, p));
    } else if (p < 0.34) {
      col = mix(c1, c2, smoothstep(0.18, 0.34, p));
    } else if (p < 0.50) {
      col = mix(c2, c3, smoothstep(0.34, 0.50, p));
    } else if (p < 0.68) {
      col = mix(c3, c4, smoothstep(0.50, 0.68, p));
    } else if (p < 0.85) {
      col = mix(c4, c5, smoothstep(0.68, 0.85, p));
    } else {
      col = mix(c5, c0, smoothstep(0.85, 1.0, p));
    }

    // Subtle spatial iridescence from orbit trap axes
    float trapMix = clamp(trap.y * 0.65, 0.0, 1.0);
    col = mix(col, col * vec3(1.12, 0.92, 1.08), trapMix * 0.35);

    // Brighter inner green/lime sheen in concave pockets
    float innerGlow = smoothstep(0.35, 0.0, trap.w);
    col = mix(col, vec3(0.28, 0.92, 0.30), innerGlow * 0.22);

    return col;
  }

  float mandelbulbDE(vec3 pos, out vec4 trap) {
    vec3 z = pos;
    float dr = 1.0;
    float r = 0.0;
    float power = uPower + uMorph;

    trap = vec4(1e10);
    float escapeIter = 0.0;

    for (int i = 0; i < 24; i++) {
      if (i >= uIter) break;
      r = length(z);
      if (r > 2.2) break;

      // Track orbit traps for rich layered coloring
      trap.x = min(trap.x, abs(z.x));
      trap.y = min(trap.y, abs(z.y));
      trap.z = min(trap.z, abs(z.z));
      trap.w = min(trap.w, dot(z, z));

      float invR = 1.0 / max(r, 1e-6);
      float theta = acos(clamp(z.z * invR, -1.0, 1.0));
      float phi = atan(z.y, z.x);

      dr = pow(max(r, 1e-6), power - 1.0) * power * dr + 1.0;

      float zr = pow(max(r, 1e-6), power);
      theta *= power;
      phi *= power;

      float sinT = sin(theta);
      z = zr * vec3(sinT * cos(phi), sinT * sin(phi), cos(theta)) + pos;
      escapeIter += 1.0;
    }

    // Encode subtle smooth iteration factor into trap.x
    trap.x = clamp(escapeIter / float(uIter), 0.0, 1.0);
    return 0.5 * log(max(r, 1e-6)) * r / max(dr, 1e-6);
  }

  float mandelbulbDEFast(vec3 pos) {
    vec3 z = pos;
    float dr = 1.0;
    float r = 0.0;
    float power = uPower + uMorph;

    for (int i = 0; i < 24; i++) {
      if (i >= uIter) break;
      r = length(z);
      if (r > 2.2) break;
      float invR = 1.0 / max(r, 1e-6);
      float theta = acos(clamp(z.z * invR, -1.0, 1.0));
      float phi = atan(z.y, z.x);
      dr = pow(max(r, 1e-6), power - 1.0) * power * dr + 1.0;
      float zr = pow(max(r, 1e-6), power);
      theta *= power;
      phi *= power;
      float sinT = sin(theta);
      z = zr * vec3(sinT * cos(phi), sinT * sin(phi), cos(theta)) + pos;
    }
    return 0.5 * log(max(r, 1e-6)) * r / max(dr, 1e-6);
  }

  vec3 calcNormal(vec3 p, float eps) {
    vec2 e = vec2(1.0, -1.0) * eps;
    return normalize(
      e.xyy * mandelbulbDEFast(p + e.xyy) +
      e.yyx * mandelbulbDEFast(p + e.yyx) +
      e.yxy * mandelbulbDEFast(p + e.yxy) +
      e.xxx * mandelbulbDEFast(p + e.xxx)
    );
  }

  float calcAO(vec3 pos, vec3 nor) {
    float occ = 0.0;
    float sca = 1.0;
    for (int i = 0; i < 5; i++) {
      float h = 0.012 + 0.055 * float(i) / 4.0;
      float d = mandelbulbDEFast(pos + h * nor);
      occ += (h - d) * sca;
      sca *= 0.78;
    }
    return clamp(1.0 - 2.6 * occ, 0.0, 1.0);
  }

  float calcSoftShadow(vec3 ro, vec3 rd, float mint, float maxt) {
    float res = 1.0;
    float t = mint;
    for (int i = 0; i < 16; i++) {
      float h = mandelbulbDEFast(ro + rd * t);
      res = min(res, 6.0 * h / max(t, 1e-4));
      t += clamp(h, 0.01, 0.12);
      if (res < 0.01 || t > maxt) break;
    }
    return clamp(res, 0.0, 1.0);
  }

  vec2 intersectSphere(vec3 ro, vec3 rd, float radius) {
    float b = dot(ro, rd);
    float c = dot(ro, ro) - radius * radius;
    float h = b * b - c;
    if (h < 0.0) return vec2(-1.0);
    h = sqrt(h);
    return vec2(-b - h, -b + h);
  }

  vec3 renderPixel(vec2 fragCoord) {
    vec2 uv = (fragCoord - 0.5 * uRes) / min(uRes.x, uRes.y);

    // Camera in world space rotated by user's 360° orientation matrix
    vec3 ro = uRot * vec3(0.0, 0.0, uDist);
    vec3 rd = normalize(uRot * vec3(uv, -1.55));

    // Bounding sphere culling so pure black pixels stay fast
    vec2 bounds = intersectSphere(ro, rd, 1.38);
    if (bounds.y < 0.0) {
      return vec3(0.0);
    }

    float t = max(0.0, bounds.x);
    float tmax = bounds.y;
    vec4 trap = vec4(0.0);
    float hit = 0.0;
    int stepsUsed = 0;
    float minEps = 0.00052 * (uDist / 3.4);

    for (int i = 0; i < 360; i++) {
      if (i >= uSteps) break;
      stepsUsed = i;
      vec3 p = ro + rd * t;
      float d = mandelbulbDE(p, trap);
      float eps = max(minEps, t * 0.00038);
      if (d < eps) {
        hit = 1.0;
        break;
      }
      t += d * 0.90;
      if (t > tmax) break;
    }

    if (hit < 0.5) {
      return vec3(0.0);
    }

    vec3 pos = ro + rd * t;
    float nEps = max(0.00035, t * 0.00032);
    vec3 nor = calcNormal(pos, nEps);
    vec3 viewDir = -rd;

    // Map radius + orbit trap to match the reference concentric spectral layers
    float rad = length(pos);
    float stepRatio = float(stepsUsed) / float(uSteps);

    // Outer tips (large rad ~1.12+) -> emerald/teal (0.0 - 0.16)
    // Mid buds (rad ~0.92) -> blue/violet/magenta (0.25 - 0.55)
    // Inner collar/folds (rad ~0.75) -> orange/amber (0.58 - 0.72)
    // Deepest crevices (rad ~0.60) -> bright lime/green (0.78 - 0.96)
    float palCoord = clamp((1.16 - rad) * 1.38 + (1.0 - trap.x) * 0.06, 0.0, 0.99);
    vec3 baseCol = fractalPalette(palCoord, trap, stepRatio);

    // Multi-light studio rig rotated with view so every angle pops
    vec3 keyLight = normalize(uRot * vec3(0.55, 0.75, 0.85));
    vec3 fillLight = normalize(uRot * vec3(-0.75, -0.35, 0.55));
    vec3 rimLight = normalize(uRot * vec3(0.0, 0.5, -1.0));

    float diff1 = max(dot(nor, keyLight), 0.0);
    float diff2 = max(dot(nor, fillLight), 0.0);
    float rim = pow(clamp(1.0 - max(dot(nor, viewDir), 0.0), 0.0, 1.0), 2.8);

    vec3 halfVec = normalize(keyLight + viewDir);
    float spec = pow(max(dot(nor, halfVec), 0.0), 28.0);

    float ao = 1.0;
    float sh = 1.0;
    if (uAO > 0) {
      ao = calcAO(pos, nor);
      sh = calcSoftShadow(pos + nor * 0.004, keyLight, 0.012, 0.65);
    } else {
      ao = clamp(1.0 - stepRatio * 1.35, 0.22, 1.0);
    }

    // Combine lighting with rich saturation & velvety dark crevices
    vec3 col = baseCol * (0.16 + 0.88 * diff1 * (0.35 + 0.65 * sh) + 0.22 * diff2);
    col += baseCol * rim * 0.42;
    col += vec3(0.95, 0.98, 1.0) * spec * 0.18 * (0.4 + 0.6 * sh);

    // Ambient occlusion carves deep sculpted contrast
    col *= mix(0.18, 1.0, ao);

    // Tiny subtle subsurface lift in outer emerald/teal coral tips
    float tipBoost = smoothstep(0.95, 1.24, rad);
    col += vec3(0.03, 0.16, 0.09) * tipBoost * ao;

    // Rich contrast & tone mapping
    col = col / (0.85 + col * 0.35);
    col = pow(clamp(col, 0.0, 1.0), vec3(0.86));

    // Slight saturation enhancement to match vivid reference
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    col = clamp(mix(vec3(lum), col, 1.22), 0.0, 1.0);

    return col;
  }

  void main() {
    vec3 color = vec3(0.0);
    if (uSSAA > 0) {
      // 4x Rotated-Grid Supersampling for extreme GPU stress test
      color += renderPixel(gl_FragCoord.xy + vec2(-0.375, -0.125));
      color += renderPixel(gl_FragCoord.xy + vec2( 0.125, -0.375));
      color += renderPixel(gl_FragCoord.xy + vec2( 0.375,  0.125));
      color += renderPixel(gl_FragCoord.xy + vec2(-0.125,  0.375));
      color *= 0.25;
    } else {
      color = renderPixel(gl_FragCoord.xy);
    }
    gl_FragColor = vec4(color, 1.0);
  }
`;
