//! One-shot animations (port of web/src/anim/actions.js, same timings).
//! Each frame the rig resets an [`Overrides`] table; every running action writes into
//! it and may drive the FX (water jet, paper strips) directly.
use crate::paper::PaperStrip;
use crate::util::smooth;
use crate::water::WaterJet;
use glam::Vec3;
use std::f32::consts::PI;

#[derive(Clone, Copy, Debug)]
pub struct Overrides {
    pub mouth: Option<f32>,
    pub head_pitch: f32,
    pub head_yaw: f32,
    pub lift: f32,
    pub shake: f32,
    pub squash: f32,
    pub eye_scale: f32,
    pub swirl: f32,
    pub handle: f32,
    pub blink: Option<f32>,
    pub look: Option<(f32, f32)>,
    pub flip: f32,
    pub flip_lift: f32,
    pub spin: f32,
    /// sit / stand: Some(1) = hop up onto the chair (sit height -> seat height), Some(0) = down to the floor
    pub sit_to: Option<f32>,
    /// landing impact this frame (1 = a normal jump), pushes the chair he sits on
    pub impact: f32,
    /// extra body tilt: + = leans forward (toward the camera) / + = rolls to his left (dance)
    pub body_pitch: f32,
    pub body_roll: f32,
    /// sideways step of the whole body (m, + = screen right), applied directly
    pub side: f32,
}

impl Default for Overrides {
    fn default() -> Self {
        Self {
            mouth: None, head_pitch: 0.0, head_yaw: 0.0, lift: 0.0, shake: 0.0, squash: 0.0,
            eye_scale: 1.0, swirl: 0.0, handle: 0.0, blink: None, look: None, flip: 0.0,
            flip_lift: 0.0, spin: 0.0, sit_to: None, impact: 0.0, body_pitch: 0.0, body_roll: 0.0, side: 0.0,
        }
    }
}

/// What actions are allowed to touch besides the overrides.
pub struct Fx<'a> {
    pub jet: &'a mut WaterJet,
    pub paper: &'a mut PaperStrip,
    pub torn: &'a mut PaperStrip,
    pub paper_out_dir: Vec3,
    pub events: &'a mut Vec<String>,
}

impl Fx<'_> {
    fn emit(&mut self, e: &str) {
        self.events.push(e.to_string());
    }
    /// tb.tearPaper(): fallback tear (copy everything into the torn piece)
    fn tear_paper(&mut self) {
        self.torn.copy_from(self.paper);
        self.torn.fade = 1.0;
        let a = self.paper.anchor;
        self.paper.reset(a);
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Kind {
    Flush,
    Paper,
    Gargle,
    Backflip,
    Blink,
    Jump,
    No,
    Sit,
    Stand,
    /// "Dança do gato": claps, opens up grinning (x3), hunches rubbing, leans to the camera
    Danca,
    /// "Passinho do Jamal": one arm across the face, the other low, stepping side to side
    Jamal,
}

impl Kind {
    pub fn parse(name: &str) -> Option<Kind> {
        Some(match name {
            "flush" => Kind::Flush,
            "paper" => Kind::Paper,
            "gargle" => Kind::Gargle,
            "backflip" => Kind::Backflip,
            "blink" => Kind::Blink,
            "jump" => Kind::Jump,
            "no" => Kind::No,
            "sit" => Kind::Sit,
            "stand" => Kind::Stand,
            "danca" | "dance" => Kind::Danca,
            "jamal" => Kind::Jamal,
            _ => return None,
        })
    }
    pub fn duration(self) -> f32 {
        match self {
            Kind::Flush => 5.2,
            Kind::Paper => 4.4,
            Kind::Gargle => 2.2,
            Kind::Backflip => 1.55,
            Kind::Blink => 0.16,
            Kind::Jump => 1.0,
            Kind::No => 1.1,
            Kind::Sit | Kind::Stand => 0.9,
            Kind::Danca => DANCA_DUR / DANCE_SPEED,
            Kind::Jamal => JAMAL_LOOP * JAMAL_REPS / DANCE_SPEED,
        }
    }
}

#[derive(Clone, Debug)]
pub struct Action {
    pub kind: Kind,
    pub t: f32,
    flag_a: bool, // spewing / torn / whoosh
    flag_b: bool, // dripped / landed
    /// seconds the timeline was held (paper: keeps streaming while a flush gurgles / spews, max HOLD_MAX)
    hold: f32,
    /// claps already played (dance)
    beat: usize,
}
const HOLD_MAX: f32 = 3.0;

/* Dança do gato (mirror of web/src/anim/actions.js 'danca'; timings from the reference clip):
   claps at the chest / opens up grinning, three times -> hunches, "rubbing hands" -> leans to the camera. */
pub const DANCA_DUR: f32 = 7.6;
/// playback speed of both dances (1 = same tempo as the reference videos)
pub const DANCE_SPEED: f32 = 0.75;
/// the lid claps shut on each beat
pub const DANCA_CLAPS: [f32; 6] = [0.2, 0.42, 1.15, 1.38, 2.05, 2.26];
/// "arms open" windows (start, end, side)
pub const DANCA_OPEN: [(f32, f32, f32); 3] = [(0.6, 1.0, 1.0), (1.55, 1.9, -1.0), (2.35, 2.62, 1.0)];

/* Passinho do Jamal (mirror of web/src/anim/actions.js 'jamal'; timings from the reference video):
   3 long steps + 2 quick ones, then the same mirrored = one loop. */
pub const JAMAL_LOOP: f32 = 5.45;
pub const JAMAL_REPS: f32 = 2.0;
/// step start times inside the loop (the sides alternate, the first leans to the screen left)
pub const JAMAL_STEPS: [f32; 10] = [0.0, 0.6, 1.3, 1.95, 2.32, 2.62, 3.42, 4.05, 4.8, 5.12];

pub struct JamalPhase {
    pub step: usize,
    /// +1 = leaning to the screen left, -1 = screen right (smooth change of side)
    pub m: f32,
    pub bounce: f32,
    pub env: f32,
}

pub fn jamal_phase(t: f32) -> JamalPhase {
    let dur = JAMAL_LOOP * JAMAL_REPS;
    let rep = (t / JAMAL_LOOP).floor().min(JAMAL_REPS - 1.0).max(0.0);
    let u = t - rep * JAMAL_LOOP;
    let i = JAMAL_STEPS.iter().rposition(|&a| u >= a).unwrap_or(0);
    let (a, b) = (JAMAL_STEPS[i], JAMAL_STEPS.get(i + 1).copied().unwrap_or(JAMAL_LOOP));
    let side = if i % 2 == 0 { 1.0 } else { -1.0 };
    let m = side * (2.0 * smooth(-0.14, 0.14, u - a) - 1.0).max(0.0) * (1.0 - smooth(0.0, 0.14, u - b + 0.14));
    // long steps bounce twice, quick ones once
    let n = if b - a > 0.5 { 2.0 } else { 1.0 };
    let bounce = (PI * n * (u - a) / (b - a)).sin().abs();
    let env = smooth(0.0, 0.2, t) * (1.0 - smooth(dur - 0.4, dur, t));
    JamalPhase { step: rep as usize * JAMAL_STEPS.len() + i, m, bounce, env }
}

fn jamal(t: f32, o: &mut Overrides) {
    let p = jamal_phase(t);
    let (m, b) = (p.m * p.env, p.bounce * p.env);
    o.side = -0.12 * m;
    o.body_roll = 0.42 * m;
    o.spin = -0.5 * m;
    o.lift = 0.14 * b;
    o.squash = 0.09 * b - 0.1 * (p.env - b);
    o.body_pitch = 0.1 * (p.env - b);
    o.head_yaw = 0.3 * m;
    o.head_pitch = 0.12 * (p.env - 2.0 * b);
    o.mouth = Some((0.12 + 0.4 * b) * p.env);
    o.eye_scale = 1.0 + 0.1 * b;
    o.look = Some((0.0, 0.1));
}

fn bump(a: f32, b: f32, t: f32) -> f32 {
    smooth(a - 0.08, a + 0.06, t) * (1.0 - smooth(b - 0.06, b + 0.08, t))
}

fn danca(t: f32, o: &mut Overrides) {
    // 1) claps + opens (0 .. 2.7 s)
    let (mut open, mut side) = (0.0f32, 0.0f32);
    for &(a, b, s) in DANCA_OPEN.iter() {
        let k = bump(a, b, t);
        if k > open {
            open = k;
            side = s;
        }
    }
    let near = DANCA_CLAPS.iter().map(|c| (t - c).abs()).fold(f32::MAX, f32::min);
    let clap = (1.0 - smooth(0.0, 0.1, near)) * (1.0 - smooth(2.4, 2.6, t));
    let groove = 1.0 - smooth(2.6, 3.0, t);
    let lid = 0.32 * smooth(0.0, 0.11, near) * groove;
    o.mouth = Some(lid * (1.0 - open) + 0.85 * open);
    o.squash = -0.09 * clap + 0.07 * open;
    o.lift = 0.09 * open + 0.03 * (1.0 - clap) * groove;
    o.head_pitch = 0.07 * clap - 0.14 * open;
    o.head_yaw = 0.18 * side * open;
    o.body_roll = 0.16 * side * open;
    o.eye_scale = 1.0 + 0.18 * open;
    o.look = Some((0.0, 0.1 + 0.15 * open));
    // 2) hunched, rubbing the hands, eyes up at the camera (2.6 .. 5.1 s)
    let hunch = smooth(2.55, 3.0, t) * (1.0 - smooth(4.9, 5.4, t));
    if hunch > 0.0 {
        let deep = 1.0 - smooth(3.5, 3.9, t); // head deep down first, then peeks up
        let rub = (t * PI * 2.0 * 5.0).sin();
        o.mouth = Some(o.mouth.unwrap_or(0.0) * (1.0 - hunch));
        o.squash += -0.09 * hunch;
        o.head_pitch += hunch * (0.2 + 0.14 * deep);
        o.head_yaw += hunch * 0.04 * rub;
        o.body_roll += hunch * 0.09 * (t * PI * 2.0 * 2.5).sin();
        o.shake = 0.1 * hunch;
        o.body_pitch = 0.12 * hunch;
        o.look = Some((0.08 * (t * 1.7).sin() * hunch, 0.1 + 0.05 * hunch));
    }
    // 3) leans to the camera, as if reaching for it (5.0 .. 7.6 s)
    let reach = smooth(5.0, 5.7, t) * (1.0 - smooth(7.1, 7.6, t));
    if reach > 0.0 {
        o.body_pitch += 0.3 * reach;
        o.body_roll += -0.16 * reach; // leans away from the stretched arm
        o.head_pitch += -0.16 * reach;
        o.squash += 0.04 * reach;
        o.lift += 0.02 * reach;
        o.eye_scale += 0.25 * reach;
        o.mouth = Some(o.mouth.unwrap_or(0.0) * (1.0 - reach) + 0.12 * reach);
        o.look = Some((0.0, 0.05 * reach + o.look.map_or(0.0, |l| l.1) * (1.0 - reach)));
    }
}

impl Action {
    pub fn new(kind: Kind) -> Self {
        Self { kind, t: 0.0, flag_a: false, flag_b: false, hold: 0.0, beat: 0 }
    }

    pub fn start(&mut self, fx: &mut Fx) {
        match self.kind {
            Kind::Flush => fx.emit("flush"),
            Kind::Paper => fx.emit("paper"),
            Kind::Gargle => fx.emit("gargle"),
            Kind::Backflip | Kind::Jump | Kind::Sit | Kind::Stand => fx.emit("boing"),
            Kind::Blink | Kind::No | Kind::Danca | Kind::Jamal => {}
        }
    }

    pub fn finished(&self) -> bool {
        self.t >= self.kind.duration()
    }

    pub fn update(&mut self, t: f32, dt: f32, fx: &mut Fx, o: &mut Overrides) {
        match self.kind {
            Kind::Flush => {
                o.handle = if t < 0.6 { smooth(0.0, 0.18, t) } else { 1.0 - smooth(0.6, 0.9, t) };
                let gurgle = smooth(0.3, 1.2, t) * (1.0 - smooth(1.45, 1.65, t));
                fx.jet.gurgle = gurgle;
                o.swirl = 14.0 * smooth(0.3, 1.2, t) * (1.0 - smooth(3.6, 4.6, t));
                o.shake = if t < 1.65 { smooth(0.35, 1.5, t) } else { 0.25 * (1.0 - smooth(1.65, 3.3, t)) };
                o.eye_scale = 1.0 + 0.2 * smooth(0.5, 1.3, t) * (1.0 - smooth(3.5, 4.3, t));
                if t < 1.5 {
                    o.mouth = Some(gurgle * (0.05 + 0.12 * (t * 19.0).sin().abs()));
                    o.squash = -0.06 * smooth(0.9, 1.5, t);
                }
                let spew = t > 1.6 && t < 3.4;
                if (1.5..3.5).contains(&t) {
                    o.mouth = Some(1.0);
                    let surge = 0.5 + 0.5 * (((t - 1.6) * PI * 2.0) / 0.9).cos();
                    o.head_pitch = -0.26 - 0.08 * surge;
                    o.lift = 0.03 + 0.02 * surge;
                    o.squash = 0.04 * surge - 0.02;
                    fx.jet.speed = 2.9 + 0.7 * surge;
                    fx.jet.rate = 520.0 * (0.6 + 0.4 * surge) * (1.0 - smooth(2.95, 3.4, t));
                } else if (3.5..4.6).contains(&t) {
                    o.mouth = Some(0.0); // slam shut (the lip bounces)
                }
                if spew && !self.flag_a {
                    fx.emit("splash");
                }
                self.flag_a = spew;
                fx.jet.emitting = spew;
                if t > 3.45 && !self.flag_b {
                    self.flag_b = true;
                    fx.jet.drips = 1.6;
                }
                o.look = if t > 1.6 && t < 3.4 { Some((0.0, 0.6)) } else { None };
            }
            Kind::Paper => {
                // flush + paper together: the paper keeps streaming (windy phase) while he spews, so the
                // strip flies through the water (the timeline pauses; alone it looks exactly the same)
                if (fx.jet.emitting || fx.jet.gurgle > 0.05) && (1.6..2.0).contains(&t) && self.hold < HOLD_MAX {
                    self.hold += dt;
                    self.t -= dt;
                }
                if t < 2.5 {
                    fx.paper.target_len = 3.4;
                    fx.paper.feed_speed = 1.7 * smooth(0.0, 0.35, t) * (1.0 - 0.3 * smooth(1.8, 2.5, t));
                    // gentle breeze along his forward (the roll faces the camera): the paper
                    // streams out over the lid and piles on the floor in front of the bowl
                    let w = 12.0 * smooth(0.0, 0.45, t) * (1.0 - smooth(1.8, 2.5, t));
                    fx.paper.wind = fx.paper_out_dir * w;
                    fx.paper.wind.y = w * 0.2;
                } else {
                    fx.paper.wind = Vec3::ZERO;
                    fx.paper.target_len = fx.paper.length(); // stop feeding, let it settle
                    if !self.flag_a && t > 3.0 {
                        self.flag_a = true;
                        let ok = fx.paper.tear_into(fx.torn);
                        if !ok {
                            fx.tear_paper();
                        }
                        fx.emit("rip");
                    }
                }
                // the roll is on his own tank front (left, below the eye): a small turn and a
                // look down at it, then down at the paper piling in front of the bowl
                o.head_yaw = -0.05 * smooth(0.0, 0.3, t) * (1.0 - smooth(2.6, 3.2, t));
                // (while he spews, the flush decides where he looks: the jet keeps its aim)
                if !fx.jet.emitting {
                    o.look = if t < 2.6 {
                        Some((-0.12, -0.55))
                    } else if t < 3.4 {
                        Some((-0.12, -0.85))
                    } else {
                        o.look
                    };
                }
                o.mouth = if t < 2.4 { Some(0.3 + 0.15 * (t * 20.0).sin()) } else { None };
            }
            Kind::Gargle => {
                let g = smooth(0.0, 0.3, t) * (1.0 - smooth(1.8, 2.2, t));
                fx.jet.gurgle = g;
                o.mouth = Some(g * (0.1 + 0.2 * (t * 23.0).sin().abs()));
                o.head_pitch = -0.15 * g;
                o.look = Some((0.0, 0.5 * g));
                o.shake = 0.15 * g;
            }
            Kind::Backflip => {
                let (t0, t1) = (0.28, 1.12);
                if t < t0 {
                    o.squash = -0.16 * smooth(0.0, t0, t);
                    o.look = Some((0.0, -0.4));
                    return;
                }
                if t < t1 {
                    let u = (t - t0) / (t1 - t0);
                    o.flip = -PI * 2.0 * smooth(0.05, 0.95, u);
                    o.flip_lift = 0.95 * 4.0 * u * (1.0 - u);
                    o.squash = 0.06 * (u * PI).sin();
                    o.mouth = Some(0.75);
                    o.eye_scale = 1.2;
                    o.look = Some((0.0, 0.9));
                    if !self.flag_a && u > 0.2 {
                        self.flag_a = true;
                        fx.emit("whoosh");
                    }
                    return;
                }
                if !self.flag_b {
                    self.flag_b = true;
                    fx.emit("clack:9");
                    o.impact = 1.4;
                }
                o.squash = -0.14 * (1.0 - smooth(t1, 1.55, t));
                o.head_pitch = 0.15 * (1.0 - smooth(t1, 1.5, t));
            }
            Kind::Blink => o.blink = Some(((t / 0.16) * PI).sin()),
            Kind::Jump => {
                if t < 0.22 {
                    o.squash = -0.12 * smooth(0.0, 0.22, t);
                } else if t < 0.78 {
                    let u = (t - 0.22) / 0.56;
                    o.lift = 0.35 * 4.0 * u * (1.0 - u);
                    o.squash = 0.08 * (1.0 - u);
                    o.mouth = Some(0.5);
                } else {
                    if !self.flag_b {
                        self.flag_b = true;
                        o.impact = 1.0;
                    }
                    o.squash = -0.1 * (1.0 - smooth(0.78, 1.0, t));
                }
            }
            Kind::No => o.head_yaw = (t * 16.0).sin() * 0.35 * (1.0 - smooth(0.6, 1.1, t)),
            // hop up onto the chair / down to the floor: crouch, hop (the sit spring carries the base), land
            Kind::Sit | Kind::Stand => {
                if t < 0.2 {
                    o.squash = -0.1 * smooth(0.0, 0.2, t);
                    o.look = Some((0.0, -0.3));
                } else if t < 0.62 {
                    let u = (t - 0.2) / 0.42;
                    o.lift = 0.18 * 4.0 * u * (1.0 - u);
                    o.squash = 0.06 * (1.0 - u);
                    o.sit_to = Some(if self.kind == Kind::Sit { 1.0 } else { 0.0 });
                } else {
                    if !self.flag_b {
                        self.flag_b = true;
                        fx.emit("clack:4");
                        o.impact = 0.35;
                    }
                    o.squash = -0.1 * (1.0 - smooth(0.62, 0.9, t));
                }
            }
            Kind::Danca => {
                let t = t * DANCE_SPEED;
                while self.beat < DANCA_CLAPS.len() && t >= DANCA_CLAPS[self.beat] {
                    self.beat += 1;
                    fx.emit("clack:7");
                }
                danca(t, o);
            }
            Kind::Jamal => {
                let t = t * DANCE_SPEED;
                let n = jamal_phase(t).step;
                if n + 1 > self.beat {
                    self.beat = n + 1;
                    fx.emit("clack:5");
                }
                jamal(t, o);
            }
        }
    }

    pub fn end(&mut self, fx: &mut Fx) {
        match self.kind {
            Kind::Flush => {
                fx.jet.emitting = false;
                fx.jet.gurgle = 0.0;
                fx.jet.speed = 3.2;
                fx.jet.rate = 400.0;
            }
            Kind::Paper => {
                fx.paper.wind = Vec3::ZERO;
                fx.paper.feed_speed = 0.6;
                fx.paper.target_len = 0.24;
            }
            Kind::Gargle => fx.jet.gurgle = 0.0,
            _ => {}
        }
    }
}
