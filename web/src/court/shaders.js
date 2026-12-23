/* GLSL for the stadium. Everything is drawn from maths: there are no image files to download. */

const NOISE = /* glsl */ `
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) { return noise(p) * 0.55 + noise(p * 2.1 + 7.0) * 0.3 + noise(p * 4.3 + 19.0) * 0.15; }`;

export const groundVertex = /* glsl */ `
  varying vec3 vWorld;
  void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

export const groundFragment = /* glsl */ `
  varying vec3 vWorld;
  uniform vec3 uCourtA, uCourtB, uAroundA, uAroundB, uHazeA, uHazeB, uLightA, uLightB;
  uniform float uKindA, uKindB, uNightA, uNightB, uShadeA, uShadeB, uTime, uHawk;
  uniform vec2 uSunA, uSunB, uWaveAt;
  uniform float uWave;           // how far the new surface has spread from where the ball landed
  uniform vec4 uMarks[14];       // ball marks: x, z, angle, strength
  uniform vec3 uBall;
  uniform vec4 uRackets;
  ${NOISE}

  float band(float v, float at, float w, float aa) { return 1.0 - smoothstep(w - aa, w + aa, abs(v - at)); }
  float within(float v, float limit, float aa) { return 1.0 - smoothstep(limit - aa, limit + aa, v); }

  float lines(vec2 p) {
    vec2 a = abs(p); float ax = fwidth(p.x) * 0.8 + 0.001, az = fwidth(p.y) * 0.8 + 0.001;
    float inZ = within(a.y, 11.885, az), l = 0.0;
    l = max(l, band(a.x, 4.09, 0.04, ax) * inZ);
    l = max(l, band(a.x, 5.46, 0.04, ax) * inZ);
    l = max(l, band(a.y, 11.85, 0.055, az) * within(a.x, 5.5, ax));
    l = max(l, band(a.y, 6.4, 0.04, az) * within(a.x, 4.11, ax));
    l = max(l, band(a.x, 0.0, 0.04, ax) * within(a.y, 6.42, az));
    l = max(l, band(a.x, 0.0, 0.05, ax) * band(a.y, 11.7, 0.16, az));
    return l;
  }

  vec3 surface(vec2 p, vec3 court, vec3 around, float kind, float far) {
    float inside = within(abs(p.x), 5.5, 0.02) * within(abs(p.y), 11.9, 0.02);
    vec3 c = mix(around, court, inside);
    float detail = 1.0 - smoothstep(14.0, 46.0, far);
    if (kind < 0.5) {
      float brush = noise(vec2(p.x * 7.0, p.y * 0.35)) - 0.5;            // the drag brush leaves long streaks
      float grit = hash(floor(p * 60.0)) - 0.5;
      c *= 1.0 + brush * 0.13 + (fbm(p * 0.45) - 0.5) * 0.22 + grit * 0.12 * detail;
      c = mix(c, c * vec3(0.86, 0.8, 0.78), smoothstep(2.6, 0.4, length((vec2(p.x, abs(p.y) - 12.2)) * vec2(0.55, 1.0))) * 0.7);
    } else if (kind < 1.5) {
      float grit = hash(floor(p * 75.0)) - 0.5;
      c *= 1.0 + (fbm(p * 0.3) - 0.5) * 0.07 + grit * 0.06 * detail;
    } else {
      float stripe = smoothstep(-0.12, 0.12, sin(p.y * 2.62));            // the mower goes up, then back
      float blades = noise(vec2(p.x * 46.0, p.y * 15.0)) - 0.5;
      c *= 0.93 + stripe * 0.13 + blades * 0.2 * detail + (fbm(p * 0.6) - 0.5) * 0.12;
      float worn = smoothstep(1.7, 0.2, length(vec2(p.x * 0.42, abs(p.y) - 12.1)) + (noise(p * 3.0) - 0.5) * 0.8);
      c = mix(c, vec3(0.66, 0.56, 0.36), worn * 0.62);
    }
    return c;
  }

  float shadow(vec2 p, vec3 thing, float size, vec2 sun) {
    float d = length(p - (thing.xz + sun * thing.y)); float soft = size + thing.y * 0.09;
    return smoothstep(soft, soft * 0.15, d) * 0.62 / (1.0 + thing.y * 0.5);
  }

  vec3 lit(vec2 p, vec3 c, vec3 light, float night, float shade, vec2 sun, float far) {
    float dark = 0.0;
    vec3 r1 = vec3(uRackets.x, 1.0, uRackets.y), r2 = vec3(uRackets.z, 1.0, uRackets.w);
    if (night < 0.5) {
      dark = max(dark, shadow(p, uBall, 0.2, sun));
      dark = max(dark, max(shadow(p, r1, 0.5, sun), shadow(p, r2, 0.5, sun)) * 0.8);
      float reach = sun.y * 0.95;                                         // the net's shadow
      dark = max(dark, step(abs(p.x), 6.3) * smoothstep(0.0, 0.03, p.y * sign(reach)) * smoothstep(abs(reach) + 0.03, abs(reach), abs(p.y)) * 0.32);
      float edge = p.x * 0.8 + p.y * 0.35 + 5.2 + (noise(p * 0.7) - 0.5) * 0.5;   // evening: the stand's shadow creeps in
      dark = max(dark, smoothstep(0.7, -0.7, edge) * shade);
    } else {
      for (int i = 0; i < 4; i++) {                                       // four floodlights, four faint shadows
        vec2 dir = vec2(i < 2 ? 0.75 : -0.75, i == 0 || i == 2 ? 0.95 : -0.95);
        dark += shadow(p, uBall, 0.18, dir) * 0.42 + (shadow(p, r1, 0.45, dir) + shadow(p, r2, 0.45, dir)) * 0.3;
      }
    }
    c *= 1.0 - min(dark, 0.75);
    float pool = mix(1.0, 0.24 + 1.0 * smoothstep(27.0, 5.0, length(p * vec2(1.25, 0.8))), night);
    return c * light * pool;
  }

  void main() {
    vec2 p = vWorld.xz; float far = distance(cameraPosition, vWorld);
    float ragged = (noise(p * 1.7) - 0.5) * 1.6 + (noise(p * 6.0) - 0.5) * 0.5;
    float d = length(p - uWaveAt) + ragged, m = 1.0 - smoothstep(uWave - 0.25, uWave + 0.05, d);

    vec3 a = m < 1.0 ? lit(p, surface(p, uCourtA, uAroundA, uKindA, far), uLightA, uNightA, uShadeA, uSunA, far) : vec3(0.0);
    vec3 b = m > 0.0 ? lit(p, surface(p, uCourtB, uAroundB, uKindB, far), uLightB, uNightB, uShadeB, uSunB, far) : vec3(0.0);
    vec3 c = mix(a, b, m); float night = mix(uNightA, uNightB, m), kind = mix(uKindA, uKindB, m);

    float marked = 0.0;
    for (int i = 0; i < 14; i++) {
      vec4 k = uMarks[i]; vec2 q = p - k.xy; float s = sin(k.z), o = cos(k.z); q = vec2(q.x * o - q.y * s, q.x * s + q.y * o);
      marked = max(marked, smoothstep(1.0, 0.55, length(q * vec2(11.0, 6.0))) * k.w);
    }
    c = mix(c, kind < 0.5 ? c * 0.66 : c * 1.13, marked * 0.8);

    float l = lines(p) * (0.94 - (kind < 0.5 ? noise(p * 9.0) * 0.16 : 0.0));
    c = mix(c, vec3(1.0, 0.98, 0.94) * mix(1.0, 0.92, night) * (night > 0.5 ? 0.35 + 0.65 * smoothstep(27.0, 6.0, length(p)) : 1.0), l);

    // Hawk-Eye strips the world back to flat colour and lines
    vec3 flatCourt = mix(vec3(0.09, 0.2, 0.42), vec3(0.14, 0.42, 0.8), within(abs(p.x), 5.5, 0.02) * within(abs(p.y), 11.9, 0.02));
    flatCourt = mix(flatCourt, vec3(1.0), lines(p));
    flatCourt = mix(flatCourt, vec3(0.05, 0.1, 0.2), marked);
    c = mix(c, flatCourt, uHawk);

    float glow = smoothstep(0.9, 0.0, abs(d - uWave)) * step(0.1, uWave) * step(uWave, 40.0);
    c += glow * uLightB * 0.5;
    c = mix(c, mix(uHazeA, uHazeB, m), smoothstep(24.0, 95.0, far) * 0.6);
    gl_FragColor = vec4(c, 1.0);
  }`;

export const skyFragment = /* glsl */ `
  varying vec3 vWorld;
  uniform vec3 uSky, uHorizon, uLight, uSun; uniform float uNight, uTime, uHawk;
  ${NOISE}
  void main() {
    vec3 d = normalize(vWorld - vec3(0.0, 2.0, 0.0)); float h = clamp(d.y, 0.0, 1.0);
    vec3 c = mix(uHorizon, uSky, pow(h, 0.62));
    float s = max(dot(d, normalize(uSun)), 0.0);
    c += uLight * (pow(s, 380.0) * 1.6 + pow(s, 14.0) * 0.38) * (1.0 - uNight);
    vec2 q = d.xz / (d.y + 0.16) * 1.3 + uTime * 0.006;
    c = mix(c, mix(vec3(1.0), uLight, 0.5), smoothstep(0.52, 0.86, fbm(q * 1.4)) * 0.5 * (1.0 - uNight) * smoothstep(0.02, 0.3, h));
    vec2 g = floor(d.xz / (d.y + 0.4) * 130.0); float star = step(0.9965, hash(g)) * (0.5 + 0.5 * sin(uTime * 2.0 + hash(g + 3.0) * 40.0));
    c += star * uNight * smoothstep(0.1, 0.5, h) * 0.8;
    gl_FragColor = vec4(mix(c, vec3(0.03, 0.07, 0.17), uHawk), 1.0);
  }`;

export const crowdVertex = /* glsl */ `
  attribute vec4 aSeed;          // colour pick, phase, angle round the ground, size
  uniform float uTime, uCheer, uWaveTurn, uScale, uNight, uCut; uniform vec3 uCrowd[6];
  varying vec3 vColor; varying float vFlash;
  void main() {
    vec3 p = position; float t = uTime * (2.0 + aSeed.y * 1.5) + aSeed.y * 40.0;
    float turn = abs(fract(aSeed.z - uWaveTurn + 0.5) - 0.5);
    float up = smoothstep(0.09, 0.0, turn) * step(0.0, uWaveTurn);
    p.y += sin(t) * 0.025 + abs(sin(t * 2.3)) * uCheer * 0.34 + up * 0.75;
    int k = int(aSeed.x * 5.99);
    vColor = k == 0 ? uCrowd[0] : k == 1 ? uCrowd[1] : k == 2 ? uCrowd[2] : k == 3 ? uCrowd[3] : k == 4 ? uCrowd[4] : uCrowd[5];
    vColor *= 0.72 + aSeed.w * 0.4; vColor = mix(vColor, vColor * 0.6, uNight);
    float slot = floor(uTime * 5.0 + aSeed.y * 50.0);
    vFlash = step(0.9985 - uCheer * 0.03, fract(sin(slot * 12.9898 + aSeed.y * 78.233) * 43758.5453)) * (0.25 + uNight);
    vec4 v = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v;
    gl_PointSize = min(uScale * (0.62 + aSeed.w * 0.22) / -v.z, 46.0) * (1.0 + vFlash * 1.4);
    // uCut takes away the stand between us and the court, a few people at a time
    float near = step(9.0, dot(position.xz, normalize(cameraPosition.xz))) * step(aSeed.y, uCut * 1.01);
    if (near > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }`;

export const crowdFragment = /* glsl */ `
  varying vec3 vColor; varying float vFlash; uniform float uHawk;
  void main() {
    vec2 q = gl_PointCoord * 2.0 - 1.0;
    float head = length((q - vec2(0.0, -0.42)) * vec2(1.35, 1.35)), body = length((q - vec2(0.0, 0.72)) * vec2(1.1, 0.95));
    if (vFlash > 0.1) { float s = exp(-6.0 * length(q)); gl_FragColor = vec4(vec3(1.0), s * vFlash * 1.6); if (s < 0.02) discard; return; }
    if (head > 0.5 && body > 0.85) discard;
    vec3 c = head < 0.5 ? mix(vec3(0.78, 0.56, 0.42), vColor, 0.35) * (0.7 + vColor.r * 0.3) : vColor;
    gl_FragColor = vec4(mix(c, vec3(0.05, 0.1, 0.22), uHawk), 1.0);
  }`;

export const ballVertex = /* glsl */ `
  varying vec3 vN, vV, vO;
  void main() { vO = normalize(position); vN = normalize(normalMatrix * normal); vec4 v = modelViewMatrix * vec4(position, 1.0); vV = -normalize(v.xyz); gl_Position = projectionMatrix * v; }`;

export const ballFragment = /* glsl */ `
  varying vec3 vN, vV, vO; uniform float uNight;
  ${NOISE}
  void main() {
    float seam = abs(vO.z + 1.25 * (vO.x * vO.x - vO.y * vO.y) * 0.62);        // the curve that wraps a tennis ball
    vec3 felt = vec3(0.87, 0.96, 0.16) * (0.86 + noise(vO.xy * 38.0 + vO.z * 21.0) * 0.2);
    vec3 c = mix(vec3(1.0), felt, smoothstep(0.05, 0.1, seam));
    float light = 0.62 + 0.38 * max(dot(vN, normalize(vec3(0.3, 0.9, 0.45))), 0.0);
    float rim = pow(1.0 - max(dot(vN, vV), 0.0), 2.2);
    gl_FragColor = vec4(c * light + vec3(0.75, 0.9, 0.2) * rim * (0.35 + uNight * 0.45), 1.0);
  }`;

export const netFragment = /* glsl */ `
  varying vec3 vWorld; uniform float uNight, uHawk;
  void main() {
    float top = 0.914 + 0.155 * pow(abs(vWorld.x) / 6.4, 1.6); float y = vWorld.y; if (y > top) discard;
    vec2 g = abs(fract(vec2(vWorld.x, y) * 17.0) - 0.5); vec2 w = fwidth(vec2(vWorld.x, y) * 17.0);
    float mesh = max(smoothstep(0.44 - w.x, 0.5, g.x), smoothstep(0.44 - w.y, 0.5, g.y));
    float blur = clamp(max(w.x, w.y) * 1.2, 0.0, 1.0); mesh = mix(mesh, 0.3, blur);
    float tape = smoothstep(top - 0.075, top - 0.065, y), strap = 1.0 - smoothstep(0.03, 0.035, abs(vWorld.x));
    vec3 c = mix(vec3(0.07, 0.09, 0.09), vec3(0.98), max(tape, strap)) * mix(1.0, 0.85, uNight);
    float a = max(max(tape, strap), mesh * 0.72); if (a < 0.03) discard; gl_FragColor = vec4(c, a * (1.0 - uHawk * 0.35));
  }`;

export const towerVertex = /* glsl */ `
  attribute vec4 aTower;         // atlas cell, full height, tour (0 ATP, 1 WTA), order
  uniform float uRise, uTime, uPick; varying vec2 vUv; varying vec3 vN; varying float vH, vTour, vCell, vOn, vFull;
  float spring(float t) { t = clamp(t, 0.0, 1.0); return 1.0 - exp(-6.0 * t) * cos(9.0 * t); }
  void main() {
    float up = spring(uRise * 2.2 - aTower.w * 1.1); vOn = 1.0 - step(0.5, abs(uPick - aTower.x));
    float h = aTower.y * up * (1.0 + vOn * 0.04 * sin(uTime * 7.0));
    vec3 p = position; p.y = (p.y + 0.5) * h; vH = p.y; vFull = aTower.y; vUv = uv; vN = normal; vTour = aTower.z; vCell = aTower.x;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
  }`;

export const towerFragment = /* glsl */ `
  varying vec2 vUv; varying vec3 vN; varying float vH, vTour, vCell, vOn, vFull; uniform sampler2D uNames; uniform float uTallest, uPick;
  void main() {
    if (vFull < 0.01) discard;
    vec3 base = vTour < 0.5 ? vec3(0.98, 0.96, 0.9) : vec3(0.88, 0.96, 0.18);
    vec3 c = base * (vN.y > 0.5 ? 1.06 : vN.x > 0.5 ? 0.95 : 0.66); c *= 0.8 + 0.2 * smoothstep(0.0, 1.6, vH);
    if (vN.x > 0.5) {
      vec2 uv = vec2((vCell + vUv.x) / 20.0, vH / uTallest); c = mix(c, vec3(0.06, 0.12, 0.13), texture2D(uNames, uv).a);
    }
    if (uPick >= 0.0) c *= mix(0.55, 1.12, vOn);
    gl_FragColor = vec4(c, 1.0);
  }`;

export const arcVertex = /* glsl */ `
  varying vec2 vUv; varying vec3 vN, vV;
  void main() { vUv = uv; vN = normalize(normalMatrix * normal); vec4 v = modelViewMatrix * vec4(position, 1.0); vV = -normalize(v.xyz); gl_Position = projectionMatrix * v; }`;

export const arcFragment = /* glsl */ `
  varying vec2 vUv; varying vec3 vN, vV; uniform vec3 uColor; uniform float uDraw, uOn, uTime;
  void main() {
    if (vUv.x > uDraw) discard;
    float head = smoothstep(uDraw - 0.12, uDraw, vUv.x) * step(uDraw, 0.999), pulse = smoothstep(0.05, 0.0, abs(fract(vUv.x - uTime * 0.22) - 0.5));
    float rim = pow(1.0 - max(dot(vN, vV), 0.0), 1.5);
    vec3 c = uColor * (0.85 + rim * 0.5) + vec3(1.0) * (head * 0.8 + pulse * 0.45 + uOn * 0.25);
    gl_FragColor = vec4(c, mix(0.3, 1.0, uOn));
  }`;
