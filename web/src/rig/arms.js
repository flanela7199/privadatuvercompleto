// Human arms for the "Dança do gato" (play('danca')): two real-looking human arms (skin, elbow,
// five fingers with phalanges and nails) pop out of the bowl's sides, clap, open up, rub the
// hands and reach a giant hand toward the camera, then pull back in. JS-only visual layer:
// it keeps its own clock (same timeline as the action, see dancaPhase in anim/actions.js),
// so it works with both the Rust and the JS rig. Body frame: +z = front, x<0 = his right.
import * as THREE from 'three';
import { dancaPhase, DANCA_DUR } from '../anim/actions.js';
import { smooth, clamp } from './geo.js';

const UPPER = 0.42, FORE = 0.39, HAND = 1.45;                       // human scale next to the big toilet
const SHOULDER = (s) => new THREE.Vector3(s * 0.38, 0.6, 0.12);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const _y = V(0, 1, 0), _a = V(0, 0, 0), _b = V(0, 0, 0), _c = V(0, 0, 0), _m = new THREE.Matrix4();

function lathe(profile, mat) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 18);
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function ball(r, mat) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), mat);
  m.castShadow = true;
  return m;
}

/** finger: chain of joints (rotate .x to curl toward the palm, +z) */
function finger(parent, mats, lens, r, nail = true) {
  const joints = [];
  let p = parent;
  lens.forEach((len, i) => {
    const j = new THREE.Group();
    if (i > 0) j.position.y = lens[i - 1];
    p.add(j);
    const seg = new THREE.Mesh(new THREE.CapsuleGeometry(r * (1 - i * 0.08), len, 4, 10), mats.skin);
    seg.position.y = len / 2; seg.castShadow = true;
    j.add(seg);
    joints.push(j);
    p = j;
  });
  if (nail) {
    const n = new THREE.Mesh(new THREE.SphereGeometry(r * 0.85, 10, 8), mats.nail);
    n.scale.set(0.95, 1.3, 0.35);
    n.position.set(0, lens.at(-1) * 0.62, -r * 0.62);
    p.add(n);
  }
  return joints;
}

class Arm {
  constructor(parent, s, mats) {
    this.s = s;
    this.root = new THREE.Group();
    this.root.name = s < 0 ? 'arm_R' : 'arm_L';
    this.root.position.copy(SHOULDER(s));
    parent.add(this.root);
    this.root.add(ball(0.075, mats.skin));                                   // shoulder lump
    this.upper = lathe([[0.001, 0], [0.066, 0.006], [0.074, 0.12], [0.068, 0.23], [0.055, 0.35], [0.052, UPPER], [0.001, UPPER]], mats.skin);
    this.fore = lathe([[0.001, 0], [0.054, 0.005], [0.06, 0.09], [0.049, 0.22], [0.037, FORE], [0.001, FORE]], mats.skin);
    this.elbow = ball(0.054, mats.skin);
    this.root.add(this.upper, this.fore, this.elbow);
    // hand: wrist at the origin, fingers +y, palm faces +z, thumb on the +x side times ts
    const ts = s;
    this.hand = new THREE.Group();
    this.root.add(this.hand);
    this.hand.add(ball(0.031, mats.skin));
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.05, 18, 14), mats.skin);
    palm.scale.set(0.9, 1.0, 0.34); palm.position.y = 0.052; palm.castShadow = true;
    this.hand.add(palm);
    const F = [[0.031, [0.046, 0.027, 0.021], 0.0098], [0.011, [0.051, 0.031, 0.022], 0.01],
      [-0.01, [0.048, 0.029, 0.021], 0.0095], [-0.029, [0.037, 0.022, 0.018], 0.0085]];
    this.fingers = F.map(([x, lens, r], i) => {
      const base = new THREE.Group();
      base.position.set(x * ts, 0.094 - Math.abs(x) * 0.35, 0);
      const fan = -x * ts * 1.6;                                              // slight fan
      base.rotation.z = fan;
      this.hand.add(base);
      return { base, fan, joints: finger(base, mats, lens, r), i };
    });
    const tb = new THREE.Group();
    tb.position.set(0.036 * ts, 0.022, 0.008);
    tb.rotation.set(0.5, 0, -0.85 * ts);
    this.hand.add(tb);
    this.thumb = finger(tb, mats, [0.034, 0.03, 0.024], 0.0125);
    this.root.scale.setScalar(0.001);
  }

  /** wrist target W (body frame), fingers dir F, palm normal N, curl 0..1, hand scale k, spread */
  pose(W, F, N, curl, k, spread, grow) {
    const s = this.s, S = this.root.position;
    const T = _a.copy(W).sub(S);                                  // shoulder-relative
    let d = T.length();
    const dir = T.clone().normalize();
    d = clamp(d, 0.12, UPPER + FORE - 0.002);
    const x = (UPPER * UPPER - FORE * FORE + d * d) / (2 * d), h = Math.sqrt(Math.max(0, UPPER * UPPER - x * x));
    const pole = V(s, -1, -0.6).normalize();
    pole.addScaledVector(dir, -pole.dot(dir)).normalize();          // elbow out, down and back
    const E = dir.clone().multiplyScalar(x).addScaledVector(pole, h);
    const Wr = dir.clone().multiplyScalar(d);
    this.upper.position.set(0, 0, 0);
    this.upper.quaternion.setFromUnitVectors(_y, _b.copy(E).normalize());
    this.fore.position.copy(E);
    this.fore.quaternion.setFromUnitVectors(_y, _b.copy(Wr).sub(E).normalize());
    this.elbow.position.copy(E);
    this.hand.position.copy(Wr);
    // hand frame: y = fingers, z = palm normal, x = y × z
    const yv = _b.copy(F).normalize(), xv = _c.copy(yv).cross(N).normalize(), zv = V(0, 0, 0).crossVectors(xv, yv);
    this.hand.quaternion.setFromRotationMatrix(_m.makeBasis(xv, yv, zv));
    this.hand.scale.setScalar(k * HAND);
    for (const f of this.fingers) {
      f.base.rotation.x = curl * 0.5;
      f.base.rotation.z = f.fan * (1 + 1.5 * spread);
      f.joints.forEach((j, i) => { if (i > 0) j.rotation.x = curl * (1.0 + 0.25 * i); });
    }
    this.thumb.forEach((j, i) => { if (i > 0) j.rotation.x = curl * 0.6; });
    this.root.scale.setScalar(Math.max(0.001, grow));
  }
}

export class HumanArms {
  constructor(body) {
    this.body = body;
    this.mats = {
      skin: new THREE.MeshPhysicalMaterial({ color: '#d9a07f', roughness: 0.58, sheen: 0.4, sheenColor: new THREE.Color('#ff8f7a'), sheenRoughness: 0.6 }),
      nail: new THREE.MeshPhysicalMaterial({ color: '#f2cfc4', roughness: 0.25, clearcoat: 0.6 }),
    };
    this.arms = [new Arm(body, -1, this.mats), new Arm(body, 1, this.mats)];
    this.t = DANCA_DUR;
    this.visible(false);
  }
  visible(v) { for (const a of this.arms) a.root.visible = v; }
  start() { this.t = 0; this.visible(true); }
  get active() { return this.t < DANCA_DUR; }

  update(dt) {
    if (this.t >= DANCA_DUR) return;
    this.t = Math.min(DANCA_DUR, this.t + dt);
    const t = this.t;
    if (t >= DANCA_DUR) { this.visible(false); return; }
    const { open, near, hunch, reach } = dancaPhase(t);
    // pop out with an overshoot, pull back in at the end
    const u = clamp(t / 0.22, 0, 1);
    const grow = (u < 1 ? 1 - Math.cos(u * Math.PI * 0.5) ** 2 + Math.sin(u * Math.PI) * 0.25 : 1) * (1 - smooth(6.55, 6.88, t));
    const clapping = 1 - smooth(2.5, 2.75, t);
    const gap = 0.14 * smooth(0, 0.11, near) * clapping;
    const rub = Math.sin(t * Math.PI * 2 * 5);
    const wob = (k) => 0.008 * Math.sin(t * 13 + k);                // tosco: a little shaky
    for (const a of this.arms) {
      const s = a.s;
      // chest: clapping (palms face each other, fingers up) -> rubbing (fingers forward)
      const W = V(s * (0.05 + gap) + wob(s), 0.74 + wob(2 * s), 0.78);
      const Wrub = V(s * 0.055, 0.66 + s * 0.03 * rub, 0.74 + s * 0.016 * rub);
      W.lerp(Wrub, hunch);
      const F = V(0, 1, 0.25).lerp(V(0, 0.55, 1), hunch);
      const N = V(-s, 0, 0);
      let curl = 0.08 + 0.25 * hunch, k = 1, spread = 0;
      // arms open wide, palms up/forward, fingers spread
      W.lerp(V(s * 0.82, 1.1, 0.4), open);
      F.lerp(V(s * 0.6, 1, 0.15), open);
      N.lerp(V(0, 0.45, 1), open);
      spread = open;
      curl *= 1 - open * 0.6;
      // his right hand reaches for the camera: huge hand hanging down
      if (s < 0 && reach > 0) {
        // arm stretched forward, the hand droops: fingers point down, palm to the camera
        W.lerp(V(-0.18, 0.98, 1.1), reach);
        F.lerp(V(0.05, -1, 0.35), reach);
        N.lerp(V(0, 0.35, 1), reach);
        curl = curl * (1 - reach) + 0.28 * reach;
        spread = Math.max(spread, reach);
        k = 1 + 0.6 * reach;
      }
      a.pose(W, F, N.normalize(), curl, k, spread, grow);
    }
  }

  dispose() {
    for (const a of this.arms) {
      a.root.removeFromParent();
      a.root.traverse((o) => o.geometry?.dispose());
    }
    this.mats.skin.dispose(); this.mats.nail.dispose();
  }
}
