/*
 * The 3D stage behind the home page. Plain three.js with no React in it.
 *
 *   const stage = createStage(THREE, canvas, { world: "clay", still: false, on });
 *   stage.setChapter("towers"); stage.setWorld("grass"); stage.play(10); stage.dispose();
 *
 * `still` draws single pictures instead of a film, for people who ask for less motion.
 */
import * as glsl from "./shaders";
import { Rally, planShot } from "./rally";
import { buildStadium } from "./stadium";
import { WORLDS } from "./worlds";

/* eye and look are in metres. fit is how many metres must stay visible across, however narrow the screen. */
const SHOTS = {
  hero: { eye: [0, 1.9, 18.4], look: [0, 3.1, 0], fov: 50, fit: 11, sway: 1 },
  play: { eye: [0, 3.7, 19.2], look: [0, 0.9, -1], fov: 42, fit: 12.5, sway: 0.25 },
  towers: { eye: [27, 9.5, 0.01], look: [0, 2.5, 0], fov: 38, fit: 23.5, sway: 0.7 },
  rivalry: { eye: [16, 8.5, 15], look: [0, 0.6, 0], fov: 40, fit: 25, sway: 0.7 },
  slam0: { eye: [7.6, 1.15, 14.8], look: [-0.6, 1.9, 0], fov: 46, fit: 10, sway: 1 },
  slam1: { eye: [0.01, 27, 3], look: [0, 0, 0], fov: 44, fit: 17, sway: 0.4 },
  slam2: { eye: [-15, 11, 23], look: [0, 1, -2], fov: 44, fit: 19, sway: 0.8 },
  slam3: { eye: [-8.2, 1.5, 5.2], look: [0.6, 1.0, -2.4], fov: 52, fit: 8, sway: 1 },
};
const ARC_COLORS = { Clay: "#ff8644", Hard: "#7cc4ff", Grass: "#8be36b", Carpet: "#c9b28c" };
const BALL_SIZE = 0.13; // four times life size, so you can see it from the cheap seats
const TRAIL = 26;

export function createStage(THREE, canvas, { world = "clay", still = false, on = () => {} } = {}) {
  THREE.ColorManagement.enabled = false;
  const small = Math.min(window.innerWidth, window.innerHeight) < 640;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "default" });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
  const stadium = buildStadium(THREE, scene, { small });
  const { ground, sky, crowd } = stadium;
  const made = [];
  const keep = (x) => { made.push(x); return x; };

  const hemi = new THREE.HemisphereLight("#ffffff", "#88776a", 2.2);
  const sun = new THREE.DirectionalLight("#ffffff", 1.6);
  scene.add(hemi, sun);

  // seen from the side, the stand between us and the court is sliced away
  const slice = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 60);
  renderer.localClippingEnabled = true;
  stadium.sliced.forEach((m) => { m.clippingPlanes = [slice]; });

  /* --- ball, trail, dust, rackets --- */
  const ballSkin = { uNight: { value: 0 } };
  const ball = new THREE.Mesh(keep(new THREE.SphereGeometry(BALL_SIZE, 28, 20)), keep(new THREE.ShaderMaterial({ uniforms: ballSkin, vertexShader: glsl.ballVertex, fragmentShader: glsl.ballFragment })));
  scene.add(ball);

  const trailSpots = Array.from({ length: TRAIL }, () => new THREE.Vector3());
  const trailShape = keep(new THREE.BufferGeometry());
  trailShape.setAttribute("position", new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3));
  trailShape.setAttribute("aAge", new THREE.BufferAttribute(Float32Array.from({ length: TRAIL * 2 }, (_, i) => Math.floor(i / 2) / (TRAIL - 1)), 1));
  trailShape.setIndex(Array.from({ length: TRAIL - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
  const trail = new THREE.Mesh(trailShape, keep(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uHeat: { value: 0.5 } },
    vertexShader: "attribute float aAge; varying float vAge; void main(){ vAge = aAge; gl_Position = projectionMatrix * viewMatrix * vec4(position,1.0); }",
    fragmentShader: "varying float vAge; uniform float uHeat; void main(){ gl_FragColor = vec4(mix(vec3(0.93,1.0,0.3), vec3(1.0,0.55,0.15), uHeat * vAge), pow(1.0 - vAge, 1.7) * (0.34 + uHeat * 0.4)); }",
  })));
  trail.frustumCulled = false;
  scene.add(trail);

  const GRAINS = 130;
  const grains = Array.from({ length: GRAINS }, () => ({ life: 0, p: new THREE.Vector3(0, -9, 0), v: new THREE.Vector3() }));
  let nextGrain = 0;
  const dustShape = keep(new THREE.BufferGeometry());
  dustShape.setAttribute("position", new THREE.BufferAttribute(new Float32Array(GRAINS * 3).fill(-9), 3));
  dustShape.setAttribute("aLife", new THREE.BufferAttribute(new Float32Array(GRAINS), 1));
  const dustSkin = { uColor: { value: new THREE.Color() }, uScale: { value: 700 } };
  const dust = new THREE.Points(dustShape, keep(new THREE.ShaderMaterial({
    uniforms: dustSkin, transparent: true, depthWrite: false,
    vertexShader: "attribute float aLife; varying float vL; uniform float uScale; void main(){ vL = aLife; vec4 v = viewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * v; gl_PointSize = min(uScale * (0.12 + (1.0 - aLife) * 0.3) / -v.z, 90.0); }",
    fragmentShader: "varying float vL; uniform vec3 uColor; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(uColor, smoothstep(1.0, 0.0, d) * vL * 0.5); }",
  })));
  dust.frustumCulled = false;
  scene.add(dust);
  function puff(x, z, amount, push = 1) {
    for (let i = 0; i < amount; i++) {
      const g = grains[nextGrain = (nextGrain + 1) % GRAINS];
      const a = Math.random() * Math.PI * 2;
      const s = (0.4 + Math.random() * 1.5) * push;
      g.life = 1;
      g.p.set(x, 0.05, z);
      g.v.set(Math.cos(a) * s, 0.5 + Math.random() * 1.8 * push, Math.sin(a) * s);
    }
  }

  function racket(frameColor, gripColor) {
    const group = new THREE.Group();
    const frame = keep(new THREE.MeshLambertMaterial({ color: frameColor }));
    const grip = keep(new THREE.MeshLambertMaterial({ color: gripColor }));
    const head = new THREE.Mesh(keep(new THREE.TorusGeometry(0.42, 0.035, 10, 44)), frame);
    head.scale.set(0.82, 1.06, 1);
    head.position.y = 0.98;
    const strings = new THREE.Mesh(keep(new THREE.CircleGeometry(0.41, 40)), keep(new THREE.ShaderMaterial({
      transparent: true, side: THREE.DoubleSide, depthWrite: false, vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "varying vec2 vUv; void main(){ vec2 g = abs(fract(vUv * 15.0) - 0.5); vec2 w = fwidth(vUv * 15.0); float m = max(smoothstep(0.43 - w.x, 0.5, g.x), smoothstep(0.43 - w.y, 0.5, g.y)); gl_FragColor = vec4(1.0, 1.0, 0.96, mix(m, 0.35, clamp(w.x * 1.5, 0.0, 1.0)) * 0.85); }",
    })));
    strings.scale.copy(head.scale);
    strings.position.y = 0.98;
    group.add(head, strings);
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.026, 0.026, 0.42, 8)), frame);
      arm.position.set(side * 0.1, 0.42, 0);
      arm.rotation.z = -side * 0.52;
      group.add(arm);
    }
    const handle = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.05, 0.058, 0.62, 10)), grip);
    handle.position.y = -0.05;
    group.add(handle);
    group.userData.swing = 1;
    scene.add(group);
    return group;
  }
  const mine = racket("#f7f4ea", "#17211f");
  const theirs = racket("#15201e", "#e2402f");

  /* --- the top ten as towers --- */
  const NONE = { value: -1 };
  const towerSkin = { uRise: { value: 0 }, uTime: ground.uTime, uPick: NONE, uNames: { value: null }, uTallest: { value: 7 } };
  const block = keep(new THREE.BoxGeometry(3.4, 1, 0.9));
  const towerSpecs = new THREE.InstancedBufferAttribute(new Float32Array(80), 4);
  block.setAttribute("aTower", towerSpecs);
  const towers = new THREE.InstancedMesh(block, keep(new THREE.ShaderMaterial({ uniforms: towerSkin, vertexShader: glsl.towerVertex, fragmentShader: glsl.towerFragment })), 20);
  towers.frustumCulled = false;
  towers.visible = false;
  const spot = new THREE.Matrix4();
  for (let i = 0; i < 20; i++) towers.setMatrixAt(i, spot.makeTranslation(0, 0, (i < 10 ? 1 : -1) * (0.95 + (i % 10) * 1.08)));
  scene.add(towers);

  function setTowers(atp, wta) {
    const all = [...atp.slice(0, 10), ...wta.slice(0, 10)];
    const most = Math.max(...all.map((p) => p.points));
    const sheet = document.createElement("canvas");
    const cell = 72;
    sheet.width = cell * 20;
    sheet.height = 720;
    const x = sheet.getContext("2d");
    x.textBaseline = "middle";
    const tallest = towerSkin.uTallest.value;
    all.forEach((p, i) => {
      const height = (p.points / most) * tallest;
      towerSpecs.setXYZW(i, i, height, i < 10 ? 0 : 1, (i % 10) / 10);
      const room = (height / tallest) * sheet.height * 0.86;
      const name = p.name.split(" ").slice(1).join(" ").toUpperCase() || p.name.toUpperCase();
      x.font = `900 100px Anybody, "Arial Narrow", sans-serif`;
      const size = Math.min(cell * 0.86, (100 * room) / x.measureText(name).width);
      x.save();
      x.translate(cell * (i + 0.5), sheet.height - 14);
      x.rotate(-Math.PI / 2);
      x.font = `900 ${size}px Anybody, "Arial Narrow", sans-serif`;
      x.fillText(name, 0, 0);
      x.restore();
    });
    towerSpecs.needsUpdate = true;
    towerSkin.uNames.value?.dispose();
    const names = new THREE.CanvasTexture(sheet);
    names.anisotropy = 4;
    names.premultiplyAlpha = false;
    towerSkin.uNames.value = names;
    touch();
  }

  /* --- a rivalry as shots over the net, one per match --- */
  const arcs = new THREE.Group();
  arcs.visible = false;
  scene.add(arcs);
  let arcTime = 0;
  let arcPick = -1;
  function setArcs(matches, leftId) {
    arcs.children.forEach((m) => { m.geometry.dispose(); m.material.dispose(); });
    arcs.clear();
    arcTime = 0;
    arcPick = -1;
    matches.slice(0, 14).forEach((match, i, all) => {
      const side = match.winner.id === leftId ? 1 : -1;
      const lane = all.length === 1 ? 0 : -4 + (8 * i) / (all.length - 1);
      const surface = match.surface === "Clay" || match.surface === "Grass" ? match.surface : "Hard";
      const shot = planShot({ from: { x: lane, y: 1.1, z: side * 11.6 }, to: { x: lane * 0.86, z: -side * (6.6 + ((i * 37) % 30) / 10) }, speed: 11.5 + ((i * 53) % 40) / 10, surface, hitZ: -side * 13 });
      const path = [];
      for (let k = 0; k <= 60; k++) { const p = shot.at((shot.arriveAt * k) / 60); path.push(new THREE.Vector3(p.x, p.y + 0.08, p.z)); }
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path), 120, 0.085, 9),
        new THREE.ShaderMaterial({ transparent: true, uniforms: { uColor: { value: new THREE.Color(ARC_COLORS[match.surface] || "#ffffff") }, uDraw: { value: still ? 1 : 0 }, uOn: { value: 1 }, uTime: ground.uTime }, vertexShader: glsl.arcVertex, fragmentShader: glsl.arcFragment }),
      );
      arcs.add(tube);
    });
    touch();
  }

  /* --- which court we're on --- */
  const looks = {};
  const lookOf = (name) => (looks[name] ??= Object.fromEntries(["court", "around", "wall", "sky", "horizon", "light", "dust", "stand"].map((k) => [k, new THREE.Color(WORLDS[name][k])]).concat([["crowd", WORLDS[name].crowd.map((c) => new THREE.Color(c))]])));
  let here = null;
  let lights = WORLDS[world].night;
  let lit = [1, 1, 1, 1];
  function paintGround(slot, name) {
    const w = WORLDS[name];
    const c = lookOf(name);
    ground[`uCourt${slot}`].value.copy(c.court);
    ground[`uAround${slot}`].value.copy(c.around);
    ground[`uHaze${slot}`].value.copy(c.horizon);
    ground[`uLight${slot}`].value.copy(c.light);
    ground[`uKind${slot}`].value = w.kind;
    ground[`uNight${slot}`].value = w.night;
    ground[`uShade${slot}`].value = w.shade;
    ground[`uSun${slot}`].value.set(-w.sun[0] / w.sun[1], -w.sun[2] / w.sun[1]).multiplyScalar(0.8);
  }
  function setWorld(name, { at = null } = {}) {
    if (name === here) return;
    const first = here === null;
    if (!first) paintGround("A", here);
    paintGround("B", name);
    here = name;
    ground.uWaveAt.value.set(at?.x ?? ball.position.x, at?.z ?? ball.position.z);
    ground.uWave.value = first || still ? 200 : 0;
    rally.surface = WORLDS[name].surface;
    if (!first && !still) {
      puff(ground.uWaveAt.value.x, ground.uWaveAt.value.y, 46, 2.4);
      if (WORLDS[name].night) lit = [-0.35, -0.7, -1.05, -1.4]; // the floodlights come on one at a time
    }
    if (first || still) blendWorld(1);
    touch();
  }
  function blendWorld(k) {
    const w = WORLDS[here];
    const c = lookOf(here);
    sky.uSky.value.lerp(c.sky, k);
    sky.uHorizon.value.lerp(c.horizon, k);
    sky.uLight.value.lerp(c.light, k);
    sky.uSun.value.lerp(new THREE.Vector3(...w.sun), k);
    crowd.uCrowd.value.forEach((v, i) => v.lerp(c.crowd[i], k));
    stadium.materials.stand.color.lerp(c.stand, k);
    stadium.materials.step.color.lerp(c.wall, k);
    stadium.materials.wallBack.color.lerp(c.wall, k);
    dustSkin.uColor.value.lerp(c.dust, k);
    sun.color.lerp(c.light, k);
    lights += (w.night - lights) * k;
    sky.uNight.value = crowd.uNight.value = stadium.net.uNight.value = ballSkin.uNight.value = lights;
    sun.intensity = 1.9 - lights * 0.7;
  }

  /* --- the rally --- */
  let markAt = 0;
  let cheer = 0;
  let crowdWave = -1;
  let hawk = null;
  let hawkLook = 0;
  const seen = new THREE.Vector3();
  const onScreen = (x, y, z) => { seen.set(x, y, z).project(camera); const r = canvas.getBoundingClientRect(); return { px: r.left + (seen.x * 0.5 + 0.5) * r.width, py: r.top + (0.5 - seen.y * 0.5) * r.height }; };
  const rally = new Rally({
    surface: WORLDS[world].surface,
    on(what, info) {
      if (what === "hit") {
        (info.side === "near" ? mine : theirs).userData.swing = 0;
        on("hit", { ...info, mode: rally.mode });
      } else if (what === "bounce") {
        const shot = rally.shot;
        ground.uMarks.value[markAt = (markAt + 1) % 14].set(info.x, info.z, Math.atan2(shot.at(shot.bounceAt + 0.01).x - info.x, 8), 1);
        puff(info.x, info.z, WORLDS[here].kind === 0 ? 22 : 9, WORLDS[here].kind === 0 ? 1 : 0.7);
        if (info.winner && rally.mode === "play") hawk = { t: 0, x: info.x, z: info.z, mm: info.mm };
        on("bounce", { ...info, ...onScreen(info.x, 0, info.z), mode: rally.mode });
      } else if (what === "miss") {
        on("miss", { count: rally.count });
      }
    },
  });

  /* --- camera --- */
  let chapter = "hero";
  let shift = 0;
  let wantShift = 0;
  let yourX = 0;
  let wantX = 0;
  const lean = { x: 0, y: 0, tx: 0, ty: 0 };
  const eye = new THREE.Vector3(...SHOTS.hero.eye);
  const look = new THREE.Vector3(...SHOTS.hero.look);
  const wantEye = new THREE.Vector3();
  const wantLook = new THREE.Vector3();
  let size = { w: 1, h: 1 };

  function aim(time) {
    const playing = rally.mode === "play";
    const shot = SHOTS[playing ? "play" : chapter] || SHOTS.hero;
    const tall = size.w / size.h < 0.8;
    let fov = playing && tall ? 60 : shot.fov;
    wantLook.set(...shot.look);
    wantEye.set(...shot.eye);
    const across = 2 * Math.atan(Math.tan((fov * Math.PI) / 360) * (size.w / size.h));
    const free = size.w / size.h > 1.2 ? 1 - Math.abs(wantShift) * 2.1 : 1; // how much of the width a side panel leaves us
    const need = shot.fit / free / 2 / Math.tan(across / 2);
    const have = wantEye.distanceTo(wantLook);
    if (need > have) wantEye.sub(wantLook).multiplyScalar(need / have).add(wantLook);
    if (!still) {
      wantEye.x += (lean.x * 1.5 + Math.sin(time * 0.31) * 0.35) * shot.sway;
      wantEye.y += (-lean.y * 0.6 + Math.sin(time * 0.43) * 0.14) * shot.sway;
      if (playing) { wantEye.x += yourX * (tall ? 0.62 : 0.42); wantLook.x += yourX * (tall ? 0.4 : 0.2); }
    }
    if (hawk) {
      const s = Math.sign(hawk.x);
      wantEye.set(hawk.x + s * 1.15 - s * hawk.t * 0.12, 0.62 + hawk.t * 0.16, hawk.z + 1.25);
      wantLook.set(hawk.x - s * 0.05, 0.02, hawk.z);
      fov = 38;
    }
    return fov;
  }

  /* --- one picture --- */
  let time = 0;
  let last = 0;
  let request = 0;
  let running = false;
  let slow = 0;
  let ratio = Math.min(window.devicePixelRatio || 1, small ? 1.75 : 1.5);
  const across = new THREE.Vector3();
  const along = new THREE.Vector3();

  function placeRacket(group, x, z, facing, dt) {
    const u = group.userData;
    u.swing = Math.min(1, u.swing + dt * 3.6);
    const s = Math.sin(u.swing * Math.PI) * (u.swing < 1 ? 1 : 0);
    const reachY = rally.shot && Math.abs(rally.ball.z - z) < 4 ? THREE.MathUtils.clamp(rally.ball.y - 0.95, -0.35, 0.9) : 0;
    u.y = (u.y ?? 0) + (reachY - (u.y ?? 0)) * Math.min(1, dt * 9);
    group.position.set(x, 0.35 + u.y + Math.sin(time * 2.4 + z) * 0.03, z - facing * s * 0.5);
    group.rotation.set(-facing * (0.12 + s * 0.9), facing > 0 ? 0 : Math.PI, THREE.MathUtils.clamp(-x * 0.06, -0.4, 0.4) + s * 0.35);
  }

  function draw(dt) {
    const speed = hawk ? 0.045 : 1;
    ground.uTime.value = time;

    yourX += (wantX - yourX) * Math.min(1, dt * 16);
    rally.update(dt * speed, yourX);
    const { ball: b } = rally;
    ball.position.set(b.x, b.y + BALL_SIZE, b.z);
    ball.rotation.x += dt * speed * 9;
    ball.rotation.y += dt * speed * 3;
    ground.uBall.value.set(b.x, b.y, b.z);
    const fly = rally.shot ? 1 : 0;
    const squash = rally.shot && Math.abs(rally.shot.t - rally.shot.bounceAt) < 0.035 ? 0.72 : 1;
    ball.scale.set(2 - squash, squash, 2 - squash);

    const live = chapter !== "towers" && chapter !== "rivalry";
    ball.visible = trail.visible = live;
    mine.visible = theirs.visible = live && !hawk;
    placeRacket(mine, rally.near, 12.5, 1, dt * speed);
    placeRacket(theirs, rally.far, -12.5, -1, dt * speed);
    ground.uRackets.value.set(live ? mine.position.x : 99, 12.5, live ? theirs.position.x : 99, -12.5);
    if (!live) ground.uBall.value.set(99, 0, 99);

    // the trail follows the last few places the ball has been, turned to face the camera
    trailSpots.unshift(trailSpots.pop().copy(ball.position));
    const heat = rally.shot ? Math.min(1, (rally.count % 40) / 12) : 0;
    trail.material.uniforms.uHeat.value = heat;
    const strip = trailShape.attributes.position;
    for (let i = 0; i < TRAIL; i++) {
      along.subVectors(trailSpots[Math.max(0, i - 1)], trailSpots[Math.min(TRAIL - 1, i + 1)]);
      across.subVectors(camera.position, trailSpots[i]).cross(along).normalize().multiplyScalar(BALL_SIZE * (1 - i / TRAIL) * fly);
      strip.setXYZ(i * 2, trailSpots[i].x + across.x, trailSpots[i].y + across.y, trailSpots[i].z + across.z);
      strip.setXYZ(i * 2 + 1, trailSpots[i].x - across.x, trailSpots[i].y - across.y, trailSpots[i].z - across.z);
    }
    strip.needsUpdate = true;

    const spots = dustShape.attributes.position;
    const lives = dustShape.attributes.aLife;
    grains.forEach((g, i) => {
      if (g.life > 0) {
        g.life = Math.max(0, g.life - dt * speed * 1.5);
        g.v.y -= 3.2 * dt * speed;
        g.v.multiplyScalar(1 - dt * speed * 1.8);
        g.p.addScaledVector(g.v, dt * speed);
        if (g.p.y < 0.03) g.p.y = 0.03;
      }
      spots.setXYZ(i, g.p.x, g.life > 0 ? g.p.y : -9, g.p.z);
      lives.setX(i, g.life);
    });
    spots.needsUpdate = lives.needsUpdate = true;
    ground.uMarks.value.forEach((m) => { m.w = Math.max(0, m.w - dt * (WORLDS[here].kind === 0 ? 0.03 : 0.3)); });

    if (ground.uWave.value < 60) ground.uWave.value += dt * (7 + ground.uWave.value * 1.5);
    blendWorld(Math.min(1, dt * 2.6));
    stadium.lamps.forEach((l, i) => {
      lit[i] = Math.min(1, lit[i] + dt);
      const flicker = lit[i] < 0 ? 0 : lit[i] < 0.35 ? (Math.sin(lit[i] * 90) > 0 ? 0.9 : 0.15) : 1;
      l.material.opacity = lights * flicker * (1 - hawkLook);
      stadium.beams[i].material.uniforms.uOn.value = lights * flicker * (1 - hawkLook);
    });

    cheer = Math.max(0, cheer - dt * 0.38);
    crowd.uCheer.value = Math.min(1, cheer);
    if (crowdWave >= 0) { crowdWave += dt * 0.3; if (crowdWave > 1.1) crowdWave = -1; }
    crowd.uWaveTurn.value = crowdWave;
    const behindTheStand = rally.mode === "play" ? eye.z > 19.5 : chapter === "towers";
    crowd.uCut.value += ((behindTheStand ? 1 : 0) - crowd.uCut.value) * Math.min(1, dt * 4);
    stadium.boardMesh.rotation.y = 0;
    if (stadium.boardMesh.material.map) stadium.boardMesh.material.map.offset.x = time * 0.012;

    towerSkin.uRise.value = THREE.MathUtils.clamp(towerSkin.uRise.value + (chapter === "towers" ? dt * 0.6 : -dt * 2.2), 0, 1);
    towers.visible = towerSkin.uRise.value > 0.001 && Boolean(towerSkin.uNames.value);
    arcs.visible = chapter === "rivalry";
    if (arcs.visible) arcTime += dt; else arcTime = 0;
    arcs.children.forEach((m, i) => {
      const u = m.material.uniforms;
      u.uDraw.value = Math.min(1, Math.max(0, (arcTime - 0.35 - i * 0.28) / 1.1));
      u.uOn.value += ((arcPick < 0 || arcPick === i ? 1 : 0) - u.uOn.value) * Math.min(1, dt * 8);
    });

    if (hawk) {
      hawk.t += dt;
      if (hawk.t > 0.45 && !hawk.said) { hawk.said = true; on("hawk", { mm: hawk.mm }); }
      if (hawk.t > 3.1) { hawk = null; cheer = 1.6; crowdWave = 0; on("won", {}); }
    }
    hawkLook += ((hawk ? 1 : 0) - hawkLook) * Math.min(1, dt * 7);
    ground.uHawk.value = hawkLook;

    lean.x += (lean.tx - lean.x) * Math.min(1, dt * 3);
    lean.y += (lean.ty - lean.y) * Math.min(1, dt * 3);
    shift += (wantShift - shift) * Math.min(1, dt * 3);
    shoot(aim(time), Math.min(1, dt * (hawk ? 6 : 2.6)));
  }

  function shoot(fov, k) {
    eye.lerp(wantEye, k);
    look.lerp(wantLook, k);
    camera.position.copy(eye);
    camera.lookAt(look);
    camera.fov += (fov - camera.fov) * k;
    if (Math.abs(shift) > 0.002) camera.setViewOffset(size.w, size.h, shift * size.w, 0, size.w, size.h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    slice.normal.set(-camera.position.x, 0, -camera.position.z).normalize();
    slice.constant = 60 - 50.5 * crowd.uCut.value;
    crowd.uScale.value = dustSkin.uScale.value = (size.h * ratio) / (2 * Math.tan((camera.fov * Math.PI) / 360));
    renderer.render(scene, camera);
  }

  function frame(now) {
    request = requestAnimationFrame(frame);
    const gap = now - last;
    if (gap < 12) return; // 60 to 80 pictures a second is plenty
    last = now;
    const dt = Math.min(0.05, gap / 1000);
    time += dt;
    draw(dt);
    slow = slow * 0.96 + gap * 0.04;
    keepUp(now);
  }

  // When it struggles, draw fewer pixels. If that doesn't help, pixels weren't the problem, so give them back.
  let judgeAt = 0;
  let before = 0;
  let settled = false;
  function keepUp(now) {
    judgeAt ||= now + 2500;
    if (settled || now < judgeAt) return;
    judgeAt = now + 1800;
    if (before && slow > before * 0.9) { ratio /= 0.8; settled = true; resize(); return; }
    if (slow < 25) { before = 0; return; }
    if (ratio < 0.8) { settled = true; return; }
    before = slow;
    ratio *= 0.8;
    resize();
  }

  /** For `still`: put everything in its final place and draw it once. */
  let waiting = 0;
  function touch() {
    if (!still || waiting) return;
    waiting = requestAnimationFrame(() => {
      waiting = 0;
      const live = chapter !== "towers" && chapter !== "rivalry";
      ball.visible = mine.visible = theirs.visible = live;
      trail.visible = false;
      ball.position.set(1.1, 1.9, 3.5);
      ground.uBall.value.set(live ? 1.1 : 99, 1.9, 3.5);
      placeRacket(mine, 1.2, 12.5, 1, 0);
      placeRacket(theirs, -0.8, -12.5, -1, 0);
      ground.uRackets.value.set(live ? 1.2 : 99, 12.5, live ? -0.8 : 99, -12.5);
      stadium.lamps.forEach((l, i) => { l.material.opacity = lights; stadium.beams[i].material.uniforms.uOn.value = lights; });
      towerSkin.uRise.value = 1;
      towers.visible = chapter === "towers" && Boolean(towerSkin.uNames.value);
      crowd.uCut.value = chapter === "towers" ? 1 : 0;
      arcs.visible = chapter === "rivalry";
      arcs.children.forEach((m, i) => { m.material.uniforms.uDraw.value = 1; m.material.uniforms.uOn.value = arcPick < 0 || arcPick === i ? 1 : 0; });
      shift = wantShift;
      shoot(aim(0), 1);
    });
  }

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    size = { w, h };
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    touch();
  }

  function run(yes) {
    if (still || yes === running) return;
    running = yes;
    if (yes) { last = performance.now(); judgeAt = 0; before = 0; slow = 16; request = requestAnimationFrame(frame); } else cancelAnimationFrame(request);
  }

  setWorld(world);
  resize();
  aim(0);
  eye.copy(wantEye);
  look.copy(wantLook);
  camera.fov = SHOTS.hero.fov;
  if (!still) draw(0.016);

  return {
    setWorld, setTowers, setArcs, resize, run,
    setChapter(name) { if (name !== chapter) { chapter = name; touch(); } },
    /** Moves the action sideways to leave room for a panel. Positive makes room on the right. */
    setShift(v) { if (v !== wantShift) { wantShift = v; touch(); } },
    setBoard: stadium.setBoard,
    pickTower(i) { towerSkin.uPick.value = i ?? -1; touch(); },
    pickArc(i) { arcPick = i ?? -1; touch(); },
    pointer(x, y) { lean.tx = x; lean.ty = y; wantX = x * 6.2; },
    nudge(by) { wantX = THREE.MathUtils.clamp(wantX + by, -5.5, 5.5); },
    challenge(rank) { hawk = null; rally.challenge(rank); },
    demo() { hawk = null; rally.demo(); },
    cheer() { cheer = 1.6; crowdWave = 0; },
    stats: () => ({ mode: rally.mode, count: rally.count, ball: { ...rally.ball }, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, points: renderer.info.render.points, ms: Math.round(slow * 10) / 10, ratio: Math.round(ratio * 100) / 100 }),
    dispose() {
      run(false);
      setArcs([], "");
      cancelAnimationFrame(waiting);
      towerSkin.uNames.value?.dispose();
      stadium.dispose();
      made.forEach((x) => x.dispose());
      renderer.dispose();
    },
  };
}
