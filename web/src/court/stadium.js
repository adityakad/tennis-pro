/* Builds the things that stand still: ground, sky, stands, crowd, net and floodlights. */
import * as glsl from "./shaders";

const CORNER = 5; // higher is squarer

const STEPS = 1440;

/** A point on the rounded rectangle around the court. `turn` goes from 0 to 1, `grow` moves it outwards. */
function outline(turn, grow = 0) {
  const k = Math.floor(turn * STEPS);
  const [x1, z1] = corner(k / STEPS, grow);
  const [x2, z2] = corner((k + 1) / STEPS, grow);
  const part = turn * STEPS - k;
  return [x1 + (x2 - x1) * part, z1 + (z2 - z1) * part];
}

function corner(turn, grow) {
  const a = turn * Math.PI * 2;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const bend = 2 / CORNER;
  return [Math.sign(c) * Math.abs(c) ** bend * (12.6 + grow), Math.sign(s) * Math.abs(s) ** bend * (20.5 + grow)];
}

/** The same turns, but spaced evenly along the way round. */
function evenTurns(count, grow) {
  const lengths = [0];
  let [px, pz] = corner(0, grow);
  for (let i = 1; i <= STEPS; i++) {
    const [x, z] = corner(i / STEPS, grow);
    lengths.push(lengths[i - 1] + Math.hypot(x - px, z - pz));
    [px, pz] = [x, z];
  }
  const turns = [];
  for (let i = 0, k = 0; i < count; i++) {
    const want = (lengths[STEPS] * i) / count;
    while (lengths[k + 1] < want) k++;
    turns.push((k + (want - lengths[k]) / (lengths[k + 1] - lengths[k] || 1)) / STEPS);
  }
  return { turns, length: lengths[STEPS] };
}

/** A band that runs all the way round, from one height and distance to another. */
function ring(THREE, from, to, repeat = 1, segments = 160) {
  const { turns } = evenTurns(segments, from.grow);
  const position = [];
  const uv = [];
  const index = [];
  for (let i = 0; i <= segments; i++) {
    const turn = turns[i % segments];
    const [x1, z1] = outline(turn, from.grow);
    const [x2, z2] = outline(turn, to.grow);
    position.push(x1, from.y, z1, x2, to.y, z2);
    uv.push((i / segments) * repeat, 0, (i / segments) * repeat, 1);
    if (i < segments) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

function textTexture(THREE, words, { width, height, size, ink, paper, gap = 90 }) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const x = c.getContext("2d");
  if (paper) { x.fillStyle = paper; x.fillRect(0, 0, width, height); }
  x.fillStyle = ink;
  x.font = `800 ${size}px Anybody, "Arial Narrow", sans-serif`;
  x.textBaseline = "middle";
  const total = words.reduce((n, w) => n + x.measureText(w).width + gap, 0);
  let at = (width - total) / 2 + gap / 2;
  words.forEach((w) => { x.fillText(w, at, height * 0.54); at += x.measureText(w).width + gap; });
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

export function buildStadium(THREE, scene, { small }) {
  const made = [];
  const keep = (x) => { made.push(x); return x; };
  const add = (geometry, material, set) => {
    const mesh = new THREE.Mesh(keep(geometry), keep(material));
    set?.(mesh);
    scene.add(mesh);
    return mesh;
  };
  const color = () => ({ value: new THREE.Color() });
  const number = (value = 0) => ({ value });

  const ground = {
    uCourtA: color(), uCourtB: color(), uAroundA: color(), uAroundB: color(), uHazeA: color(), uHazeB: color(), uLightA: color(), uLightB: color(),
    uKindA: number(), uKindB: number(), uNightA: number(), uNightB: number(), uShadeA: number(), uShadeB: number(), uTime: number(), uHawk: number(),
    uSunA: { value: new THREE.Vector2() }, uSunB: { value: new THREE.Vector2() }, uWaveAt: { value: new THREE.Vector2() }, uWave: number(200),
    uMarks: { value: Array.from({ length: 14 }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uBall: { value: new THREE.Vector3() }, uRackets: { value: new THREE.Vector4() },
  };
  add(new THREE.PlaneGeometry(120, 120).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: ground, vertexShader: glsl.groundVertex, fragmentShader: glsl.groundFragment }));

  const sky = { uSky: color(), uHorizon: color(), uLight: color(), uSun: { value: new THREE.Vector3() }, uNight: number(), uTime: ground.uTime, uHawk: ground.uHawk };
  add(new THREE.SphereGeometry(150, 32, 20), new THREE.ShaderMaterial({ uniforms: sky, vertexShader: glsl.groundVertex, fragmentShader: glsl.skyFragment, side: THREE.BackSide, depthWrite: false }));

  // two tiers of seats with a wall below and an electronic board between them
  const stand = keep(new THREE.MeshBasicMaterial());
  const step = keep(new THREE.MeshBasicMaterial());
  add(ring(THREE, { grow: 0, y: 1.25 }, { grow: 8.4, y: 5.6 }), stand);
  add(ring(THREE, { grow: 8.4, y: 5.6 }, { grow: 8.7, y: 7.0 }), step);
  add(ring(THREE, { grow: 8.7, y: 7.0 }, { grow: 17.5, y: 13.4 }), stand);
  add(ring(THREE, { grow: 17.5, y: 13.4 }, { grow: 17.6, y: 14.4 }), step);

  const wall = keep(new THREE.MeshBasicMaterial({ map: keep(textTexture(THREE, ["TENNIS PRO", "ATP", "TENNIS PRO", "WTA"], { width: 2048, height: 96, size: 54, ink: "#ffffff" })), transparent: true }));
  const wallBack = keep(new THREE.MeshBasicMaterial());
  const wallShape = keep(ring(THREE, { grow: 0, y: 0 }, { grow: 0, y: 1.25 }, 6));
  scene.add(new THREE.Mesh(wallShape, wallBack));
  const letters = new THREE.Mesh(wallShape, wall);
  letters.scale.set(0.998, 1, 0.998);
  scene.add(letters);

  const board = keep(new THREE.MeshBasicMaterial({ color: "#ffffff" }));
  const boardShape = keep(ring(THREE, { grow: 8.36, y: 5.75 }, { grow: 8.5, y: 6.75 }, 4));
  const boardMesh = new THREE.Mesh(boardShape, board);
  scene.add(boardMesh);
  let boardWords = null;
  const setBoard = (words) => {
    boardWords?.dispose();
    boardWords = textTexture(THREE, words, { width: 2048, height: 64, size: 44, ink: "#e4f63c", paper: "#07110f" });
    board.map = boardWords;
    board.needsUpdate = true;
  };
  setBoard(["TENNIS PRO", "TENNIS PRO", "TENNIS PRO"]);

  // the crowd
  const seats = [];
  const seeds = [];
  const spacing = small ? 0.95 : 0.62;
  for (const [rows, grow, y, dy, dg] of [[12, 0.7, 1.75, 0.36, 0.69], [12, 9.3, 7.7, 0.5, 0.7]]) {
    for (let r = 0; r < rows; r++) {
      const { length } = evenTurns(1, grow + r * dg);
      const count = Math.round(length / spacing);
      const spots = evenTurns(count, grow + r * dg).turns;
      spots.forEach((turn, i) => {
        if (Math.random() < 0.07 || (i + 23) % 46 < 2) return; // empty seats and stairs
        const [x, z] = outline(turn, grow + r * dg);
        seats.push(x, y + r * dy, z);
        seeds.push(Math.random(), Math.random(), turn, Math.random());
      });
    }
  }
  const crowd = {
    uTime: ground.uTime, uHawk: ground.uHawk, uCheer: number(), uCut: number(), uWaveTurn: number(-1), uScale: number(700), uNight: number(),
    uCrowd: { value: Array.from({ length: 6 }, () => new THREE.Color()) },
  };
  const people = new THREE.BufferGeometry();
  people.setAttribute("position", new THREE.Float32BufferAttribute(seats, 3));
  people.setAttribute("aSeed", new THREE.Float32BufferAttribute(seeds, 4));
  const crowdMesh = new THREE.Points(keep(people), keep(new THREE.ShaderMaterial({ uniforms: crowd, vertexShader: glsl.crowdVertex, fragmentShader: glsl.crowdFragment, transparent: true })));
  crowdMesh.frustumCulled = false;
  scene.add(crowdMesh);

  // net and posts
  const net = { uNight: number(), uHawk: ground.uHawk };
  add(new THREE.PlaneGeometry(12.8, 1.2).translate(0, 0.6, 0), new THREE.ShaderMaterial({ uniforms: net, vertexShader: glsl.groundVertex, fragmentShader: glsl.netFragment, transparent: true, side: THREE.DoubleSide }), (m) => { m.renderOrder = 2; });
  const post = keep(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 10));
  const steel = keep(new THREE.MeshLambertMaterial({ color: "#1d2b28" }));
  [-6.4, 6.4].forEach((x) => { const m = new THREE.Mesh(post, steel); m.position.set(x, 0.55, 0); scene.add(m); });

  // floodlights: a grid of lamps, a glow and a beam at each corner
  const lamp = document.createElement("canvas");
  lamp.width = lamp.height = 128;
  const l = lamp.getContext("2d");
  const halo = l.createRadialGradient(64, 64, 4, 64, 64, 64);
  halo.addColorStop(0, "rgba(235,243,255,.95)");
  halo.addColorStop(0.18, "rgba(200,222,255,.42)");
  halo.addColorStop(1, "rgba(150,190,255,0)");
  l.fillStyle = halo;
  l.fillRect(0, 0, 128, 128);
  l.fillStyle = "#fff";
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { l.beginPath(); l.arc(46 + i * 12, 52 + j * 12, 4.4, 0, 7); l.fill(); }
  const lampTexture = keep(new THREE.CanvasTexture(lamp));
  const lamps = [];
  const beams = [];
  const beamShape = keep(new THREE.CylinderGeometry(0.8, 9, 26, 24, 1, true).translate(0, -13, 0));
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], i) => {
    const sprite = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: lampTexture, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })));
    sprite.position.set(sx * 25, 20, sz * 33);
    sprite.scale.setScalar(17);
    scene.add(sprite);
    lamps.push(sprite);
    const beam = new THREE.Mesh(beamShape, keep(new THREE.ShaderMaterial({
      uniforms: { uOn: number() }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: "varying float vD; varying vec3 vN, vV; void main(){ vD = -position.y / 26.0; vN = normalize(normalMatrix * normal); vec4 v = modelViewMatrix * vec4(position,1.0); vV = -normalize(v.xyz); gl_Position = projectionMatrix * v; }",
      fragmentShader: "varying float vD; varying vec3 vN, vV; uniform float uOn; void main(){ float e = pow(abs(dot(vN, vV)), 2.0); gl_FragColor = vec4(0.62,0.75,1.0, e * (1.0 - vD) * 0.13 * uOn); }",
    })));
    beam.position.copy(sprite.position);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(-sx * 25, -20, -sz * 27).normalize());
    beam.userData.order = i;
    scene.add(beam);
    beams.push(beam);
  });

  return {
    ground, sky, crowd, net, lamps, beams, setBoard, boardMesh,
    materials: { stand, step, wallBack, steel },
    sliced: [stand, step, wallBack, wall, board],
    dispose() { boardWords?.dispose(); made.forEach((x) => x.dispose()); },
  };
}
