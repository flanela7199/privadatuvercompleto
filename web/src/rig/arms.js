// Arms for the dances (play('danca') ...): two EXTREMELY strong porcelain arms (bodybuilder
// deltoids, biceps, forearms, five-finger hands with nails) pop out of the bowl's sides, dance and
// pull back in. JS-only visual layer with its own clock (same timeline as the action in
// anim/actions.js), so it works with both the Rust and the JS rig.
// Body frame: +z = front (camera), +x = screen right, x<0 = his right.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { dancaPhase, DANCA_DUR, jamalPhase, JAMAL_DUR } from '../anim/actions.js';
import { smooth, clamp } from './geo.js';

const UPPER = 0.46, FORE = 0.43, HAND = 1.75, MAX_STRETCH = 1.4;   // past full reach the arm stretches (cartoon)
const SHOULDER = (s) => new THREE.Vector3(s * 0.4, 0.6, 0.1);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const _y = V(0, 1, 0), _b = V(0, 0, 0), _c = V(0, 0, 0), _m = new THREE.Matrix4();

function mk(geo, mat, parent) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true; m.receiveShadow = true;
  parent?.add(m);
  return m;
}
const lathe = (profile, mat) => mk(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 22), mat);
const ball = (r, mat, parent) => mk(new THREE.SphereGeometry(r, 20, 14), mat, parent);

/** finger: chain of joints (rotate .x to curl toward the palm, +z) */
function finger(parent, mats, lens, r) {
  const joints = [];
  let p = parent;
  lens.forEach((len, i) => {
    const j = new THREE.Group();
    if (i > 0) j.position.y = lens[i - 1];
    p.add(j);
    const seg = mk(new THREE.CapsuleGeometry(r * (1 - i * 0.08), len, 4, 10), mats.skin, j);
    seg.position.y = len / 2;
    joints.push(j);
    p = j;
  });
  const n = mk(new THREE.SphereGeometry(r * 0.85, 10, 8), mats.nail, p);
  n.scale.set(0.95, 1.3, 0.35);
  n.position.set(0, lens.at(-1) * 0.62, -r * 0.62);
  return joints;
}

class Arm {
  constructor(parent, s, mats) {
    this.s = s;
    this.root = new THREE.Group();
    this.root.name = s < 0 ? 'arm_R' : 'arm_L';
    this.root.position.copy(SHOULDER(s));
    parent.add(this.root);
    // huge deltoid + a trap lump toward the tank
    const delt = ball(0.135, mats.skin, this.root); delt.scale.set(1, 0.9, 1.05);
    const trap = ball(0.09, mats.skin, this.root); trap.position.set(-s * 0.09, 0.07, -0.03); trap.scale.set(1.3, 0.7, 1);
    // upper arm: lathe + biceps / triceps bellies that flex
    this.upper = new THREE.Group();
    this.upper.add(lathe([[0.001, 0], [0.1, 0.01], [0.118, 0.12], [0.112, 0.25], [0.09, 0.37], [0.078, UPPER], [0.001, UPPER]], mats.skin));
    this.bicep = ball(0.085, mats.skin, this.upper); this.bicep.position.set(0, 0.24, 0.07); this.bicep.scale.set(1, 1.6, 1);
    const tri = ball(0.08, mats.skin, this.upper); tri.position.set(0, 0.2, -0.06); tri.scale.set(1.05, 1.8, 0.9);
    // forearm: thick near the elbow, tapering to the wrist
    this.fore = new THREE.Group();
    this.fore.add(lathe([[0.001, 0], [0.085, 0.005], [0.105, 0.09], [0.096, 0.17], [0.07, 0.31], [0.05, FORE], [0.001, FORE]], mats.skin));
    const brach = ball(0.07, mats.skin, this.fore); brach.position.set(s * 0.04, 0.1, 0.02); brach.scale.set(1, 2.0, 1);
    this.elbow = ball(0.083, mats.skin);
    this.root.add(this.upper, this.fore, this.elbow);
    // hand: wrist at the origin, fingers +y, palm faces +z, thumb on the x side ts
    const ts = -s;                                                 // palms forward + fingers up: thumbs point inward
    this.hand = new THREE.Group();
    this.root.add(this.hand);
    ball(0.031, mats.skin, this.hand);
    const palm = mk(new RoundedBoxGeometry(0.084, 0.108, 0.034, 5, 0.016), mats.skin, this.hand);
    palm.position.y = 0.052;
    const heel = ball(0.03, mats.skin, this.hand);                  // thumb muscle (web)
    heel.scale.set(1, 1.25, 0.62); heel.position.set(0.03 * ts, 0.034, 0.006);
    const F = [[0.031, [0.046, 0.027, 0.021], 0.0105], [0.011, [0.051, 0.031, 0.022], 0.0108],
      [-0.01, [0.048, 0.029, 0.021], 0.0102], [-0.029, [0.037, 0.022, 0.018], 0.0092]];
    this.fingers = F.map(([x, lens, r], i) => {
      const base = new THREE.Group();
      base.position.set(x * ts, 0.094 - Math.abs(x) * 0.35, 0);
      const fan = -x * ts * 1.6;
      base.rotation.z = fan;
      this.hand.add(base);
      return { base, fan, joints: finger(base, mats, lens, r), i };
    });
    const tb = new THREE.Group();
    tb.position.set(0.036 * ts, 0.022, 0.008);
    tb.rotation.set(0.5, 0, -0.85 * ts);
    this.hand.add(tb);
    this.tb = tb; this.ts = ts;
    this.thumb = finger(tb, mats, [0.034, 0.03, 0.024], 0.0135);
    this.root.scale.setScalar(0.001);
  }

  /**
   * p = { W wrist target (body frame), F fingers dir, N palm normal, curl 0..1, k hand scale, spread 0..1,
   *       pole (elbow direction hint, default out/down/back), flex (biceps pump 0..1), thumbOut (0..1 thumb square to the hand) }
   */
  pose(p, grow) {
    const s = this.s, S = this.root.position;
    const T = p.W.clone().sub(S);
    const dist = T.length(), dir = T.clone().normalize();
    const st = clamp(dist / (UPPER + FORE - 0.002), 1, MAX_STRETCH);           // cartoon stretch
    const a = UPPER * st, b = FORE * st;
    const d = clamp(dist, 0.15, a + b - 0.002);
    const x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x));
    const pole = (p.pole ? p.pole.clone() : V(s, -1, -0.6)).normalize();
    pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const E = dir.clone().multiplyScalar(x).addScaledVector(pole, h);
    const Wr = dir.clone().multiplyScalar(d);
    this.upper.quaternion.setFromUnitVectors(_y, _b.copy(E).normalize());
    this.upper.scale.set(1, st, 1);
    this.fore.position.copy(E);
    this.fore.quaternion.setFromUnitVectors(_y, _b.copy(Wr).sub(E).normalize());
    this.fore.scale.set(1, st, 1);
    this.elbow.position.copy(E);
    // biceps pump with the elbow bend (and the flex value)
    const bend = 1 - _b.copy(E).normalize().dot(_c.copy(Wr).sub(E).normalize());   // 0 straight .. 2 folded
    const pump = 1 + 0.35 * clamp(bend, 0, 1.4) + 0.4 * (p.flex || 0);
    this.bicep.scale.set(pump, 1.6, pump);
    this.hand.position.copy(Wr);
    const yv = _b.copy(p.F).normalize(), xv = _c.copy(yv).cross(p.N).normalize(), zv = V(0, 0, 0).crossVectors(xv, yv);
    this.hand.quaternion.setFromRotationMatrix(_m.makeBasis(xv, yv, zv));
    this.hand.scale.setScalar((p.k ?? 1) * HAND);
    const curl = p.curl ?? 0.1, spread = p.spread ?? 0;
    for (const f of this.fingers) {
      f.base.rotation.x = curl * 0.95;
      f.base.rotation.z = f.fan * (1 + 1.5 * spread);
      f.joints.forEach((j, i) => { if (i > 0) j.rotation.x = curl * (1.0 + 0.25 * i); });
    }
    const out = p.thumbOut || 0, tc = Math.min(curl, 0.5) * 0.6;
    this.tb.rotation.set(0.5 * (1 - out), 0, -(0.85 + 0.6 * out) * this.ts);
    this.tb.scale.setScalar(1 + 0.45 * out);
    this.thumb.forEach((j, i) => { if (i > 0) j.rotation.x = tc; });
    this.root.scale.setScalar(Math.max(0.001, grow));
  }
}

/** pop out with an overshoot in the first 0.22 s, pull back in over the last 0.33 s */
const growAt = (t, dur) => {
  const u = clamp(t / 0.22, 0, 1);
  return (u < 1 ? 1 - Math.cos(u * Math.PI * 0.5) ** 2 + Math.sin(u * Math.PI) * 0.25 : 1) * (1 - smooth(dur - 0.35, dur - 0.02, t));
};

/** per dance: duration and pose(t, s) -> pose params of the arm on side s */
export const ARM_DANCES = {
  danca: {
    dur: DANCA_DUR,
    pose(t, s) {
      const { open, near, hunch, reach } = dancaPhase(t);
      const gap = 0.16 * smooth(0, 0.11, near) * (1 - smooth(2.5, 2.75, t));
      const wob = (k) => 0.008 * Math.sin(t * 13 + k);
      // chest: clapping (palms face each other, fingers up)
      const W = V(s * (0.075 + gap) + wob(s), 0.78 + wob(2 * s), 0.8);
      const F = V(0, 1, 0.25), N = V(-s, 0, 0), pole = V(s, -1, -0.6);
      let curl = 0.08, k = 1, spread = 0, flex = open, thumbOut = 0;
      // hunched (frames 3.0-5.0 s): right fist rubs the nose with the thumb up, left fist at the belly;
      // then both fists meet at the chest
      const meet = smooth(4.4, 4.75, t), rub = Math.sin(t * Math.PI * 2 * 4) * (1 - meet);
      const fist = s < 0
        ? V(-0.1 + 0.03 * rub, 1.02 + 0.025 * rub, 0.66).lerp(V(-0.13, 0.8, 0.82), meet)
        : V(0.14, 0.66, 0.76).lerp(V(0.13, 0.78, 0.8), meet);
      W.lerp(fist, hunch);
      F.lerp(V(-s, 0.1, 0.25), hunch);
      N.lerp(V(0, 0, -1), hunch);
      curl += 1.35 * hunch;
      // arms open wide, palms to the camera, fingers spread, biceps flexed
      W.lerp(V(s * 0.9, 1.15, 0.4), open);
      F.lerp(V(s * 0.6, 1, 0.15), open);
      N.lerp(V(0, 0.45, 1), open);
      spread = open;
      curl *= 1 - open * 0.6;
      if (reach > 0) {
        const push = smooth(5.3, 7.0, t);                             // keeps coming closer
        if (s < 0) {
          // final (frames 5.3-6.9 s): right arm straight at the camera, back of a huge hand,
          // fingers together pointing at the floor, thumb out level to the screen right
          W.lerp(V(-0.38, 1.14, 0.82 + 0.14 * push), reach);
          F.lerp(V(-0.06, -1, 0.18), reach);
          N.lerp(V(0, -0.15, -1), reach);
          curl = curl * (1 - reach) + 0.05 * reach;
          spread = -0.6 * reach;
          k = 1 + (0.75 + 0.3 * push) * reach;
          thumbOut = reach;
        } else {
          // left forearm folded across the chest
          W.lerp(V(0.02, 0.74, 0.74), reach);
          curl = curl * (1 - reach) + 0.7 * reach;
        }
        flex = Math.max(flex, reach);
      }
      return { W, F, N: N.normalize(), curl, k, spread, pole, flex, thumbOut };
    },
  },
};

ARM_DANCES.jamal = {
  dur: JAMAL_DUR,
  pose(t, s) {
    const { m, bounce, env } = jamalPhase(t);
    // w: 1 = this arm crosses the face, 0 = it swings low and open; chest: hands pass in front between steps
    const on = m * s, w = smooth(-0.5, 0.5, on), chest = 1 - smooth(0.1, 0.75, Math.abs(m));
    const W = V(s * 0.8, 0.42 + 0.16 * bounce, 0.35).lerp(V(-s * 0.14, 1.06 + 0.07 * bounce, 0.7), w);
    const F = V(s * 0.8, -0.5, 0.25).lerp(V(-s, 0.5, 0.15), w);
    const N = V(0, -0.5, -1).lerp(V(0, -0.45, -1), w);
    const pole = V(s * 0.6, 0.2, -1).lerp(V(s, 0.35, 0.5), w);
    W.lerp(V(s * 0.14, 0.82, 0.8), chest * 0.85);
    F.lerp(V(-s * 0.6, 0.5, 0.5), chest * 0.8);
    return { W, F, N, pole, curl: 0.2 + 0.5 * chest, k: 1, spread: 0.3 * (1 - w), flex: env * (0.4 + 0.6 * w) };
  },
};

export class HumanArms {
  constructor(body, porcelain) {
    this.body = body;
    this.own = [];
    const own = (m) => { this.own.push(m); return m; };
    this.mats = {
      skin: porcelain || own(new THREE.MeshPhysicalMaterial({ color: '#f7f5f0', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 })),
      nail: own(new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, clearcoat: 1 })),
    };
    this.arms = [new Arm(body, -1, this.mats), new Arm(body, 1, this.mats)];
    this.dance = null;
    this.visible(false);
  }
  visible(v) { for (const a of this.arms) a.root.visible = v; }
  /** name: a key of ARM_DANCES */
  start(name) {
    this.dance = ARM_DANCES[name] || null;
    this.t = 0;
    this.visible(!!this.dance);
  }
  get active() { return !!this.dance; }

  update(dt) {
    const D = this.dance;
    if (!D) return;
    this.t += dt;
    if (this.t >= D.dur) { this.dance = null; this.visible(false); return; }
    const grow = growAt(this.t, D.dur);
    for (const a of this.arms) a.pose(D.pose(this.t, a.s), grow);
  }

  dispose() {
    for (const a of this.arms) {
      a.root.removeFromParent();
      a.root.traverse((o) => o.geometry?.dispose());
    }
    for (const m of this.own) m.dispose();
  }
}
