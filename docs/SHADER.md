# Shader hero: deliverables

Live URL (production): https://my-capstone-project-alpha-jet.vercel.app/

## 1. Shader source with brief comments

The fragment shader runs once per pixel. `uv` says where the pixel is (0..1), and everything is a function of `uv`, `u_time` and `u_mouse` that returns one colour. Uniforms used: `u_time`, `u_resolution`, `u_mouse`.

Source of truth: [src/lib/shader/hero-shader.ts](../src/lib/shader/hero-shader.ts). Plain copies: [hero.frag.glsl](shader/hero.frag.glsl), [hero.vert.glsl](shader/hero.vert.glsl).

### Vertex shader

```glsl
attribute vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0); // one oversized triangle covers the screen
}
```

### Fragment shader

```glsl
precision highp float;

uniform vec2  u_resolution;
uniform float u_time;
uniform vec2  u_mouse;

// ---- 1. Noise toolbox ------------------------------------------------------
// hash: turns a 2D point into a repeatable pseudo-random number in 0..1.
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

// noise: random values at the integer grid corners, smoothly blended between.
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f); // smoothstep curve so the grid does not show
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

// fbm: four layers of noise, each twice as detailed and half as strong.
// This is what makes the flow look organic instead of blobby.
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.0 + 17.0;
    a *= 0.5;
  }
  return v;
}

// fbm3: the same idea with three layers; the warp passes do not need the fine detail.
float fbm3(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p = p * 2.0 + 17.0;
    a *= 0.5;
  }
  return v;
}

void main() {
  // ---- 2. Coordinates ------------------------------------------------------
  vec2 uv = gl_FragCoord.xy / u_resolution;
  float aspect = u_resolution.x / u_resolution.y;
  vec2 p = vec2(uv.x * aspect, uv.y);      // square-ish space: circles stay round
  vec2 m = vec2(u_mouse.x * aspect, u_mouse.y);
  float t = u_time * 0.05;                  // slow on purpose: calm, not busy

  // ---- 3. Mouse lean -------------------------------------------------------
  // Pull the point we sample toward the cursor. The pull is strongest near it
  // and fades with distance (exp of -distance squared), so the flow field
  // gently bends toward the pointer instead of the whole picture sliding.
  vec2 d = m - p;
  p += d * 0.2 * exp(-dot(d, d) * 3.0);

  // ---- 4. Flow field (domain warping) --------------------------------------
  // Noise of noise: q bends the coordinates, r bends them again, f reads the
  // final value. Each layer drifts in a different direction over time.
  vec2 q = vec2(fbm3(p * 1.5 + vec2(0.0, t)),
                fbm3(p * 1.5 + vec2(5.2, 1.3) - t));
  vec2 r = vec2(fbm3(p * 2.0 + 3.0 * q + vec2(1.7, 9.2) + t * 1.5),
                fbm3(p * 2.0 + 3.0 * q + vec2(8.3, 2.8) - t * 1.2));
  float f = fbm(p * 1.3 + 2.5 * r);

  // ---- 5. Aurora ribbon ----------------------------------------------------
  // A soft horizontal band whose centre line wobbles with the flow field.
  float centre = 0.58 + 0.16 * sin(p.x * 1.7 + t * 6.0 + f * 2.5);
  float band = exp(-pow((uv.y - centre) * 3.4, 2.0));

  // ---- 6. Palette (reed green into straw gold) -----------------------------
  vec3 deep  = vec3(0.015, 0.055, 0.040);   // river-bank shadow
  vec3 green = vec3(0.110, 0.560, 0.360);   // reed leaf
  vec3 straw = vec3(0.780, 0.690, 0.380);   // dry reed head
  vec3 col = deep;
  col = mix(col, green, smoothstep(0.20, 0.70, f) * min(1.0, 0.45 + 1.1 * band));
  col += straw * pow(band * f * 1.6, 3.0) * 0.9; // gold only where band and flow agree

  // Warm glow around the cursor.
  col += straw * 0.16 * exp(-dot(m - p, m - p) * 9.0);

  // ---- 7. Reeds ------------------------------------------------------------
  // Vertical stalks along the bottom. Each column gets its own random height
  // and sway phase from hash(); they are drawn as dark silhouettes.
  float cx = p.x * 26.0;
  float id = floor(cx);
  float height = 0.14 + 0.34 * hash(vec2(id, 3.0));
  float sway = sin(u_time * 0.5 + id * 1.7) * 0.18 * uv.y;
  float dx = abs(fract(cx + sway) - 0.5);
  float width = mix(0.07, 0.015, uv.y / height);   // tapers to a point
  float stalk = (1.0 - smoothstep(width, width + 0.03, dx)) * step(uv.y, height);
  col = mix(col, deep * 0.6, stalk * 0.9);

  // ---- 8. Readability guard ------------------------------------------------
  // White text needs the background's relative luminance below ~0.18 for 4.5:1.
  // Measure it (in linear light, WCAG weights) and scale down anything above
  // 0.15. This is what makes contrast part of the design, not luck.
  float L = dot(pow(col, vec3(2.2)), vec3(0.2126, 0.7152, 0.0722));
  col *= pow(min(1.0, 0.15 / max(L, 0.0001)), 1.0 / 2.2);

  // ---- 9. Vignette, then grain ---------------------------------------------
  col *= 1.0 - 0.35 * dot(uv - 0.5, uv - 0.5) * 2.0;
  // Grain is per-pixel noise that changes every frame; it hides colour banding.
  float grain = hash(gl_FragCoord.xy + fract(u_time) * 100.0) - 0.5;
  col += grain * 0.035;

  gl_FragColor = vec4(col, 1.0);
}
```

## 2. Reduced-motion / perf fallback (one line)

The drawing buffer is `min(devicePixelRatio, 1.5) x 0.6` of the CSS size (at most 1 M pixels), the animation loop stops when the tab is hidden or the hero is off screen, and with `prefers-reduced-motion` (or no WebGL) it draws one still frame or shows the same palette as a CSS gradient, with no animation loop at all.
