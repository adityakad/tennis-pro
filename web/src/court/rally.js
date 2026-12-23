/*
 * The ball. Plain numbers and no graphics, so scripts/check-rally.mjs can test it.
 *
 * Metres and seconds. x runs across the court, y is up, z runs along it: the net is at 0, you stand
 * at +z and the opponent at -z.
 */
export const COURT = { halfLength: 11.885, singles: 4.115, doubles: 5.485, service: 6.4, net: 0.914 };
export const BALL_RADIUS = 0.033;

/** How much speed a bounce keeps, upwards and forwards. Clay sits up and slows; grass stays low and skids. */
export const BOUNCE = {
  Clay: { up: 0.84, along: 0.66 },
  Hard: { up: 0.77, along: 0.76 },
  Grass: { up: 0.64, along: 0.86 },
};

const GRAVITY = 9.8;
const REACH = 1.35; // how far from the middle of your racket you can still hit it
const YOUR_LINE = 12.4;
const HIT_HEIGHT = 0.55;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** Works out one shot: over the net, down on `to`, up again, and on to the far player's line. */
export function planShot({ from, to, speed, surface, hitZ }) {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  let down = Math.hypot(dx, dz) / speed;
  let lift;
  for (;;) {
    lift = (GRAVITY * down * down * 0.5 - from.y) / down;
    const atNet = (down * -from.z) / dz;
    const height = from.y + lift * atNet - 0.5 * GRAVITY * atNet * atNet;
    if (height > COURT.net + 0.25) break;
    down *= 1.05; // too flat to clear the net, so float it a little more
  }

  const { up, along } = BOUNCE[surface];
  const rise = (GRAVITY * down - lift) * up;
  const vx = (dx / down) * along;
  const vz = (dz / down) * along;
  const comesDown = (rise + Math.sqrt(Math.max(0, rise * rise - 2 * GRAVITY * HIT_HEIGHT))) / GRAVITY;
  const reachesLine = (hitZ - to.z) / vz;
  const after = Math.min(comesDown, reachesLine);

  return {
    bounceAt: down,
    arriveAt: down + after,
    bounce: { x: to.x, z: to.z },
    /** Where the ball is t seconds after it was hit. */
    at(t) {
      if (t < down) {
        return { x: from.x + (dx * t) / down, y: Math.max(0, from.y + lift * t - 0.5 * GRAVITY * t * t), z: from.z + (dz * t) / down };
      }
      const s = t - down;
      return { x: to.x + vx * s, y: Math.max(0, rise * s - 0.5 * GRAVITY * s * s), z: to.z + vz * s };
    },
  };
}

/** Millimetres between the ball's edge and the outside of the nearest singles line. Negative means it missed. */
export function lineCall({ x, z }) {
  const side = COURT.singles - (Math.abs(x) - BALL_RADIUS);
  const back = COURT.halfLength - (Math.abs(z) - BALL_RADIUS);
  return Math.round(Math.min(side, back) * 1000);
}

/** How hard an opponent is, from their ranking: the better they are, the faster and longer they play. */
export function difficulty(rank) {
  const level = clamp((10 - rank) / 9, 0, 1);
  return { returns: 2 + Math.round(level * 6), speed: 15 + level * 10, spread: 1.7 + level * 1.9 };
}

/**
 * One rally at a time. Call update(dt, yourX) every frame, then read ball, near and far.
 * `on` hears about: hit {side}, bounce {x, z, mm}, winner {mm}, miss {}.
 */
export class Rally {
  constructor({ surface = "Clay", on = () => {}, random = Math.random } = {}) {
    Object.assign(this, { surface, on, random });
    this.ball = { x: 0, y: 1, z: -11 };
    this.near = 0;
    this.far = 0;
    this.demo();
  }

  /** Both players return everything, for ever. */
  demo() {
    this.mode = "demo";
    this.rules = { returns: Infinity, speed: 15, spread: 2.4 };
    this.begin(0.4);
  }

  /** You against one opponent. */
  challenge(rank) {
    this.mode = "play";
    this.rules = difficulty(rank);
    this.begin(1.1);
  }

  begin(wait) {
    this.count = 0;
    this.shot = null;
    this.over = false;
    this.wait = wait;
    this.far = 0;
    this.ball = { x: 0.4, y: 1.1, z: -COURT.halfLength };
  }

  shoot(side, to, speed) {
    this.shot = { side, t: 0, bounced: false, ...planShot({ from: { ...this.ball }, to, speed, surface: this.surface, hitZ: side === "far" ? YOUR_LINE : -YOUR_LINE }) };
    this.on("hit", { side, count: this.count });
  }

  /** The opponent aims somewhere on your side. */
  aimAtYou() {
    const { spread, speed } = this.rules;
    this.shoot("far", { x: (this.random() * 2 - 1) * spread, z: 6.2 + this.random() * 3.6 }, speed);
  }

  /** Your shot goes where you caught it: ball right of the racket's middle, shot to the right. */
  returnFrom(yourX) {
    this.count += 1;
    const last = this.count >= this.rules.returns;
    const lean = clamp((this.ball.x - yourX) / REACH, -1, 1);
    let x = this.mode === "demo" ? (this.random() * 2 - 1) * 2.6 : clamp(lean * 3.4 + yourX * 0.3, -3.6, 3.6);
    if (last) x = Math.sign(x || 1) * (COURT.singles - 0.02 - this.random() * 0.16); // the winner paints the line
    this.shoot("near", { x, z: -(6.8 + this.random() * 3.2) }, this.rules.speed * (last ? 1.25 : 1.02));
    this.shot.winner = last;
  }

  update(dt, yourX = 0) {
    if (this.over) { if (this.shot) this.fly(dt); return; }
    if (!this.shot) {
      this.wait -= dt;
      this.ball.y = 1.1 + Math.abs(Math.sin(this.wait * 5)) * 0.25;
      if (this.wait <= 0) this.aimAtYou();
      return;
    }

    const { shot } = this;
    const early = 1 - Math.exp(-dt * 5);
    const end = shot.at(shot.arriveAt);
    if (shot.side === "near" && !shot.winner) this.far += (end.x - this.far) * early;
    if (shot.winner) this.far += (end.x * 0.55 - this.far) * early; // lunges, but can't get there
    if (this.mode === "demo" && shot.side === "far") this.near += (end.x - this.near) * early;
    if (this.mode === "play") this.near = yourX;

    this.fly(dt);
    if (shot.t < shot.arriveAt) return;

    if (shot.side === "near") {
      if (!shot.winner) this.aimAtYou();
      else { this.over = true; this.on("winner", { mm: lineCall(shot.bounce) }); }
    } else if (this.mode === "demo" || Math.abs(this.ball.x - yourX) <= REACH) {
      this.returnFrom(yourX);
    } else {
      this.over = true;
      this.on("miss", {});
    }
  }

  fly(dt) {
    const { shot } = this;
    shot.t += dt;
    this.ball = shot.at(shot.t);
    if (!shot.bounced && shot.t >= shot.bounceAt) {
      shot.bounced = true;
      this.on("bounce", { ...shot.bounce, mm: lineCall(shot.bounce), winner: Boolean(shot.winner), side: shot.side });
    }
  }
}
