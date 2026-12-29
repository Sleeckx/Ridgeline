import {rockHeight} from './rock-collision.js'
import {channels,shapeBank,plungePool} from '../eagle-runoff.js'
import {addChannel,groundSampler} from './runoff.js'
import {soilClods} from './soil-clods.js'
import {tyreWake} from './tyre-wake.js'
import {tyreContact,tyreSpray} from '../tyre-spray.js'
import {route,track} from '../tracks.js'
import {line as surveyLine,pos as surveyPos,verge as surveyVerge,onSpan as surveySpan} from '../course.js'
import {localWeather,groundLight} from './track-environment.js'
// Published Ridgeline MX 0.7.0 renderer. Keep the matching landscape and raster together.
// The JS viewport and buffer sizes are shared with the main thread.
import {filmingDrone} from '../camera-drone.js'
import {flyingRig as va} from '../airshot.js'
import {machineSurface as dc} from '../machine.js'
import {frameScale as yi,fitCamera} from '../viewport.js'
import {millWheelDetails,gondolaDetails,balloonDetails} from '../sky-craft.js'
import {courseHardware} from '../course-hardware.js'
import {lakeCraft} from '../lake-craft.js'
import {galleryCraft} from '../gallery-craft.js'
import {knobbyWheel,soilWheel,collectSoil} from '../tire.js'
import {plankDeck} from '../plank-deck.js'
import {DepthTexture,normalMap} from './landscape.js'
import {riderMirror,moistureAtlas,storeRiverHeights} from './rider-mirror.js'
import {lightShafts} from './sunbeams.js'
import {portableHangers} from '../portable-hangers.js'
import {portableSun} from '../portable-sun.js'
import {helmetPose} from '../mouse-look.js'
import {lightingAsset as Ec} from '../light-atlas.js'
import {cascadeBed} from '../cascade-bed.js'
import {racePrint,placeFlag} from '../course-flags.js'
import {windSlope,windPosition} from '../wind.js'
import {alpineDetail} from '../alpine-detail.js'
import {rescueHelicopter} from '../rescue.js'
import {bridgeDetail} from '../bridge-detail.js'
import {ultraBudget,sceneViewport} from '../ultra-budget.js'
import {mirrorInstances} from '../mirror-instances.js'
import {focusWater} from '../mirror-window.js'
import {mirrorSize,clipMirror} from '../pc-graphics.js'
import {presentation as Dc} from '../presentation.js'
import { $ as eagleLook, $a as $1, $b as mi, A as Ce, Aa as W1, Ab as q, B as ys, Ba as zs, Bb as qe, C as z1, Ca as Ss, Cb as Kt, D as $n, Da as Bt, Db as oi, E as S1, Ea as oo, Eb as ni, F as $e, Fa as no, Fb as Mr, G as xs, Ga as so, Gb as si, H as ne, Ha as U1, Hb as kr, I as Vo, Ia as O1, Ib as We, J as Mn, Ja as de, Jb as zr, K as Eo, Ka as re, Kb as Gt, L as Jo, La as nn, Lb as Ft, M as Be, Ma as ce, Mb as co, N as A1, Na as As, Nb as bt, Oa as _1, Ob as jo, P as ps, Pa as ro, Pb as vo, Q as ws, Qa as Rs, Qb as ri, R as R1, Ra as H1, Rb as ii, S as to, Sa as Is, Sb as Ps, T as Po, Ta as xo, Tb as ci, U as Ut, Ua as Y1, Ub as ai, V as vs, Va as X1, Vb as li, W as Ts, Wa as Z1, Wb as ui, X as $o, Xa as Ds, Xb as fi, Y as I1, Ya as K1, Yb as Co, Z as D1, Za as Q1, Zb as Ls, _ as tn, _a as J1, _b as di, a as Me, aa as kn, ab as ti, ac as hi, b as se, ba as en, bb as Vs, bc as gi, c as Zo, ca as V1, cb as ei, d as eagleSpan, da as E1, db as wt, dc as bi, e as bs, eb as we, f as Ko, fa as Rt, fb as Mt, ga as P1, gb as ft, ha as Lo, hb as _, i as K, ia as L1, ib as Pt, j as mt, ja as N1, jb as io, k as P, ka as F1, kb as ae, l as kt, la as j1, lb as _t, m as Jt, ma as C1, mb as Fo, na as vr, nb as ee, o as T1, oa as ts, ob as po, p as wr, pa as No, pb as Es, q as eagleLine, qa as on, qb as Ht, r as Qo, ra as B1, rb as Ge, s as eagleVerge, sa as G1, sb as wo, t as Re, ta as Tr, tb as xt, u as Ie, ua as es, ub as zn, v as bo, va as yo, vb as zt, w as Je, wa as eo, wb as ye, x as pe, xa as yt, xb as lt, y as M1, ya as q1, yb as os, z as k1, za as ks, zb as It } from "./landscape.js";
const G=route?surveyLine:eagleLine,$t=route?surveyVerge:eagleVerge,je=route?surveySpan:eagleSpan;
const Ms=route?()=>0:eagleLook;
var { abs: Fa, max: ja, min: El } = Math, Ns = 0.355;
function Sr(t, e) {
  let o = K(t.turn, -1, 1), n = t.steer * (0.287 - 0.105 * K(t.v / 31)) + o * 0.101;
  t.fork = kt(t.fork, K(n, -0.32, 0.32), t.grounded ? 17 : 9, e), t.grounded ? t.spinRate = t.v / Ns : t.spinRate = ja(0, t.spinRate - (0.58 + t.brake * 82) * e), t.spin = (t.spin + t.spinRate * e) % (Math.PI * 2);
  let s = K(t.throttle * (0.018 + 0.12 * t.rough + 0.04 * Fa(t.steer) + 0.096 * (t.mud || 0)) - 0.16 * t.brake, -0.16, 0.22);
  t.grounded ? t.rearRate = t.v * (1 + s) / 0.334 : t.rearRate = kt(t.rearRate, t.brake > 0.6 ? 0 : t.v * (1 + 0.09 * t.throttle) / 0.334, 4.6, e), t.rearSpin = (t.rearSpin + t.rearRate * e) % (Math.PI * 2);
}
function Ar(t, e = 1, o = 0) {
  let n = t.fork * 53 - t.roll * 1.94 * e, s = t.fork * 0.084 - t.roll * 8e-3 * e, r = (t.pitch * 7 * e + o) * 0.01;
  return [s, r, n];
}
var { sin: Sn, cos: Ca, min: Nl, max: Fs, abs: Ba } = Math;
function Rr() {
  return { lean: 0, hips: 0, rise: 0, dip: 0, twist: 0, chin: 0, look: 0, brace: 0, spread: 0, foot: 0, riseSpeed: 0, leanSpeed: 0, hipSpeed: 0, dipSpeed: 0, compression: 0, lastSpeed: 0, lastImpact: 0, forkTravel: 0, shockTravel: 0, forkSpeed: 0, shockSpeed: 0 };
}
function An(t, e, o, n, s, r, a) {
  let f = s * 6.28318530718;
  t[o] += ((n - t[e]) * f * f - 2 * r * f * t[o]) * a, t[e] += t[o] * a;
}
function Ir(t, e) {
  let o = t.body;
  if (t.resetTime) {
    Object.assign(o, Rr()), o.lastSpeed = t.v;
    return;
  }
  let n = t.v, s = t.time + (t.coast?.age || 0), r = G(t.s), a = P(1, 21, n), f = G(t.s + n * 0.39 + 1), u = G(t.s + n * 0.72 + 2.6), h = t.manual ? t.steer : K((u.a - r.a) * 1.6, -1, 1), c = K((n - o.lastSpeed) / e / 10, -1, 1), i = K(0.65 * t.roll + (t.manual ? 0 : 0.61 * f.k * 36 * a) + 0.53 * t.steer, -1, 1), m = Ba(i), g = P(0, 0.27, t.air), d = t.departure ? P(0, 0.49, t.departure.age) : 0, y = r.gr - f.gr, l = K((y - 0.029) * 4) * a, b = K((f.gr - r.gr - 0.064) * 3.9) * a, p = K(t.sv * 0.15 + t.travel * 2.7, -0.43, 0.37), x = t.land, w = t.brake * 0.97 + 0.12 * Fs(0, -c), T = t.throttle * (0.63 + 0.37 * Fs(0, c)), v = K(w + 0.36 * Fs(0, -c) - 0.56 * Fs(0, c), -0.59, 1), S = (X) => 0.014 * Sn(X * 3.2) + 7e-3 * Sn(X * 6.37 + 0.73), M = P(2, 10, n) * (1 + 1.6 * t.rough), k = K(-t.sv * 0.029 - t.travel * 0.34, -0.033, 0.051), R = t.grounded ? 0.084 * v + 0.054 * x + k + M * S(t.s + 0.72) : -0.094, N = t.grounded ? -0.055 * v + 0.071 * x + k * 0.73 + M * S(t.s - 0.72) : -0.108;
  x > o.lastImpact + 0.051 && (o.forkSpeed += x * (t.pitch < 0 ? 3.92 : 2.86), o.shockSpeed += x * (t.pitch < 0 ? 2.45 : 3.78)), An(o, "forkTravel", "forkSpeed", R, 3.98, 0.49, e), An(o, "shockTravel", "shockSpeed", N, 3.34, 0.5, e), o.forkTravel = K(o.forkTravel, -0.104, 0.151), o.shockTravel = K(o.shockTravel, -0.117, 0.174);
  let A = K(0.42 * h + 0.21 * t.steer + 0.14 * t.turn, -0.58, 0.58), I = K(0.21 * i + 0.19 * h + 0.18 * t.steer, -0.44, 0.44), V = K(0.285 * i + 0.075 * t.steer - 0.087 * t.roll, -0.32, 0.32), E = K(-0.086 * i - 0.047 * t.roll + 0.02 * t.velocity * 0.1, -0.114, 0.114), B = 1 - d;
  An(o, "lean", "leanSpeed", V * B + t.steer * 0.245 * d, 2.52, 0.62, e), An(o, "hips", "hipSpeed", E * B - 0.059 * t.steer * d, 2.03, 0.68, e), o.twist = kt(o.twist, I * B + 0.23 * t.steer * d, 10.6, e), o.look = kt(o.look, A * B + 0.37 * t.steer * d, 13.8, e);
  let Q = i * P(0.42, 0.91, m) * P(5, 14, n) * (1 - 0.8 * P(25, 40, n));
  o.foot = kt(o.foot, t.grounded ? Q : 0, 9.1, e);
  let j = a * (0.012 * Sn(t.s * 0.93) + 65e-4 * Sn(t.s * 1.83) + 0.013 * Sn(s * 6.1)), H = a * (0.063 + 0.026 * Ca(t.s * 0.217) - 0.074 * m + 0.066 * b + 0.11 * l + 0.086 * t.rough), L = g * (0.157 + 0.04 * Sn(t.air * 6.6)) + 0.048 * K(-t.vy / 12) * g, J = K(H * (1 - g) + L + 0.062 * w + j + 0.094 * p - 0.18 * x, -0.019, 0.206);
  x > o.lastImpact + 0.051 && (o.riseSpeed -= 1.39 * x, o.dipSpeed += 2.42 * x), An(o, "rise", "riseSpeed", J, 3.54, 0.48, e), o.rise = K(o.rise, -0.028, 0.208);
  let rt = K(o.rise / 0.18), ut = K(0.159 * T + 0.113 * m + 0.18 * rt + 0.155 * l - 0.21 * w + 0.155 * x + 0.057 * g - 0.39 * p, -0.24, 0.49);
  An(o, "dip", "dipSpeed", ut, 2.75, 0.65, e), o.chin = kt(o.chin, K(-0.46 * t.pitch + 0.16 * (u.gr - r.gr) - 0.1 * T + 0.12 * w - 0.18 * x, -0.33, 0.28), 8.1, e), o.brace = kt(o.brace, K(0.56 * w + 0.24 * m + 0.48 * g + 0.78 * x + 0.4 * l + 0.18 * rt), 10, e), o.spread = kt(o.spread, K(0.27 * m + 0.21 * w + 0.38 * g + 0.27 * l + 0.49 * x + 0.17 * t.rough), 8.5, e), o.compression = kt(o.compression, K(x - 0.82 * p + 0.39 * t.kick, 0, 1.1), 16, e), o.lastSpeed = n, o.lastImpact = x;
}
var { abs: Ue, sign: xi, atan: ao, sin: ss, cos: Dr, max: jt, min: Oe } = Math, ql = 1 / 120, js = [0, 425, 305, 235, 194, 163];
function Vr() {
  let t = G(0);
  return { s: 0, fork: 0, spin: 0, spinRate: 0, rearSpin: 0, rearRate: 0, u: 0, velocity: 0, v: 0, vy: 0, y: Qo(t, 0), pitch: ao(t.gr), roll: 0, steer: 0, heading: t.a, body: Rr(), manual: false, time: 0, gear: 1, rpm: 1950, shift: 0, throttle: 0, brake: 0, travel: 0, sv: 0, grounded: true, land: 0, air: 0, jump: 0, mud: 0, kick: 0, rough: 0, hopDelay: 0, hopHeld: false, departure: null, resetTime: 0, recoveries: 0, resetAt: 0, resetSpeed: 0, guard: 0, lastSafe: 0, top: 0, airtime: 0, bestAir: 0, splits: [], section: 0, turn: 0, shade: 0, side: 0, apex: 0 };
}
function Wl(t) {
  let e = Vr(), o = K(t, 0, 2399), n = G(o);
  return Object.assign(e, { practice: true, start: o, s: o, lastSafe: o, y: Qo(n, 0), pitch: ao(n.gr), heading: n.a, section: wr(o) });
}
function ns(t, e) {
  return Ue(e) <= t.w ? Qo(t, e) : $t(t, e);
}
function Er(t) {
  t.air > 0.18 && (t.airtime += t.air, t.bestAir = jt(t.air, t.bestAir)), t.air = 0;
}
function Cs(t) {
  Er(t), t.resetTime = 0.76, t.recoveries++, t.resetAt = jt(Ko[t.section], t.lastSafe - 2), t.resetSpeed = K(t.v * 0.46, 6, 14);
}
function Ga(t, e) {
  if (t.time += e, t.resetTime = jt(0, t.resetTime - e), t.resetTime < 0.42 && !t.guard) {
    let o = G(t.resetAt);
    Object.assign(t, { s: t.resetAt, u: 0, v: t.resetSpeed, velocity: 0, vy: o.gr * t.resetSpeed, y: Qo(o, 0), grounded: true, departure: null, air: 0, jump: 0, pitch: ao(o.gr), roll: 0, heading: o.a, guard: 0.62, hopDelay: 0.3, kick: 0, steer: 0, sv: 0, travel: 0, land: 0.35, rough: 0, side: 0 });
  }
  return false;
}
function qa(t, e) {
  let o = Math.sqrt(jt(0, t.v * t.v - t.velocity * t.velocity)), n = Oe(-2.2, t.velocity), s = o * e.n + n * e.c, r = -o * e.c + n * e.n;
  if (t.departure = { x: e.x + e.c * t.u, z: e.z + e.n * t.u, vx: s, vz: r, age: 0, startY: t.y }, t.grounded) {
    let a = 2.28 + Oe(1.26, t.v * 0.059);
    t.vy = K(jt(t.vy, o * e.gr + n * e.bank), -0.18 * t.v, 0.27 * t.v) + a, t.grounded = false, t.air = 0;
  }
}
function pi(t, e, o) {
  let n = t.departure, s = G(t.s);
  t.time += e, t.air += e, n.age += e, n.x += n.vx * e, n.z += n.vz * e, t.vy -= 9.81 * e, t.y += t.vy * e;
  let r = (n.x - s.x) * s.n - (n.z - s.z) * s.c;
  t.s = K(t.s + r / K(1 - t.u * s.k, 0.64, 1.42), 0, Ko[t.section + 1] - 0.02);
  let a = G(t.s);
  t.u = (n.x - a.x) * a.c + (n.z - a.z) * a.n;
  let f = ns(a, t.u);
  return t.jump = jt(0, t.y - f), t.steer = kt(t.steer, K(o.steer ?? 0, -1, 1), 4.6, e), t.pitch = kt(t.pitch, ao(t.vy / jt(1, t.v)), 5, e), t.roll = kt(t.roll, t.steer * 0.62, 3.8, e), t.heading = kt(t.heading, Math.atan2(n.vx, -n.vz) + t.steer * 0.095, 6.8, e), t.travel = kt(t.travel, -0.1, 8, e), t.brake = kt(t.brake, o.brake || 0, 5, e), t.rpm = kt(t.rpm, t.brake > 0.6 ? 4300 : 8820, 3.9, e), t.y <= f && n.age > 0.21 && t.vy <= 0 ? Ue(t.u) < a.w * 0.92 && t.vy < 0 ? (t.departure = null, t.grounded = true, t.y = f, t.velocity = 0, t.land = 1, t.sv = -3.1, t.v *= 0.86, Er(t)) : Cs(t) : (Ue(t.u) > 29 || n.startY - t.y > 24 || n.age > 2.95 || t.s > Ko[t.section + 1] - 0.03) && Cs(t), false;
}
function Ul(t, e, o) {
  t.manual = o.assist === 0 || o.assist === false;
  let n = Ua(t, e, o);
  return Sr(t, e), Ir(t, e), n;
}
function Wa(t, e, o, n) {
  t.grounded && (t.heading += n * o);
  let s = t.heading - e.a, r = Math.sqrt(1 - e.gr * e.gr), a = t.v * r;
  if (a < 1e-5) return t.velocity = 0, 0;
  let f = a * Dr(s) * o / K(r - t.u * e.k, 0.55, 1.4), u = G(t.s + f), h = e.x + e.c * t.u + ss(t.heading) * a * o - u.x, c = e.z + e.n * t.u - Dr(t.heading) * a * o - u.z;
  return t.u = (h * u.c + c * u.n) / (u.c * u.c + u.n * u.n), t.velocity = a * ss(t.heading - u.a), f + (h * u.n - c * u.c) / K(Math.sqrt(1 - u.gr * u.gr) - t.u * u.k, 0.55, 1.4);
}
function Ua(t, e, o) {
  if (t.resetTime > 0) return Ga(t, e);
  if (t.departure) return pi(t, e, o);
  t.guard = jt(0, t.guard - e), t.hopDelay = jt(0, t.hopDelay - e);
  let n = o.jump && !t.hopHeld && t.grounded && t.hopDelay === 0;
  t.hopHeld = !!o.jump, t.guard > 0 && !t.manual && (o = { steer: 0, brake: 0 });
  let s = G(t.s), r = t.v, a = Ue(t.u) / s.w, f = P(0.84, 1.34, a), u = G(Oe(2400, t.s + r * 0.54 + 3)), h = G(Oe(2400, t.s + r * 1.2 + 5)), c = s.k * 0.58 + u.k * 0.42, i = o.assist ?? 0.55;
  t.steer = kt(t.steer, K(o.steer ?? 0, -1, 1), t.grounded ? 14.4 : 5, e);
  let m = t.steer * Oe(r * 0.17, 1.64, 41 / jt(1, r) + 0.29) * (1 - 0.24 * f - 0.14 * t.mud), g = t.manual ? m / jt(1, r) : c, d = K(g * 39, -1, 1);
  t.brake = kt(t.brake, o.brake || 0, 12, e), t.rough = kt(t.rough, f, 9, e);
  let y = K(xi(d) * t.u / s.w, -1, 1), l = r * r * Ue(g), b = t.grounded && tn(t.s) > 0 ? E1(t.u / s.w, t.s) : null, p = b?.pool || 0, x = b ? K(0.31 * b.damp + 0.56 * b.clay + 0.2 * p) : 0;
  t.mud = kt(t.mud, x, x > t.mud ? 18 : 4, e);
  collectSoil(t,e);
  let w = (10.6 + Ue(s.bank) * 10) * (1 - f * 0.37) * (1 - t.brake * 0.28) * (1 - 0.13 * t.mud - 0.06 * p), T = K((l - w) * 0.08), v = P(0.011, 0.037, jt(Ue(c), Ue(h.k) * 0.86)) * (1 - 0.5 * i);
  t.throttle = kt(t.throttle, (1 - t.brake) * (1 - v * 0.62), 7, e), t.shift = jt(0, t.shift - e);
  let S = js[t.gear] * r;
  !t.shift && t.grounded && (S > 7810 && t.gear < 5 ? (t.gear++, t.shift = 0.16) : S < 4680 && t.gear > 1 && (t.gear--, t.shift = 0.12)), t.rpm = kt(t.rpm, t.grounded ? K(jt(1900 + t.throttle * 1350, r * js[t.gear]), 1800, 9200) : Oe(9100, t.rpm + 500 * t.throttle), 14, e);
  let M = (1 - 0.047 * (t.gear - 1)) * (1 - 0.51 * P(6700, 8950, t.rpm)), k = (t.shift ? 0.13 : 1) * t.throttle * M * 8.15, R = 47e-4 * r * r, N = f * (2.5 + r * 0.27) + T * (3 + r * 0.14) + v * 1.66 + K(r / 11) * (0.56 * t.mud + 0.95 * p), A = t.grounded ? k - R - t.brake * 13.8 - N - 9.81 * ss(ao(s.gr)) - 0.56 : -R * 0.27;
  r < 5 && t.brake < 0.15 && (A = jt(2.4, A)), t.v = K(r + A * e, 0, 42);
  let I = g * r * r, V;
  if (t.manual) {
    if (V = Wa(t, s, e, m), V < 0) return Cs(t), false;
  } else {
    let D = K(I * (0.43 - 0.16 * i), -2.85, 2.85), F = P(0.26, 0.94, Ue(t.steer)), W = t.steer * Oe(10.65, r * 0.67) * (0.62 + 0.38 * F), tt = t.u * (0.79 + i * 1.19) * (1 - 0.91 * F), et = W - D * (0.68 + 0.26 * T) * (1 - F * 0.91) - tt;
    t.velocity = kt(t.velocity, K(et, -0.76 * t.v, 0.76 * t.v), t.grounded ? 7.4 - f * 1.35 - 1.6 * t.mud : 0.54, e), t.u += t.velocity * e;
  }
  let E = je(t.s) ? 3.12 : bs(t.s) ? 4.08 : 1 / 0;
  if (Ue(t.u) > E) {
    let D = xi(t.u), F = jt(0, t.velocity * D);
    t.u = E * D, t.velocity = -0.24 * F * D, F > 1.7 && (t.v *= 1 - Oe(0.15, F * 0.017), t.kick = 0.15), t.manual && F > 0 && (t.heading = s.a + Math.asin(K(t.velocity / jt(1, t.v), -0.7, 0.7)));
  }
  if (a < 0.84 && t.grounded && (t.lastSafe = t.s), t.kick = jt(0, t.kick - e * 3), t.u < -s.w - 0.21 && t.velocity < -0.6 && t.v > 4.5 && T1(s)) return qa(t, s), pi(t, e, o);
  if (Ue(t.u) > s.w + 3.45) return Cs(t), false;
  let B = Math.sqrt(jt(0, t.v * t.v - t.velocity * t.velocity)), Q = V ?? B * e / K(1 - t.u * s.k, 0.86, 1.14), j = t.s;
  t.s = Oe(2400, t.s + Q), t.time += e * (j + Q > 2400 ? (2400 - j) / Q : 1), t.top = jt(t.top, t.v);
  let H = G(t.s), L = ns(H, t.u), J = ns(G(t.s - 0.73), t.u), ut = (ns(G(t.s + 0.73), t.u) - J) / 1.46, X = B * ut + H.bank * t.velocity;
  t.land = jt(0, t.land - e * 4);
  let $ = (G(t.s + 1.35).h + G(t.s - 1.35).h - 2 * H.h) / 1.8225;
  if (n && t.v > 2.1 && !t.guard) {
    let D = 2.76 + Oe(1.86, t.v * 0.059) + K(ut, 0, 0.24) * 3.1;
    t.grounded = false, t.air = 0, t.vy = X + D, t.hopDelay = 0.86, t.sv = -1.24, t.kick = 0.18;
  } else t.grounded && t.v > 12 && $ * t.v * t.v < -14 && H.gr > 0.025 && t.land === 0 && (t.grounded = false, t.air = 0, t.vy = B * H.gr + H.bank * t.velocity);
  if (!t.grounded && (t.vy -= 9.81 * e, t.y += t.vy * e, t.air += e, t.y <= L && t.air > 0.066)) {
    let D = K((X - t.vy) / 8);
    t.land = D, t.sv -= D * 3.1, t.grounded = true, t.v *= 1 - D * 0.03, Er(t);
  }
  t.grounded && (t.y = L, t.vy = X), t.jump = jt(0, t.y - L);
  let Z = t.grounded ? K($ * r * r * 3e-3, -0.07, 0.08) + ss(t.s * 3.2) * 0.018 * (1 + f * 2) * K(r * 0.1) : -0.11;
  t.sv += ((Z - t.travel) * 175 - 18 * t.sv) * e, t.travel += t.sv * e;
  let it = ao(I / 16) * 0.69 + t.steer * 0.244 + (t.manual ? 0 : t.velocity * 0.021);
  return t.roll = kt(t.roll, K(it, -0.86, 0.86), 5, e), t.pitch = kt(t.pitch, ao(t.grounded ? ut : t.vy / jt(1, t.v)) + 7e-3 * A, 5.9, e), t.manual || (t.heading = kt(t.heading, mt(H.a, G(t.s + 4 + r * 0.2).a, 0.44) + ao(t.velocity / jt(9, t.v)) * 0.71, 12.5, e)), t.side = kt(t.side, t.velocity, 6, e), t.turn = d, t.apex = y, t.s >= Ko[t.section + 1] && t.s < 2400 && (t.splits.push(t.time), t.section = wr(t.s)), t.s >= 2400;
}
function Ol(t) {
  if (t.coast) return;
  let e = t.v, o = t.air > 0.18 ? t.air : 0;
  t.airtime += o, t.bestAir = jt(t.bestAir, o), t.coast = { speed: e, duration: Oe(234 / jt(1, e), K(6.25 * e / 38, 2.1, 6.25)), age: 0, progress: 0, startU: t.u, yaw: 0, look: 0, targetYaw: 0, targetLook: 0 };
}
function _l(t, e) {
  let o = t.coast;
  if (!o || o.progress === 1) return true;
  let n = t.v;
  o.age += e, o.progress = K(o.age / o.duration), t.v = o.speed * 0.5 * (1 + Dr(Math.PI * o.progress)), t.s += (t.v + n) * 0.5 * e;
  let s = G(t.s);
  t.u = o.startU * (1 - P(0, 0.82, o.progress)), t.velocity = kt(t.velocity, 0, 9, e);
  let r = ns(s, t.u), a = (n - t.v) / e;
  t.land = jt(0, t.land - e * 4), t.grounded || (t.vy -= 9.81 * e, t.y += t.vy * e, t.y <= r && (t.land = K((s.gr * t.v - t.vy) / 9), t.sv -= t.land * 2.7, t.grounded = true)), t.grounded && (t.y = r, t.vy = s.gr * t.v), t.jump = jt(0, t.y - r), t.air = 0;
  let f = t.grounded ? K(t.v * 0.08) * ss(t.s * 3.2) * 0.013 - a * 65e-4 : -0.08;
  return t.sv += ((f - t.travel) * 175 - 18 * t.sv) * e, t.travel += t.sv * e, t.steer = kt(t.steer, 0, 7, e), t.rough = kt(t.rough, 0, 5, e), t.turn = K(s.k * 39, -1, 1), t.roll = kt(t.roll, ao(s.k * t.v * t.v / 16) * 0.69, 5, e), t.pitch = kt(t.pitch, ao(s.gr) - 6e-3 * a, 7, e), t.heading = kt(t.heading, mt(s.a, G(t.s + 4 + t.v * 0.2).a, 0.44), 12.5, e), t.throttle = kt(t.throttle, 0, 7, e), t.brake = kt(t.brake, K(a * 0.084), 12, e), t.shift = jt(0, t.shift - e), !t.shift && t.v * js[t.gear] < 4350 && t.gear > 1 && (t.gear--, t.shift = 0.11), t.rpm = kt(t.rpm, jt(1830, js[t.gear] * t.v), 12, e), t.kick = jt(0, t.kick - e * 3), Sr(t, e), Ir(t, e), o.progress === 1;
}
var ve = 9;
var Rn = 1960, Pr = G(Rn), To = (t) => 13.45 + 94e-4 * t * t - 0.086 * t;
function Mo(t, e, o) {
  let { x: n, h: s, z: r, c: a, n: f } = Pr;
  return [n + a * t + f * o, s + e, r + f * t - a * o];
}
function wi(t, e, o, n = false) {
  let s = (o - 1935) * (n ? 0.029 : 51e-4) + 0.041 * Math.sin(t * 0.49), r = e * 36.6 * Math.sin(s), a = 0.037 * Math.sin(s) * e + 0.012 * Math.sin(1.62 * t + e);
  return { position: Mo(r, To(r), 3.22 * e), swing: a, u: r };
}
var { abs: In, min: Ha, max: vi, sin: lo, cos: Ya, sign: Xa } = Math;
function Dt(t, e, o = 0) {
  let n = In(e), s = Xa(e), [r, a] = Je(t, e), f = a - o, u = $t(t, s * Ha(n, 34));
  if (n > 8) {
    let h = lo(0.47 * r + 0.31 * f) + 0.61 * lo(0.77 * f - 0.33 * r) + 0.29 * lo(1.43 * r + 1.86 * f), c = lo(0.18 * r - 0.19 * f) + 0.94 * lo(0.085 * f + 0.216 * r), i = (0.75 - In(h)) * 0.83 + (0.76 - In(c)) * 1.28 + lo(0.39 * r + 0.28 * f) * 0.41, m = lo(r * 0.057 + f * 0.037) * 3.2 + lo(r * 0.028 - f * 0.065) * 9.1 + Ya(f * 81e-4 - r * 0.017) * 13, g = t.h + (s === 1 ? 1 : -1) * n * 0.55 + m, d = P(s > 0 ? 8 : 23, s > 0 ? 23 : 46, n);
    if (u = mt(u, g, P(s > 0 ? 12 : 24, s > 0 ? 41 : 62, n)) + d * (i + lo(r * 1.25 - f * 0.93) * 0.56) * (1 - P(38, 76, n)), t.s > 2438) {
      let y = t.h - (n - 9) * (0.28 + 0.62 * P(0, 31, n - 9)) + (i * 0.52 + m * 0.25) * P(10, 32, n);
      u = mt(u, y, P(2438, 2506, t.s) * P(9, 24, n));
    }
    u -= vi(0, n - 59) * (0.45 + 0.96 * P(95, 315, n)) + (s === 1 ? 1.12 : 0.45) * vi(0, n - 97), u -= P(322, 550, n) * 820;
  }
  if (Ts(t.s, e) && (u = I1(t.s, n, r, f, D1(t.s, n, r, f, u))), e > 5.5 && t.s > 1190 && t.s < 1440 && (u = V1(en[0], n, r, f, u)), e > t.w + 0.18 && In(t.s - Po) < 14) {
    let h = P(t.w + 0.18, t.w + 1.6, e) * (1 - P(10.3, 15, e)) * (1 - P(3.1, 10, In(t.s - Po))), c = t.h + t.bank * t.w + 0.095 * (e - t.w) + 0.048 * lo(f * 0.49 + r * 0.86);
    u = mt(u, c, h);
  }
  return t.s >= 470 && t.s <= 2320 && (u = R1(t, e, r, f, u)), u -= P(23, 340, In(o)) * 1310, [r, u, f];
}
var { cos: Fr, sin: qs, abs: ke, PI: Za, max: zo, min: cn, hypot: Gs } = Math, rn = [0.77, 0.091, 0.018], Dn = [1.29, 0.21, 0.019], ko = [0.071, 0.095, 0.134], Vn = [0.29, 0.37, 0.45], le = [0.045, 0.055, 0.064], Lr = [1.44, 0.75, 0.19], jr = [0.91, 0.893, 0.73], sn = (t, e) => t.map((o, n) => o + e[n]), Ws = (t, e) => t.map((o, n) => o - e[n]), Cr = (t, e) => t.map((o) => o * e), Br = (t) => Cr(t, 1 / zo(1e-8, Gs(...t))), Gr = ([t, e, o], [n, s, r]) => [e * r - o * s, o * n - t * r, t * s - e * n], Ka = ([t, e, o], [n, s, r]) => t * n + e * s + o * r;
function Et(t, e, o) {
  let n = G(t);
  return Re(n, e, n.h + n.bank * e + o);
}
function Nr(t, e, o, n, s, r, a) {
  let f = Br(Gr(Ws(o, e), Ws(s, e))), u = zo(0, Ka(f, Rt)), h = 0.4 + f[1] * 0.19;
  t.quad(e, o, n, s, [r[0] * (h + u * 1.41), r[1] * (h + 0.075 + u * 1.01), r[2] * (h + 0.2 + u * 0.7)], a);
}
function oe(t, e, o, n, s, r, a = 4, f = 1, u = true) {
  let h = Ws(o, e), c = Br(h), i = Br(Gr(ke(c[1]) > 0.96 ? [0, 0, 1] : [0, 1, 0], c)), m = Gr(c, i), g = (y) => {
    let l = 2 * Za * (y + 0.5) / a, b = a === 4 ? 0.70710678 : 0.5;
    return sn(Cr(i, b * n * Fr(l)), Cr(m, b * s * qs(l)));
  }, d = g(0);
  for (let y = 0; y < a; y++) {
    let l = g(y + 1), b = [0, y * 0.125 + 1e-3, f, y * 0.125 + 0.124];
    if (t.stone) b = [y * 0.22, 0, Gs(...h) * 0.36 + y * 0.22, Gs(...Ws(l, d)) * 0.36];
    else if (t.steel) {
      let p = Gs(...h);
      b[2] = zo(1, Math.round(p / zo(1.7, cn(3.84, n * 8))));
    }
    Nr(t, sn(e, l), sn(o, l), sn(o, d), sn(e, d), r, b), d = l;
  }
  if (u && a === 4) {
    let y = [0, 1, 2, 3].map(g);
    Nr(t, ...y.map((l) => sn(o, l)), r), Nr(t, ...y.reverse().map((l) => sn(e, l)), r);
  }
}
function Ti(t) {
  let e = (t - 526) / 116;
  return e < 0 || e > 1 ? zo(0.63, 15.2 - ke(e < 0 ? e : e - 1) * 67) : 2.63 + 12.57 * (2 * e - 1) ** 2;
}
var Qa = (t, e) => Re(G(t), e, Qo(G(t), e) + 2e-3);
function $a(t, e, o, n) {
  let [s, r] = Me;
  if (e > o || o <= s - 24 || e >= r + 24) return;
  let a = t.iron, h = zo(s, e), c = cn(r, o);
  for (let d of Me) {
    if (d < e || d >= o) continue;
    let y = d === s ? -1 : 1, l = (b, p, x) => Et(d + p * y, b, x - 0.033 * (b / 3.54) ** 2);
    for (let b = 0; b < 8; b++) {
      let p = (b - 4) * 0.97, x = p + 0.97;
      a.quad(l(p, 1.35, 0.028), l(x, 1.35, 0.028), l(x, -0.25, 0.027), l(p, -0.25, 0.027), ko), a.quad(l(p, 0, -1), l(x, 0, -1), l(x, 0, 0.022), l(p, 0, 0.022), le);
      for (let w of [0.08, 0.95]) a.quad(l(p, w, 0.034), l(x, w, 0.034), l(x, w + 0.1, 0.036), l(p, w + 0.1, 0.036), Lr);
    }
  }
  if(c>h)plankDeck(t.deck,t.fasteners,h,c,n,Qa);
  bridgeDetail(t.steel, e, o, n, Et, Rt,t.hangers,t.strands);
}
function Mi(t) {
  return Et(t, 4.72, 3.63);
}
function t0(t, e, o, n) {
  let [s, r] = se, a = zo(s, e), f = cn(r, o);
  if (a >= f) return;
  let u = t.masonry, h = t.iron, c = t.timber;
  u.stone = true;
  let i = [[-5.58, 4.76], [-4.94, 6.52], [-3.63, 7.61], [-1.88, 8.16], [0, 8.37], [1.88, 8.16], [3.63, 7.61], [4.94, 6.52], [5.58, 4.76], [5.58, 3.8], [5.58, 2.1], [5.58, -0.54]], m = (l, [b, p], x = 0) => {
    let w = x ? Math.sign(b) * cn(6.78, ke(b) * 1.23) : b, T = x ? p + 1.6 * P(0, 6, p) : p;
    return Et(l, w, T);
  };
  function g(l, b) {
    let p = ke((l - s) % ve - 4.5), x = (1 - P(0.1, 3.63, p)) * (1 - P(0, 2.7, ke(b - 9))), w = Math.exp(-0.093 * b * b), T = P(0, 11, cn(l - s, r - l)), v = 0.28 + 0.72 * P(0.031, 2.3, ve * 0.5 - p), S = (0.27 * w * v + 0.37 * (1 - T) + 0.034 + 0.015 * Fr(l * 0.76)) * (0.48 + 0.52 * P(0, 1.2, ve * 0.5 - p));
    return [S + 3.64 * x, S * 1.146 + 1.23 * x, S * 1.54 + 0.216 * x];
  }
  let d = n ? 1 : 0.5, y;
  for (let l = a; l <= f; l += d) {
    let b = u.xyz.length / 3;
    for (let w = 0; w < i.length; w++) {
      let T = m(l, i[w]), v = u.point(T, l * 0.246, w * 0.44, g(l, w));
      l > a && w && u.idx.push(y + w - 1, y + w, v, y + w - 1, v, v - 1);
    }
    if (y = b, l === f) continue;
    for (let w of [-5.62, 5.74]) {
      let T = w < 0 ? 0.46 : 1.04, v = (M, k) => Et(M, w, k), S = (M, k) => Et(M, w * 0.91, k);
      u.quad(S(l, -0.5), S(l + d, -0.5), S(l + d, T), S(l, T), [0.25, 0.28, 0.34], [l * 0.31, 0, (l + d) * 0.31, 0.45]), u.quad(S(l, T), S(l + d, T), v(l + d, T), v(l, T), [0.56, 0.55, 0.49], [l * 0.31, 0, (l + d) * 0.31, 0.24]);
    }
    let p = [[-5.58, 4.76], [-6.74, 4.48], [-6.73, 7.82], [-3, 9.43], [3, 10.31], [9, 9.5], [16, 5.2], [17, -3]], x = (w, T, v) => Et(v, w, T + (w < -5 ? 0 : 0.53 * qs(0.37 * v + w) + 0.25 * Fr(1.4 * v - w)));
    for (let w = 0; w < p.length - 1; w++) {
      let [T, v] = p[w], [S, M] = p[w + 1];
      u.quad(x(T, v, l), x(T, v, l + d), x(S, M, l + d), x(S, M, l), [0.81, 0.85, 0.86], [l * 0.16, w * 0.61, (l + d) * 0.16, (w + 1) * 0.61]);
    }
  }
  for (let l = s; l <= r; l += ve) {
    if (l < e || l >= o) continue;
    let b = l === s || l === r, p = (v, S, M, k, R, N, A) => oe(N, Et(l, v, S), Et(l, v, M), k, R, A, 4, 2);
    for (let v of [-1, 1]) {
      let S = v * 5.61;
      p(S, -0.76, 5.22, 1.22, 1.46, u, b ? [1.09, 1, 0.97] : v < 0 ? [0.46, 0.52, 0.67] : [0.105, 0.096, 0.11]), p(S, -0.5, 1.11, 1.49, 1.73, u, v < 0 ? [0.27, 0.34, 0.47] : [0.09, 0.1, 0.13]), p(S, 4.18, 4.85, 1.47, 1.82, h, [0.132, 0.148, 0.175]), p(S * 0.866, 0.57, 4.77, 0.27, 0.54, c, [0.28, 0.27, 0.31]);
      for (let M of [1.01, 3.98]) p(S * 0.866, M, M + 0.15, 0.322, 0.633, h, le);
      p(S * 0.843, 0.94, 1.37, 0.13, 0.21, h, Dn), p(S * 0.843, 1.43, 1.61, 0.14, 0.22, h, jr), b && (p(6.8 * v, -1.23, 7.78, 2.29, 1.68, u, [0.82, 0.81, 0.77]), oe(c, Et(l, v * 4.86, 3.93), Et(l, v * 2.35, 7.6), 0.54, 0.56, [0.79, 0.73, 0.68], 4, 1.2));
    }
    for (let v = 0; v < 8; v++) {
      let S = i[v], M = i[v + 1];
      if (oe(c, m(l, S), m(l, M), 0.56, 0.46, b ? [1.12, 1.07, 1.04] : [0.19, 0.16, 0.154], 4, 0.56), b) {
        let k = ([R, N]) => Et(l, R * 1.26, 9.04 + R * 0.16);
        u.quad(m(l, S), m(l, M), k(M), k(S), [0.98, 0.97, 0.99], [v * 0.72, 0, (v + 1) * 0.72, 1.04]);
      }
    }
    if (l === r) continue;
    let x = l + ve, w = l + 4.5;
    for (let [v, S] of [[-4.9, 4.62], [4.9, 4.62], [-2.2, 7.91], [2.2, 7.91]]) oe(c, Et(l, v, S), Et(x, v, S), 0.25, 0.31, [0.162, 0.148, 0.134], 4, 2.7, false);
    for (let v of [l + 0.64, x - 0.64]) {
      let S = v < w ? v + 1.31 : v - 1.31;
      oe(c, Et(v, -5.5, 2.73), Et(S, -5.5, 4.65), 0.37, 0.37, [0.79, 0.73, 0.68]);
    }
    oe(h, Et(w, 5.63, 3.91), Et(w, 4.72, 3.91), 0.11, 0.14, le), oe(h, Et(w, 4.72, 3.46), Et(w, 4.72, 3.96), 0.32, 0.32, ko), oe(h, Et(w, 4.72, 3.56), Et(w, 4.72, 3.84), 0.36, 0.36, [9.8, 3.72, 0.56], 6);
    let T = (v) => Et(l + ve * v, 4.62, 4.52 - 1.42 * v * (1 - v));
    for (let v = 0; v < 6; v++) oe(h, T(v / 6), T((v + 1) / 6), 0.036, 0.036, le, 4, 1, false);
    oe(h, T(0.5), Et(w, 4.72, 3.91), 0.038, 0.038, le, 4, 1, false);
    for (let v of [-1, 1]) oe(h, Et(w + v * 0.148, 4.58, 3.46), Et(w + v * 0.148, 4.58, 3.97), 0.042, 0.042, le);
    oe(h, Et(w, 4.72, 3.932), Et(w, 4.72, 4.02), 0.56, 0.52, le), oe(h, Et(w, 4.72, 3.43), Et(w, 4.72, 3.52), 0.45, 0.42, le);
    for (let v of [2.26, 2.51]) oe(h, Et(l, 5.07, v), Et(x, 5.07, v), 0.062, 0.062, ko, 4, 1, false);
  }
}
function ki(t, e, o, n) {
  t.iron.steel = true, $a(t, e, e + o, n), t0(t, e, e + o, n), galleryCraft(t.timber,t.iron,e,e+o,n,Et,t.masonry), Rn >= e && Rn < e + o && e0(t.iron, n);
}
function e0(t, e) {
  let o = (n, s, r, a = le, f = r, u = 4) => oe(t, n, s, r, f, a, u, 1, false);
  for (let n of [-1, 1]) {
    let s = n * 44, r = To(s), a = Dt(G(Rn), s)[1] - G(Rn).h - 4, f = (c, i) => Mo(s, c, i), u = (c) => 1.47 + 0.086 * (r - c);
    o(f(r - 0.61, -4.42), f(r - 0.61, 4.42), 0.63, rn, 0.74), o(f(r - 0.15, -4.58), f(r - 0.15, 4.58), 0.42, Vn, 0.23);
    for (let c = 0; c < 2; c++) {
      let i = c * 2 - 1;
      o(f(a, u(a) * i), f(r - 0.85, u(r) * i), 0.51, ko), o(f(r - 3, 1.58 * i), f(r - 0.82, 3.98 * i), 0.28, Dn);
      for (let m = 1; m <= 6; m++) {
        let g = mt(r - 1, a, (m - 1) / 6), d = mt(r - 1, a, m / 6);
        o(f(g, u(g) * i), f(d, -u(d) * i), 0.17, Vn);
      }
    }
    let h = 3.22 * n;
    for (let c = -44; c < 44; c += 2) o(Mo(c, To(c), h), Mo(c + 2, To(c + 2), h), 0.094, le), e || o(Mo(c, To(c) + 0.23, h), Mo(c + 2, To(c + 2) + 0.23, h), 0.051, Vn);
    for (let c of [-1, 1]) o(Mo(c * 44, To(c * 44), h), Mo(c * 139, To(c * 44) - 18, h), 0.084, le);
  }
}
var { sin: o0, cos: Ii, PI: zi, abs: Si } = Math, Ao = [0.09, 0.1, 0.115], an = [1.49, 1.34, 0.99], Ai = [3.03, 1.23, 0.29], Wr = [0.98, 0.125, 0.043], De = [0.48, 0.37, 0.31], Bo = [0.88, 0.75, 0.66], So = [1.12, 0.94, 0.79], qr = (t, e) => t.map((o) => o * e), rs = (t, e) => (o, n, s, r, a = Bo, f = 4, u = true) => oe(t, e(...o), e(...n), s, r, a, f, 1, u);
var Ur = G(ne.s);
function Us(t, e, o) {
  let n = Ur;
  return [n.x + n.c * t - n.n * o, n.h + e, n.z + n.n * t + n.c * o];
}
var is = Us(9.88, 3.54, 0);
function s0(t, e) {
  let o = rs(t.timber, Us), n = rs(t.iron, Us), s = (f) => [f[0] * 0.47, f[1] * 0.61, f[2] * 0.73], r = (f, u, h, c, i) => o(f, u, h, c, s(i)), a = rs(t.masonry, Us);
  for (let f of [-1, 1]) {
    let u = f * 1.41;
    a([9.88, -1.7, u], [9.88, 1.29, u], 2.86, 0.94, [0.15, 0.17, 0.19]);
    let h = e ? 1 : 3;
    for (let i = 0; i < h; i++) {
      let m = 0.11 + (i + 0.5) * 1.02 / h, g = i % 2 ? [8.4, 8.94, 9.97, 10.94, 11.36] : [8.4, 9.45, 10.32, 11.36];
      for (let d = 1; d < g.length; d++) {
        let y = 0.29 + 0.13 * (0.5 + 0.5 * Ii(i * 8 + d * 4 + f));
        a([g[d - 1] + 0.014, m, u], [g[d] - 0.014, m, u], 1.034, 1.02 / h - 0.025, [y, y * 1.03, y * 1.14]);
      }
    }
    a([8.33, 1.23, u], [11.43, 1.23, u], 1.13, 0.217, [0.57, 0.57, 0.53]), r([9.88, 0.8, u], [9.88, 3.56, u], 0.41, 0.4, De);
    for (let i of [-1, 1]) {
      let m = 9.88 + i * 1.33;
      r([m, 1.26, u], [9.88, 3.44, u], 0.29, 0.34, Bo), n([m - 0.17, 1.29, u], [m + 0.17, 1.29, u], 0.38, 0.22, Ao);
    }
    r([8.46, 3.34, u], [11.3, 3.34, u], 0.43, 0.34, So), n([9.88, 3.1, u], [9.88, 3.91, u], 0.67, 0.51, Ao);
    for (let i of [13.67, 16.52, 20.31]) r([i, -1, u], [i, 6.51 + 0.08 * (i - 11), u], 0.35, 0.35, De), r([i, 4.24, u], [i - 2.47, 6.41 + 0.08 * (i - 11), u], 0.25, 0.25, Bo), r([i, 6.3 + 0.08 * (i - 11), u], [i, 6.3 + 0.08 * (i - 11), -u], 0.26, 0.32, So);
    for (let i = 0; i < 3; i++) {
      let m = 6.53 + i * 0.28;
      r([10.71, m, 0.63 * f], [25, m + 1.14, 0.63 * f], 0.16, 0.286, So);
    }
    for (let i = 0; i < 9; i++) {
      let m = 10.93 + i * 1.52, g = 6.37 + 0.08 * (m - 10.72);
      n([m, g, 0.73 * f], [m, g + 0.91, 0.73 * f], 0.083, 0.076, Ao);
    }
    let c = (i) => {
      let m = Eo(i, f * 1.16);
      return m[1] += 0.087 + 0.067 * (i - 4.18), m;
    };
    for (let [i, m] of [[4.18, 5.42], [5.42, 6.83], [6.83, 8.35]]) {
      oe(t.timber, c(i), c(m), 0.18, 0.304, s(Bo), 4, 1, true);
      let g = c(i);
      oe(t.iron, [g[0], g[1] - 0.31, g[2]], [g[0], g[1] + 0.186, g[2]], 0.205, 0.122, Ao, 4, 1, true);
    }
  }
  r([10.79, 6.44, 0], [24.99, 7.58, 0], 1.39, 0.22, De), n([9.88, 3.54, -1.94], [9.88, 3.54, 1.94], 0.57, 0.57, Ao, 8, false);
  for (let f of [-1.94, 1.94]) n([9.88, 3.54, f], [9.88, 3.54, f * 1.07], 0.43, 0.43, Wr);
}
function Di(t, e, o, n) {
  let s = (r) => e <= r && r < e + o;
  s(1375) && lakeCraft(t.lakeWood,t.lakeMetal,n,vs), s(ne.s) && (t.masonry.stone = true), s(ne.s) && s0(t, n);
}
var _e = G(2250.5), Os = [[-29, -15, 1, -1, 6], [-24, -14, 5, 0, 9], [-21, -13, 6.6, 1, 7], [-19, -13, 11.3, 0.3, 7], [-17, -12, 12.6, 1.3, 6.8], [-15, -12, 14.2, 2.1, 7.3], [-13, -11, 15.2, 2, 6.1], [-11.4, -9, 16.9, 0.8, 6.4], [-10, -7, 15.82, -0.7, 6.2], [-8.9, 1.1, 16, -0.6, 5.25], [-8.45, 3.55, 14.8, -1.7, 5.92], [-7.36, 5.4, 14.1, -0.8, 5.13], [-6.3, 7.6, 13.4, 0.2, 4.27], [-4.6, 8.43, 13.86, 0.52, 3.84], [-3.4, 8.66, 13.29, 0.34, 4.24], [-1.85, 9.43, 13.07, 0.23, 4.02], [-0.35, 9.96, 14.18, 0.21, 4.33], [1.3, 9.39, 14.37, -0.31, 4.92], [2.5, 9.22, 15.8, -0.81, 5.17], [4.23, 8.4, 16.12, -0.63, 5.64], [5.3, 7.82, 18.42, -0.33, 5.42], [6.56, 6.52, 18.17, 0.71, 6.28], [7.46, 4.31, 19.87, 1.16, 7.19], [8.65, 2.39, 21.32, 0.81, 7.11], [9.28, -2.61, 23.41, 0.17, 6.66], [10.7, -6.12, 24.19, 0.46, 7.6], [12.35, -7.3, 23.42, 0.97, 8.16], [13.2, -7, 20.56, 1.14, 8.57], [14.4, -6.58, 18.27, 0.13, 7.32], [15.92, -7.6, 20.14, -1.13, 7.6], [18.3, -8.7, 20.86, -2.4, 8.8], [20.45, -8, 17.4, -1.9, 9.21], [24.4, -8, 15.63, -1.4, 10.43], [29, -9, 11.2, -1.3, 11.42], [34, -10, 8.63, 0.66, 9.74], [42, -12, 1.6, 0.6, 6.18]], { sin: me, cos: Ve, abs: En, max: Vi, min: Ei, hypot: r0, floor: i0 } = Math;
function cs(t, e, o) {
  let n = _e;
  return [n.x + n.c * t - n.n * o, n.h + e + n.bank * t, n.z + n.n * t + n.c * o];
}
function c0(t, e, o) {
  let n = e * 0.64 - t * 0.143 + 0.15 * me(0.89 * t + 0.37 * o) + 0.115 * me(0.53 * e - 0.63 * t), s = t * 0.69 + o * 0.13 - 0.194 * e + 0.15 * Ve(e * 0.87), r = me(n * 3.14), a = me(s * 2.7), f = 1 - P(0.026, 0.29, Ei(En(r), En(a) * 1.21)), u = K(1.94 * r, -1, 1) * 0.178 + K(1.68 * a, -1, 1) * 0.257, h = 0.16 * me(1.82 * t + 1.11 * e) + 0.109 * Ve(3.13 * t - 0.38 * e) + 0.08 * me(t * 6.41 + e * 3.8);
  return [0.32 * me(t * 0.72 - e * 0.31) + 0.17 * Ve(e * 1.14 + t * 0.09) + u + h - 0.295 * f, f];
}
function a0(t) {
  let e = t ? 2 : 3, o = t ? 16 : 23, n = t ? 7 : 10, s = 2 * (o + n), r = (Os.length - 1) * e, a = [], f = [], u = Jt(41087213);
  for (let h = 0; h <= r; h++) {
    let c = Ei(Os.length - 2, i0(h / e)), [i, m, g, d, y] = Os[c].map((p, x) => mt(p, Os[c + 1][x], h / e - c)), l = g - m, b = 0.55 + 0.45 * P(0, 7, m);
    for (let p = 0; p < s; p++) {
      let x = p % (o + n), w = p < o + n ? 1 : -1, T = x >= o, v = T ? (x - o) / n : x / o, S = w === 1 ? T ? 1 : v : T ? 0 : 1 - v, M = w * (T ? 1 - 2 * v : 1), k = m + S * l, [R, N] = c0(i, k, d + y * M), A = En(M), I = En(2 * S - 1), V = (u() - 0.5) * 0.136, E = 1 - 0.145 * I ** 5 + 0.075 * me(k * 0.42 + 0.14 * i) + 0.05 * Ve(0.61 * k + 0.73 * i), B = i + me(0.73 * k + 0.51 * i + 0.36 * d) * 0.28 + 0.28 * R + 0.16 * Ve(M * 5.17 + k) + V, Q = d + M * (y * E + R + 0.64 * Ve(0.27 * i + S * 4.85) + V), j = k + (0.37 * Ve(1.33 * Q + 0.27 * i) + 0.185 * me(2.71 * i - 0.61 * Q) + V) * I + R * (0.43 + 0.56 * I) * (S - 0.5) + 0.78 * (1 - A) * S, H = cs(B, j, Q), L = 0.46 + 0.54 * P(0, 0.54, A), J = mt(L * b, 1, P(0.012, 0.63, S)), rt = 0.87 + 0.13 * Ve(j * 1.83 - B * 0.41) + 0.078 * me(Q * 0.57 + j * 0.6), ut = 1 - P(0.16, 0.33, En(S - 0.81 - 0.074 * me(i * 1.04))), X = 1 - P(0.022, 0.086, En(S - 0.61 - 0.072 * me(i * 0.53) - 0.046 * Ve(0.81 * i))), $ = (1 - 0.59 * N) * J * rt * P(-4, 2, j) * (1 - 0.48 * X), Z = K(0.27 + 0.66 * Ve(i * 1.42 + j * 0.47) + 0.41 * me(i * 4.3 + j)) * Vi(ut * 0.68, P(0.87, 0.98, S));
      if (a.push({ pos: H, visibility: $, turf: Z, lip: p === o }), h) {
        let it = (h - 1) * s + p, D = it + s, F = h * s + (p + 1) % s;
        f.push(it, D, F, it, F, F - s);
      }
    }
  }
  return { vertices: a, triangles: f };
}
function Pi(t, e, o) {
  let { vertices: n, triangles: s } = a0(o), r = n.map((h) => h.pos), a = Rt, f = n.map(() => [0, 0, 0]);
  for (let h = 0; h < s.length; h += 3) {
    let c = s[h], i = s[h + 1], m = s[h + 2], [g, d, y] = r[i].map((w, T) => w - r[c][T]), [l, b, p] = r[m].map((w, T) => w - r[c][T]), x = [d * p - y * b, y * l - g * p, g * b - d * l];
    for (let w of [c, i, m]) for (let T = 0; T < 3; T++) f[w][T] += x[T];
  }
  let u = Jt(889061);
  for (let h = 0; h < n.length; h++) {
    let { pos: c, visibility: i, turf: m, lip: g } = n[h], d = f[h], y = Vi(1e-3, r0(...d)), l = d[1] / y, b = K((d[0] * a[0] + d[1] * a[1] + d[2] * a[2]) / y), p = 0.47 + 0.31 * l, [x, w, T] = c, v = 0.83 + 0.17 * me(w * 1.63 - x * 0.46 + Ve(T)), S = [(p * 0.84 + b * 2.39) * v, p * 0.97 + b * 1.52, p * 1.09 + b * 0.71], M = [0.32, 0.52, 0.09];
    if (t.point(c, x * 0.219, T * 0.197, S.map((k, R) => mt(k, M[R], m) * i)), m > 0.31 && g) {
      let k = 0.27 + u() * 0.53;
      for (let R = 0; R < 2; R++) {
        let N = _e.a + R * 1.41 + u() * 0.28, A = k * Ve(N), I = k * me(N), V = (E, B) => [x + E * A, w + k * B, T + E * I];
        e.quad(V(-1, -0.4), V(1, -0.4), V(1, 1), V(-1, 1), [0.17, 0.19, 0.09], [0.502, 0.506, 0.999, 0.996], [1.33, 1.08, 0.67]);
      }
    }
  }
  for (let h of s) t.idx.push(h);
}
var { sin: _s, cos: Hs, abs: Go, min: Li, max: l0 } = Math;
function Or(t, e, o) {
  return t <= 1760 || t >= 2365 ? 0 : P(1760, 1860, t) * (1 - P(2290, 2365, t)) * P(-0.66, 0.47, _s(o * 0.071 + e * 0.126) + 0.52 * Hs(e * 0.17 - o * 0.034) + 0.26 * _s(e * 89.1));
}
function Ni(t) {
  let e = /* @__PURE__ */ new Map();
  for (let { instances: o } of t) for (let n of o) {
    if (!n.tree || n.distant || n.tall < 3) continue;
    let s = n.station;
    if (s < 0 || s >= 2400 || s > Me[0] - 6 && s < Me[1] + 6 || s > se[0] - 6 && s < se[1] + 6) continue;
    let r = n.matrix.elements, a = r[12], f = r[14], u = G(s), h = (a - u.x) * u.c + (f - u.z) * u.n, c = Li(n.spread * 0.46, Go(h) - u.w + 0.85), i = h - Math.sign(h) * c;
    if (c <= 0 || Go(i) > u.w + 2.7) continue;
    let m = Math.floor(s / 4), g = e.get(m);
    if (g && Go(g.u) <= Go(i)) continue;
    let d = r[13] + n.tall * (n.variant === 3 ? 0.56 : 0.35);
    d < u.h + 0.9 || d > u.h + 12 || e.set(m, { s, u: i, x: u.x + u.c * i, y: d, z: u.z + u.n * i, gold: Or(s, a, f) });
  }
  return e;
}
var u0 = [[201, 6], [237, 4], [264, 4], [295, 5], [336, 6], [351, 3], [383, 5], [416, 5], [448, 4], [479, 4], [504, 5], [536, 4], [568, 5], [595, 5], [633, 5], [735, 5], [765, 6], [811, 3], [843, 4], [862, 4], [894, 5], [928, 6], [952, 3], [980, 4], [1021, 4], [1059, 6], [1071, 3], [1109, 5], [1148, 3], [1174, 4], [1210, 6], [1256, 5], [1295, 6], [1317, 5], [1357, 5], [1397, 4], [1432, 4], [1476, 6], [1515, 4], [1545, 3], [1571, 5], [1612, 5], [1644, 3], [1673, 6], [1719, 4], [1754, 3], [1781, 4], [1828, 6], [1855, 4], [1893, 5], [1929, 3], [1950, 5], [1997, 6], [2020, 3], [2061, 4], [2095, 6], [2144, 4], [2171, 5], [2212, 5], [2249, 3], [2269, 4], [2301, 5], [2318, 3]].map(([t, e]) => ({ q: G(t), radius: e }));
function f0(t) {
  let e = Math.hypot(Rt[0], Rt[2]), o = Rt[0] / e, n = Rt[2] / e;
  for (let s of t) {
    if (s.u > 0 || s.r.f < 0.1) continue;
    let [r, a, f] = Dt(s.r, s.u);
    for (let { q: u, radius: h } of u0) {
      if (Go(u.s - s.r.s) > 53) continue;
      let c = r - u.x, i = f - u.z, m = c * o + i * n;
      if (m <= 0 || m > 61) continue;
      let g = Go(c * n - i * o), d = h + 0.11 * s.w;
      if (g > d + 3) continue;
      let y = u.h + m * Rt[1] / e - a, l = l0(1.5 + 0.47 * _s(r + f), y - 0.87 + 0.71 * Hs(r * 0.67 - 0.84 * f)), b = mt(Li(l / s.h, 1), 1, P(d - 1, d + 3, g));
      s.h *= b, s.w *= b ** 0.93, b < 0.6 && (s.species = 2);
    }
  }
}
function Fi(t, e, o) {
  let n = [];
  if (t >= 2400 || t < 0) return n;
  let s = Jt(222380885 + t * 983), r = (h, c) => h + (c - h) * s(), a = (h, c, i, m) => {
    let g = s(), d = g < 0.36 ? 0 : g < 0.56 ? 1 : g < 0.89 ? 2 : 3, y = r(0.69, 1.29) * (1 - h.f * 0.19) * (m ? 1 : 0.74), l = i * [0.361, 0.298, 0.42, 0.24][d] * r(0.79, 1.24), b = { r: h, u: c, w: l, h: i, species: d, yaw: r(-3.14, 3.14), light: y, distant: !m };
    m ? o.push(b) : n.push(b);
  }, f = G(t + e * 0.5).f, u = 18 + Math.round(11 * f);
  for (let h = 0; h < u; h++) {
    let c = t + s() * e, i = s() < 0.37 + 0.14 * f ? -1 : 1, m = r(5.1, 29.3), g = r(3, 9), d = Math.floor(r(4, 9)), y = r(0.72, 1.15);
    for (let l = 0; l < d; l++) {
      let b = c + r(-g, g);
      if (b < t || b >= t + e || b > 2374) continue;
      let p = G(b), x = m + r(-5.41, 5.41);
      if (x < p.w + 1.8 || x > 31.5 || i < 0 && b < 42 && x < 15 || b < 18 && x < 11) continue;
      let w = i * x, T = s() < 0.32, v = (T ? r(2.07, 5.9) : r(6.7, 14.4) + p.f * r(5.4, 11.3)) * y, S = T ? 1.18 : 2.41;
      if (o.some((k) => Go(k.r.s - b) < S && Go(k.u - w) < S)) continue;
      let M = 0.5 + 0.5 * Hs(p.s * 0.044 + x * 0.19);
      i < 0 && p.f < 0.3 && s() > 0.42 + M * 0.42 || a(p, w, v, true);
    }
  }
  for (let h = 0; h < 27; h++) {
    let c = t + s() * e, i = s() < 0.46 ? -1 : 1, m = 33 + s() ** 1.19 * 111, g = r(0.77, 1.22), d = Math.floor(r(4, 13));
    for (let y = 0; y < d; y++) {
      let l = c + r(-12, 12), b = m + r(-9, 9);
      if (l < t || l >= t + e || l > 2363 || b < 33) continue;
      let p = G(l);
      if (_s(0.047 * l + i * 0.093 * b) + 0.71 * Hs(0.072 * l - i * 0.24 * b) < -1.02 && p.f < 0.51) continue;
      let w = P(63, 132, b) * 0.38, T = g * (r(6.3, 18.3) + p.f * 4.83) * (1 - w);
      a(p, i * b, T, false);
    }
  }
  return f0(o), n;
}
var { abs: Qt, PI: ji, cos: _r, sin: ln } = Math, St = 80, un = 11, Ci = 3, Pn = 48 * un, as = 164 * Ci;
function Bi(t) {
  let e = Jt(98115 + t), o = (c, i) => c + (i - c) * e(), n = [], s = [], r = [], a = [];
  for (let c = 0; c < 165; c++) {
    let i = G(t + e() * St), m = e() < 0.52 ? -1 : 1, g = e() ** 1.26, d = m * (i.w + 1.65 + g * 24), y = P(0.15, 0.83, _r(i.s * 0.024 + 0.83)), l = i.f, b = m === -1 ? (0.19 + 0.15 * y) * (0.6 + 0.58 * ln(i.s * 0.041 + 1.82)) : 0.32 + 0.17 * _r(i.s * 0.054);
    if (e() > mt(b, 0.95, l) || i.s > 2484 && (i.s > 2519 || g > 0.42 || m < 0)) continue;
    let p = o(4.2, 12.5) + l * o(4.5, 10);
    i.s < 38 && m === -1 && g < 0.5 && (p *= 0.66);
    let x = e() < 0.63 ? e() < 0.58 ? 0 : 1 : e() < 0.74 ? 2 : 3, w = p * [0.39, 0.31, 0.324, 0.3][x] * o(0.88, 1.14), T = i.a + o(-0.58, 0.58), v = o(0.64, 1.27) * (1 - 0.24 * l);
    n.push({ r: i, u: d, w, h: p, species: x, yaw: T, light: v, offset: -0.72 }), g > 0.83 && l < 0.85 && i.s > 120 && n.push({ r: i, u: m * (i.w + g * 24 + 1), w: w * 0.79, h: p * 1.28, species: 1, yaw: T + 0.33, light: v * 0.79, offset: -1 });
  }
  for (let [c, i, m, g] of [[8, -6.8, 11, 0], [16, 6.45, 12, 2], [36, -7.3, 9.1, 1], [57, -6.8, 5.1, 0], [66, -5.7, 8, 2], [115, -7, 7, 0], [132, 6.4, 15, 2], [213, -6.4, 14, 0], [401, -8, 14, 0], [559, -8, 11, 1], [695, -5.87, 8.5, 0], [878, 7, 11, 1], [1305, -6, 9, 2], [2382, -8, 17, 0], [2398, 8, 16, 2], [2405, -9, 16, 0]]) c >= t && c < t + St && n.push({ r: G(c), u: i, w: 0.356 * m, h: m, species: g, yaw: G(c).a * 0.7, light: 1.04, offset: -0.35 });
  for (let c = 0; c < 635; c++) {
    let i = G(t + e() * St), g = (e() < 0.5 ? -1 : 1) * (i.w + e() ** 2 * 7.6 - 0.19), d = e(), y = i.f > 0.45 ? d < 0.5 ? 1 : d < 0.88 ? 3 : 2 : d < 0.66 ? 0 : d < 0.8 ? 2 : 3, l = (0.19 + 0.7 * e() ** 1.66) * (y === 3 ? 1.2 : 1) * (Qt(g) < i.w + 0.2 ? 0.56 : 1), b = o(0.66, 1.24) * (1 - 0.41 * i.f);
    r.push({ r: i, u: g, w: l * o(1.7, 2.48), h: l, type: y, light: b, yaw: i.a + o(-1.32, 1.32) });
  }
  function f(c, i, m, g, d) {
    s.push({ r: c, u: i, w: m, h: g, d, yaw: e() * ji * 2, tone: (0.63 + e() * 0.65) * (1 - 0.36 * c.f) });
  }
  for (let c = 0; c < 74; c++) {
    let i = G(t + e() * St), m = e() < 0.55 ? -1 : 1, g = 0.08 + e() ** 2 * 1.69;
    f(i, m * (i.w + 0.21 + g + 3.99 * e()), g, g * o(0.43, 1.18), g * o(0.8, 1.5));
  }
  for (let c = 0; c < 9; c++) {
    let i = t + e() * St, m = G(i);
    if (i < 2474 && m.f < 0.65 && ln(i * 0.031 + 0.38) > 0.012) {
      let g = 2.3 + e() * 3.6, d = o(2.1, 6.26), y = m.a + o(-0.37, 0.37), l = g * o(0.86, 1.48);
      for (let b = 0; b < 3; b++) {
        let p = G(i + b * o(1.85, 4.7)), x = g * (1 - 0.18 * b), w = p.w + x + o(1.93, 2.68) + b * 0.66;
        s.push({ r: p, u: w, w: x, h: d * (1.02 - 0.21 * b), d: l * (1 - 0.17 * b), yaw: y + o(-0.25, 0.25), tone: o(0.71, 1.02) });
      }
      for (let b = 0; b < 5; b++) {
        let p = G(i + o(-4.6, 6)), x = o(0.26, 0.9);
        f(p, p.w + o(0.9, 2.1) + x, x, x * o(0.59, 0.86), x * o(0.69, 1.43));
      }
    }
  }
  for (let c = 0; c < 105; c++) {
    let i = G(t + e() * St), m = e() < 0.5 ? -1 : 1, g = o(0.024, 0.102), d = m * (i.w + o(-0.46, 0.81));
    f(i, d, g, g * o(0.36, 0.72), g * o(0.71, 1.53));
  }
  for (let c = t; c < t + St; c++) {
    if (c > 2400) {
      let m = G(c);
      if ([36, 89].includes(c - 2400)) for (let g of [-1, 1]) a.push({ type: "flag", r: m, u: g * (m.w + 0.51), h: c === 2525 ? 3.23 : 2.84, side: g });
      else if (c % 13 === 0 && c < 2521) for (let g of [-1, 1]) a.push({ type: "post", r: m, u: g * (m.w + 0.25), side: g });
      continue;
    }
    if (c < 0) continue;
    let i = G(c);
    if (c === 13 || c === 86 || c === 155 || c % 141 === 58 || c % 141 === 70 || c % 141 === 82) {
      if (c < 85 && c !== 13) continue;
      for (let m of [-1, 1]) c > 160 && c % 141 !== 58 && m === Math.sign(i.k) || a.push({ type: "flag", r: i, u: (i.w + 0.64) * m, side: m, h: c === 13 ? 3.86 : 3.37 });
    }
    if (c % 13 === 0 && Qt(i.k) > 0.022 && a.push({ type: "board", r: i, u: -(i.w + 0.9) * Math.sign(i.k), side: Math.sign(i.k) }), c % 11 === 0 && c > 15) for (let m of [-1, 1]) a.push({ type: "post", r: i, u: (i.w + 0.31) * m, side: m });
    Ko.includes(c) && c > 0 && a.push({ type: "gate", r: i, u: 0 });
  }
  if (t === 2400 + St) {
    for (let c = -5; c <= 5; c++) {
      let i = c * 1.72, m = G(2529 - 0.032 * i * i);
      a.push({ type: "timber", r: m, u: i, h: 0.78 + (c % 2 ? 0.014 : 0.052) });
    }
    for (let c of [-1, 1]) {
      a.push({ type: "flag", r: G(2528), u: c * 5.31, h: 3.64, side: c });
      for (let i = 0; i < 68; i++) {
        let m = o(81, 136), g = c * o(12.2, 56), d = o(4.5, 17) * (0.81 + 0.24 * ln(g * 0.54 + m * 0.37));
        Math.abs(m - 116) < 9 && Math.abs(g) < 24 || n.push({ r: G(2400 + m), u: g, w: d * o(0.28, 0.4), h: d, species: Math.floor(4 * e()), yaw: o(-3, 3), light: o(0.66, 1.08) });
      }
      for (let i = 0; i < 18; i++) {
        let m = o(0.46, 2.18), g = G(2400 + o(89, 133));
        f(g, c * (g.w + m + o(1.02, 6.51)), m, m * o(0.41, 1.23), m * o(0.88, 1.42));
      }
      for (let [i, m, g, d] of [[134, 8.29, 11, 0], [138, 9.43, 8, 2], [145, 6.86, 7, 1], [142, 11.73, 15, 0]]) n.push({ r: G(2400 + i + 2 * c), u: c * m, h: g * o(0.86, 1.14), w: 0.35 * g, species: d, yaw: o(0, 6.1), light: o(0.68, 1.18) });
    }
    for (let c = 0; c < 215; c++) {
      let i = o(-10, 10), m = G(2400 + o(128, 137) - 0.055 * i * i), g = o(0.08, 0.51);
      if (r.push({ r: m, u: i, w: g * 2.35, h: g, type: e() < 0.84 ? 0 : 3, light: o(0.71, 1.51), yaw: o(-1.3, 1.3) }), c % 3 === 0) {
        let d = 0.12 + e() ** 3 * 0.62;
        f(m, i, d, d * o(0.32, 0.68), d * o(0.67, 1.14));
      }
    }
  }
  let u = Fi(t, St, n);
  if (t >= 1040 && t < 1520) {
    let c = (d, y) => {
      let l = 0;
      for (let b of d) y(b) || (d[l++] = b);
      d.length = l;
    }, i = ({ r: d, u: y }) => d.s > 1158 && d.s < 1404 && y < -5 && y >= -238 && Dt(d, y)[1] < Ut + 0.35, m = ({ r: d, u: y, h: l }) => y < 0 ? d.s > 1202 && d.s < 1390 && -y < 61 && (l > 2.7 || -y < 8) : d.s > 1228 && d.s < Po + 14 && y < 23;
    for (let d of [n, u]) c(d, (y) => i(y) || m(y));
    if (c(s, (d) => i(d) || d.u > 0 && d.r.s > 1234 && d.r.s < 1318 && (d.h > 1.3 || Qt(d.r.s - Po) < 6) || d.u < 0 && d.r.s > 1210 && d.r.s < 1375 && d.h > 0.43), c(r, (d) => i(d) || Qt(d.r.s - Po) < 6), t === 1280) for (let d = 0; d < 62; d++) {
      let y = d % 2 ? 1 : -1, l = Po + y * o(2.84, 8.27), b = G(l), p = b.w + o(1.31, 7.36), x = 0.21 + e() ** 1.91 * 1.14;
      s.push({ r: b, u: p, w: x, h: x * o(0.63, 1.14), d: x * o(0.9, 1.49), yaw: e() * Math.PI, tone: o(0.29, 0.64) });
    }
    for (let d = 0; d < 122; d++) {
      let y = t + e() * St;
      if (y < 1176 || y > 1410) continue;
      let l = G(y), b = -o(8, 231), p = Dt(l, b)[1];
      if (!(p < Ut - 0.9 || p > Ut + 23 || -b < 25 || y > 1330 && -b < 40)) if (p > Ut + 1 && e() > 0.21) {
        let x = o(4.5, 17);
        u.push({ r: l, u: b, w: x * o(0.28, 0.4), h: x, species: Math.floor(4 * e()), yaw: o(-3, 3), light: o(0.67, 1.02), distant: true });
      } else {
        let x = o(0.46, 2.4);
        f(l, b, x, x * 0.8, x * 0.97);
      }
    }
    let g = ({ r: d, u: y }) => {
      if (y < 0) return Dt(d, y)[1] < Ut + 0.35;
      let l = kn, [b, p, x] = Dt(d, y), w = (b - l.x) * l.nz - (x - l.z) * l.nx, T = (b - l.x) * l.nx + (x - l.z) * l.nz;
      return T > -6 && T < 12 && (Qt(w) < 5.2 || p < Ut + 0.93 && y < 0);
    };
    for (let d = 0; d < 168; d++) {
      let y = t + e() * St;
      if (y < 1255 || y > 1450) continue;
      let l = G(y), b = y > 1355 ? -o(24, 128) : o(18, 76), [p, x, w] = Dt(l, b);
      if (b < 0 && x < Ut + 1.43 || ln(p * 0.15 - w * 0.061) < -0.53) continue;
      let T = Qt(Dt(l, b + 1)[1] - Dt(l, b - 1)[1]) * 0.5;
      if (T > 1.17) continue;
      let v = o(5.1, 14.4) * (1 - 0.26 * T);
      u.push({ r: l, u: b, w: v * o(0.28, 0.4), h: v, species: Math.floor(4 * e()), yaw: o(-3, 3), light: o(0.72, 1.08), distant: true });
    }
    for (let d = 0; d < 94; d++) {
      let y = t + e() * St;
      if (y < 1356 || y > 1412) continue;
      let l = G(y), b = -o(14, 61), [p, x, w] = Dt(l, b);
      if (x < Ut + 0.82 || x > Ut + 9 || p > -39 || p > -64 && w > -1247) continue;
      let T = o(4.5, 15);
      n.push({ r: l, u: b, w: T * o(0.28, 0.39), h: T, species: Math.floor(4 * e()), yaw: o(-3, 3), light: o(0.73, 1.03) });
    }
    for (let d of [n, u]) c(d, g);
  }
  function h(c, i) {
    let m = 0;
    for (let g of c) i(g) || (c[m++] = g);
    c.length = m;
  }
  if (t >= 400 && t < 720) {
    let c = ({ r: i, u: m }) => je(i.s) || i.s > 484 && i.s < 665 && Qt(m) < 8.7;
    for (let i of [n, u]) h(i, ({ r: m, u: g }) => c({ r: m, u: g }) || m.s > 465 && m.s < 669 && Qt(g) < 19 && g > 0);
    for (let i of [r, a, s]) h(i, ({ r: m, u: g }) => m.s >= 516 && m.s < 652 && Qt(g) < 26);
  }
  if (t >= 1280 && t < 1360 && h(a, (c) => c.type === "flag" && c.u < 0 && c.r.s > 1306), t >= 1520 && t <= 1760) {
    let c = ({ r: i, u: m }) => i.s > se[0] - 5 && i.s < se[1] + 6 && Qt(m) < (m > 0 ? 11.2 : 8.6);
    for (let i of [n, r, s, a]) h(i, c);
  }
  if (t >= 1760 && t <= 2240) {
    let c = ({ r: i, u: m }) => m < 0 && bo(i.s) && -m < Ce(i.s) + 2 && Dt(i, m)[1] < pe(i.s) + 0.38;
    for (let i of n) i.u >= 0 || !bo(i.r.s) || -i.u > Ce(i.r.s) + 2 || (i.u = -Ce(i.r.s) - 2.4 - Qt(i.u) * 0.65, i.h *= 0.67, i.w *= 0.67);
    for (let i of [r, s, n, u]) h(i, c);
    for (let [i, m, g, d] of z1) if (!(i < t || i >= t + St)) for (let y = 0; y < (i < 2e3 ? 24 : 31); y++) {
      let l = i + o(-0.91, 0.91) * g, b = G(l), p = -m + o(-0.84, 0.84) * d;
      if (p > -b.w - 1.6 || -p > Ce(l) + 1) continue;
      let x = Dt(b, p)[1] - pe(l);
      if (!(x < -1.5)) if (i <= 1900 && x > 0.53 && y % 3 === 0) {
        let w = o(4.3, 12.5);
        n.push({ r: b, u: p, w: w * 0.37, h: w, species: y % 4, light: o(0.9, 1.34), yaw: e() * 6.28 });
      } else {
        let w = o(0.46, i < 2e3 ? 1.34 : 1.96);
        f(b, p, w, w * o(0.33, 1.13), w * o(0.76, 1.61));
      }
    }
    for (let i = 0; i < 94; i++) {
      let m = t + e() * St;
      if (m < Zo[0] || m > Zo[1]) continue;
      let g = G(m), d = e() < 0.61 ? -g.w - o(0.35, 2.1) : -Ce(m) + o(-1.6, 2.48), y = o(0.15, 1.08);
      f(g, d, y, y * o(0.57, 1.43), y * o(0.7, 1.68));
    }
  }
  if (t >= 1760 && t <= 2240) for (let c = 0; c < 18; c++) {
    let i = G(t + St * e()), m = o(1.2, 2.4);
    n.push({ r: i, u: o(18, 30), w: m, h: m * 2.7, species: 1, yaw: o(-3, 3), light: o(0.68, 1.21) });
  }
  if (Be.some((c) => c.s >= t - 75 && c.s < t + St + 75)) {
    let c = ({ r: i, u: m, h: g }) => {
      for (let d of Be) {
        if (d.u * m < 0 || Qt(i.s - d.s) > 60) continue;
        if (d.u > 0 && i.s > d.s - 61 && i.s < d.s + 7 && m < 17.5 && g > 1.16) return true;
        let [y, l, b] = Dt(i, m), p = ws(d, y, b);
        if (p > -6 && p < d.reach + 7 && Qt(ps(d, y, b)) < d.width * 0.82 + 2.25) return true;
      }
      return false;
    };
    for (let i of [n, u, s, r]) h(i, c);
    for (let i of Be) if (!(i.s < t || i.s >= t + St) && i !== ne) for (let m = 0; m < (i === Jo ? 24 : i === $e ? 42 : 59); m++) {
      let g = i.s + (m % 2 ? 1 : -1) * o(i.width * 0.53, i.width * 1.6 + 6.2), d = G(g), y = i.u - Math.sign(i.u) * o(2, i.reach + 1.6), l = o(0.29, 1.55);
      Qt(y) > d.w + l + 0.42 && f(d, y, l, l * o(0.8, 2.15), l * o(0.88, 1.68));
    }
  }
  if (t < 1973 && t + St > 1946) for (let c of [n, u]) h(c, ({ r: i }) => Qt(i.s - 1960) < 9.6);
  if (t === 2e3) for (let c = 0; c < 19; c++) {
    let i = G(2045 + e() * 34), m = o(4.5, 10.6);
    n.push({ r: i, u: o(24, 36), h: m, w: m * 0.36, species: c % 4, light: o(0.72, 1.03), yaw: e() * ji });
  }
  if (_e.s >= t && _e.s < t + St) {
    for (let [c, i, m, g] of [[-6.3, 12.76, 0.51, 5.6], [-4.8, 13.4, 1.39, 3.8], [-3.73, 12.39, 0.46, 2.52], [1.32, 13.98, 0.46, 2.68], [3.35, 15.15, -1.27, 5.25], [5.16, 17.42, 0.9, 3.74]]) u.push({ r: G(_e.s - m), u: c, w: g * 0.41, h: g, species: 1, yaw: c * 2.92, light: 1.04, root: cs(c, i, m), distant: true });
    for (let [c, i, m, g] of [[-16, 13.3, 1, 6], [-12.6, 14.4, 1.37, 8.5], [-10, 15, -0.4, 4.9], [7.6, 18.3, -1.62, 5.4], [10.95, 22.6, -0.66, 7.49], [17.31, 18.67, -1.81, 10.54], [20.1, 14.71, -1.14, 6.1], [23, 14.1, -0.75, 8.82]]) n.push({ r: G(_e.s - m), u: c, w: g * 0.35, h: g, species: Math.floor(e() * 4), yaw: c * 1.73, light: 0.97, root: cs(c, i, m) });
    for (let [c, i, m, g, d, y] of [[-11.68, 4.11, 4.15, 3.8, 7.82, 5.17], [-12.41, 8.21, 6.35, 3.42, 5.96, 2.13], [-9.23, 1.03, 6.37, 2.63, 2.87, 3.24], [-14.28, 7.2, 6.36, 3.86, 8.02, 4.27], [11.81, 3.85, 7.71, 4.15, 7.04, 5.48], [12.15, 12.41, 7.11, 3.63, 6.76, 3.55], [15.25, 8.7, 6.9, 5.75, 7.91, 3.84], [9.85, 2.72, 7.85, 2.57, 3.14, 4.12], [8.52, 1.26, 9.78, 1.84, 2.61, 2.32]]) s.push({ r: G(_e.s - m), u: c, w: g, h: d, d: y, yaw: o(0.31, 1), tone: o(0.63, 1.11), root: cs(c, i, m) });
  }
  if (t === 2e3 || t === 2080) {
    for (let c of [n, r, a, s]) h(c, ({ r: i, u: m, w: g = 0 }) => Qt(m) < 8.6 && Qt(i.s - Vo(m)) < Mn(m) + 0.43 + g || m > 0 && m < 7 && i.s > 2073.6 && i.s < 2081 && (g > 0.46 || c === a));
    if (h(a, ({ r: c, u: i, type: m }) => m === "post" && Qt(c.s - ne.s) < 9 && s.some((g) => g.h > 0.53 && Qt(g.u - i) < g.w * 0.89 && Qt(g.r.s - c.s) < g.d * 0.87)), t === 2080) {
      for (let c of [-1, 1]) for (let i of [-1, 1]) {
        let m = i * (3.28 + o(0, 0.1));
        for (; Qt(m) < (i === 1 ? 6.35 : 5.07); ) {
          let g = o(0.114, 0.34) * Math.min(1, (Qt(m) - 2.89) * 1.41), d = g * o(0.86, 1.64), y = c * (1.09 + o(0, 0.42)), l = Eo(m, y), b = G(Vo(m) + y * Mn(m));
          l[1] -= d * 0.51, s.push({ r: b, u: m, w: g, h: d, d: g * 1.52, yaw: o(-0.5, 1.55), tone: o(0.4, 0.83), root: l }), m += i * o(0.18, 0.46);
        }
      }
      for (let c of [-1, 1]) for (let i of [4.67, 6.16, 7.77, 9.12]) {
        let m = Vo(i) + c * (Mn(i) + o(0.84, 1.76));
        for (let g = 0; g < 5; g++) {
          let d = G(m + o(-0.37, 0.37)), y = i + o(-0.44, 0.44), l = o(0.15, 0.43) * (i > 7 ? 1.38 : 0.92);
          r.push({ r: d, u: y, w: l * o(1.64, 2.1), h: l, type: g % 3 === 0 ? 3 : 1, yaw: d.a + o(-1.3, 1.3), light: o(0.57, 0.98) });
        }
      }
    }
  }
  return t >= 1120 && t < 1440 && d0(t, s), { trees: n, stones: s, plants: r, signs: a, distant: u };
}
function d0(t, e) {
  let o = Jt(t + 8147);
  for (let n = t + o() * 1.7; n < t + St; n += 0.57 + 1.4 * o()) {
    if (n < 1160 || n > 1402) continue;
    let s = G(n);
    if (ln(n * 0.49) + _r(n * 0.147) + o() < 0.1) continue;
    let r = $o(n), a = r + 0.68;
    for (; a < 23 && Dt(s, -a)[1] > Ut; ) r = a, a += 0.68;
    if (a >= 23) continue;
    for (let u = 0; u < 5; u++) {
      let h = (r + a) * 0.5;
      Dt(s, -h)[1] > Ut ? r = h : a = h;
    }
    let f = 0.21 + 0.71 * o() ** 1.45;
    for (let u = 0, h = 2 + Math.floor(o() * 4); u < h; u++) {
      let c = u ? f * (0.15 + 0.54 * o()) : f, i = c * (0.72 + 1.22 * o()), m = c * (0.33 + 0.53 * o()), g = -a + (o() - 0.46) * c * 0.96, d = u ? G(n + (o() - 0.5) * 2.1) : s;
      if (-g < d.w + c + 0.42) continue;
      let y = Dt(d, g)[1] - Ut;
      y < -0.78 * m || y > m + 0.14 || e.push({ r: d, u: g, w: c, h: m, d: i, yaw: d.a + 1.44 * o() - 0.72, tone: 0.58 + 0.53 * o() });
    }
  }
  for (let n = t + o() * 2; n < t + St; n += n > 1364 && n < 1384 ? 0.72 + o() * 0.73 : 3.2 + o() * 3.8) {
    if (n < 1160 || n > 1402) continue;
    let s = G(n), r = Dt(s, -38)[1] > Ut;
    for (let a = 40; a <= 172; a += 2) {
      let [f, u, h] = Dt(s, -a);
      if (r === u > Ut || (r = !r, f > -64 && h < -1225 || ln(f * 0.58 - h * 0.22) + o() < -0.51)) continue;
      let c = a - 2, i = a;
      for (let d = 0; d < 6; d++) {
        let y = (c + i) * 0.5;
        Dt(s, -y)[1] > Ut === r ? i = y : c = y;
      }
      let m = 0.57 + 1.37 * o() ** 1.4, g = 0.76 + 0.65 * ln(f * 0.13 - h * 0.18);
      for (let d = 0, y = 2 + Math.floor(2 * o()); d < y; d++) {
        let l = d ? m * (0.29 + 0.44 * o()) : m, b = l * (0.46 + 0.47 * o()), p = d ? G(n + (o() - 0.5) * m * 1.72) : s, x = -i + (o() - 0.53) * l * (d ? 1.54 : 0.71), w = Dt(p, x)[1] - Ut;
        w < -0.61 * b || w > b + 0.73 || e.push({ r: p, u: x, w: l, h: b, d: l * (0.79 + 1.07 * o()), yaw: g + 0.62 * o(), tone: 0.55 + 0.56 * o() });
      }
    }
  }
}
function Hr(t, e, o) {
  let n = 1 + t / St, s = n % un, r = Math.floor(n / un), a = Qt(o), f = (96 + Math.sign(o) * (a <= 8.25 ? a * 8 : 66 + Math.min(29.5, (a - 8.25) * 30 / 27.75))) / 192;
  return [(s + f) / un, 1 - (r + (1 + e - t) / 82) / Ci];
}
function Gi(t, e, o) {
  let [n, s] = Hr(Math.floor(e / St) * St, e, o), r = Math.floor(n * Pn), a = Math.floor((1 - s) * as), f = t[(r + Pn * a) * 4] / 255;
  return f;
}
var { abs: qi, sin: Ee, cos: fn, min: Pu, max: Yr, sqrt: Lu, PI: Wi } = Math, Ys = 2 * Wi, Xs = class {
  constructor() {
    this.xyz = [], this.st = [], this.color = [], this.bend = [], this.idx = [];
  }
  point(e, o, n, s, r, a, f = 0) {
    return this.xyz.push(e, o, n), this.st.push(s, r), this.color.push(...a), this.bend.push(f) - 1;
  }
  finish() {
    let e = new ce();
    for (let [o, n, s] of [["position", this.xyz, 3], ["uv", this.st, 2], ["color", this.color, 3], ["bend", this.bend, 1]]) e.setAttribute(o, new re(n, s));
    return e.setIndex(this.idx), e.computeVertexNormals(), e.computeBoundingSphere(), e;
  }
};
function Xr(t, e, o, n, s, r, a) {
  let f = new yt().subVectors(o, e), u = f.length();
  f.normalize();
  let h = new yt(0, 0, 1).cross(f).normalize(), c = new yt().crossVectors(f, h).normalize(), i = new yt();
  for (let m = 0; m <= r; m++) {
    let g = Ys * m / r;
    for (let d = 0; d < 2; d++) {
      let y = d ? s : n;
      i.copy(d ? o : e).addScaledVector(h, y * fn(g)).addScaledVector(c, y * Ee(g));
      let l = t.point(i.x, i.y, i.z, m / r, d * u * 1.12, [a, a * 0.93, a * 0.86]);
      d && m && t.idx.push(l - 3, l - 1, l, l - 3, l, l - 2);
    }
  }
}
function Ui(t) {
  if (t.distant) return 2;
  let e = qi(t.u);
  return t.root || e < 9 && t.h >= 4.5 ? 0 : e < 26 ? 1 : 2;
}
function Oi(t, e = 0, o = false) {
  let n = Jt(36168 + t * 793), s = () => n() * 2 - 1, r = new Xs(), a = new Xs(), f = [1.92, 3.2, 1.35, 6.34][t], h = (o ? [[13, 12, 15, 11], [9, 8, 10, 7], [6, 6, 7, 5]] : [[17, 15, 19, 13], [13, 11, 14, 10], [9, 8, 10, 7]])[e][t], c = 0.21 * s(), i = 0.37 * s(), m = [0.216, 0.177, 0.235, 0.21][t], g = (x) => new yt(c * (x / 12) ** 1.14 + 0.047 * Ee(0.52 * x), x, i * (x / 12) ** 1.4 + 0.081 * Ee(0.65 * x)), d = e === 2 || o && e === 1, y = d ? [-1.6, 11.86] : [-1.6, 0.64, 11.86], l = o ? [5, 4, 3][e] : [7, 5, 4][e];
  for (let x = 0; x < y.length; x++) {
    let w = y[x], T = g(Yr(0, w)), v = Yr(0, w) / 12, S = m * (1 - 0.966 * v ** 1.25) * (1 + 0.92 * (1 - P(-0.21, 0.68, w)));
    for (let M = 0; M <= l; M++) {
      let k = M * Ys / l + Ee(w * 0.45) * 0.13, R = Ee(k * 5 + t), N = d ? S * 0.64 : S * (1 + 0.064 * fn(k * 3 + w * 2) + R * (0.059 + 0.21 * (1 - P(-0.15, 0.82, w)))), A = (0.13 + 0.84 * P(-0.15, 0.58, w)) * (0.84 + 0.16 * R) * (0.96 - 0.34 * P(f, 8, w)), I = r.point(T.x + N * fn(k), w, T.z + N * Ee(k), M / l, w * 0.673 + 0.053 * Ee(k * 3), [A, A * 0.92, A * 0.88]);
      M && x && r.idx.push(I - l - 2, I - 1, I, I - l - 2, I, I - l - 1);
    }
  }
  if (e === 0 && !o) for (let x = 0; x < 4; x++) {
    let w = x * 2.39 + t * 0.73;
    Xr(r, new yt(0, 0.27, 0), new yt(0.84 * fn(w), -0.21, 0.84 * Ee(w)), m * 0.67, 0.014, 3, 0.46);
  }
  let b = Jt(871 + t);
  if (e === 0 && !o) for (let x = 0; x < 4; x++) {
    let w = 0.9 + b() * Yr(1.4, f), T = 2.4 * x, v = 0.28 + b() * 0.8, S = g(w), M = S.clone().add(new yt(fn(T) * v, -0.15 + b() * 0.24, Ee(T) * v));
    Xr(r, S, M, 0.032, 6e-3, 3, 0.63);
  }
  let p = n() * Ys;
  for (let x = 0; x < h; x++) {
    let w = x / h, T = mt(f, 11.7, w), v = t === 3 ? 1.22 - 0.26 * w : t === 1 ? 0.93 : 1, S = (0.21 + 2.54 * (1 - w) ** 0.89) * v * (1 + 0.178 * s()), M = o ? [4, 3, 3][e] : [5, 3, 3][e] + (x % 3 === 0 && e !== 2 ? 1 : 0), k = p + x * 2.399;
    for (let R = 0; R < M; R++) {
      let N = k + (R + 0.25 * s()) * Ys / M, A = S * (0.94 + 0.17 * s()), I = T + (0.1 + 0.072 * (1 - w)) * s(), V = n(), E = V < 0.19 ? 0 : V < 0.55 ? 1 : V < 0.73 ? 2 : 3, B = mt(-0.205, 0.223, w) + 0.125 * s(), Q = 0.53 * s(), j = (0.56 + n() * 1.14) * (n() > 0.5 ? -1 : 1), H = (0.68 + 0.54 * n()) * mt(0.51, 1.14, w), L = g(I), J = fn(N), rt = Ee(N);
      if (!o && e === 0 && x < h*.75) {
        let Z = L.clone().add(new yt(J * A * 0.69, B * A * 0.69, rt * A * 0.69));
        Xr(r, L, Z, 0.041, 9e-3, 3, 0.6);
      }
      let ut = o ? 1 : [4,2,2][e], X = o ? 1 : [3,2,2][e], $ = (0.139 + A * 0.318) * (o ? [1.39, 1.86, 2.24] : [1.13, 1.45, 1.81])[e];
      for (let Z = 0; Z <= ut; Z++) for (let it = 0; it <= X; it++) {
        let D = Z / ut, F = it / X, W = D * A - 0.08, tt = (F - 0.58) * $, et = j * tt * (0.68 + 0.21 * D) + Q * A * D * D * 0.43 + $*.31*Ee(F*Wi)*Ee(D*2.7+.23), ct = L.x + J * W - rt * et, Y = L.z + rt * W + J * et, C = tt * 0.91 + A * (D * B - 0.083 * Ee(D * Wi)) - 0.054 * qi(F - 0.6), ot = H * (0.24 + 0.74 * D + 0.41 * F), st = [ot * 0.64, ot * 0.63, ot * 1.14], z = a.point(ct, I + C, Y, (E % 2 + D * 0.982 + 9e-3) * 0.5, (1 - (E >> 1) + 0.01 + F * 0.98) * 0.5, st, (0.09 + 0.91 * D) * (0.38 + 0.54 * w));
        Z && it && a.idx.push(z - X - 2, z - 1, z, z - X - 2, z, z - X - 1);
      }
    }
  }
  for (let x = 0; x < (d ? 2 : 4); x++) {
    let w = x * 2.39, T = 0.17 * fn(w), v = 0.17 * Ee(w), S = g(11.25);
    for (let M = 0; M < 4; M++) {
      let k = M === 1 || M === 2 ? 1 : 0, R = M < 2 ? -1 : 1, N = a.point(S.x + T * R * (1 - k * 0.67), 11.2 + k * 0.84, S.z + v * R * (1 - k * 0.67), 0.508 + k * 0.482, M < 2 ? 0.509 : 0.99, [0.68, 0.74, 0.96], 0.86);
      M === 3 && a.idx.push(N - 3, N - 2, N - 1, N - 3, N - 1, N);
    }
  }
  return { bark: r.finish(), bough: a.finish() };
}
var { abs: Ln, min: Zr, max: Ks, sin: Nn, cos: Zs, sqrt: _i, floor: Hi, PI: Xi } = Math, Cu = 2 * Xi;
function Yi(t, e) {
  let o = Jt(893193 + 702 * t), n = () => o() * 2 - 1, s = 0.21 + n() * 0.16, r = n() * 0.47, a = n() * Xi, f = o() * 5.17, u = [];
  for (let x = 0; x < 11; x++) {
    let w = a + x * 2.399, T = n() * 0.87, v = _i(1 - T * T);
    u.push([Zs(w) * v, T, Nn(w) * v, 0.79 + 0.21 * o()]);
  }
  let h = [0.9 + o() * 0.15, 0.74 + o() * 0.17, 0.89 + o() * 0.19], c = [24, 8, 2][e], i = [], m = [], g = [], d = [], y = /* @__PURE__ */ new Map(), l = [];
  function b(x, w, T) {
    let v = (x + c) * 4096 + (w + c) * 64 + T + c;
    if (y.has(v)) return y.get(v);
    let S = 1 / _i(x * x + w * w + T * T), M = x * S, k = w * S, R = T * S, N = Ks(Ln(M) / h[0], Ln(k) / h[1], Ln(R) / h[2]);
    for (let [J, rt, ut, X] of u) N = Ks(N, (J * M + rt * k + ut * R) / X);
    let A = 1 / (0.92 * N + 0.08);
    M *= A, k *= A, R *= A;
    let I = k + M * r + R * s + 0.075 * Nn(M * 3.1 + R * 3.3 + f), V = Nn(I * 9.38 + f), E = (1 - P(7e-3, 0.16, Ln(V))) * (0.036 + 0.056 * Ks(0, Nn(M * 9 - R * 5))), B = Nn(I * 12.7 - f), j = 1 + (0.047 * Nn(M * 5 + R * 4.3 + f) * Zs(k * 6.4 + R * 3.1) + 0.033 * Zs(M * 9.3 - R * 7.1 + k * 4.7 + a) + 0.014 * Zs(R * 24 - M * 17 + k * 12)) - E;
    M = M * j + r * 0.12 * k + 0.043 * B, k = k * j - 0.027 * V + 0.066 * M + 0.054 * R, R = R * j + 0.024 * B;
    let H = i.length / 3;
    i.push(M, k, R), y.set(v, H);
    let L = (0.24 + 0.76 * P(-0.32, 0.42, k)) * (1 - E * 4.83) * (0.947 + 0.053 * B);
    return g.push(L, L * 0.983, L * 0.974), d.push((Ln(M) > 0.73 ? R : M) * 0.52, (Ln(k) > 0.56 ? R : k) * 0.52), H;
  }
  for (let x = 0; x < 6; x++) {
    let w = x % 3, T = x < 3 ? 1 : -1, v = [];
    l.push(v);
    for (let S = 0; S <= c; S++) for (let M = 0; M <= c; M++) {
      let k = [0, 0, 0];
      k[w] = T * c, k[(w + 1) % 3] = (2 * M - c) * T, k[(w + 2) % 3] = 2 * S - c;
      let R = v.push(b(...k)) - 1;
      if (M && S) {
        let N = v[R - c - 2], A = v[R - c - 1], I = v[R], V = v[R - 1];
        (M + S) % 2 ? m.push(N, A, V, A, I, V) : m.push(N, A, I, N, I, V);
      }
    }
  }
  let p = new ce();
  return p.setAttribute("position", new re(i, 3)), p.setAttribute("color", new re(g, 3)), p.setAttribute("uv", new re(d, 2)), p.setIndex(m), p.computeVertexNormals(), p.computeBoundingSphere(), { geometry: p, faces: l, grid: c };
}
function Zi(t, e) {
  let { geometry: o, grid: n, faces: s } = Yi(t, e), r = o.attributes.position.count, a = new Float32Array(4 * r), f = new Float32Array(3 * r);
  if (e === 2) {
    f.set(o.attributes.normal.array);
    for (let u = 0; u < r; u++) {
      for (let h = 0; h < 3; h++) a[u * 4 + h] = o.attributes.position.array[u * 3 + h];
      a[u * 4 + 3] = o.attributes.color.getX(u);
    }
  } else {
    let u = Yi(t, e + 1), h = u.grid, c = n / h, i = u.geometry.attributes;
    for (let m = 0; m < 6; m++) for (let g = 0; g <= n; g++) for (let d = 0; d <= n; d++) {
      let y = s[m][g * (n + 1) + d], l = Zr(Hi(d / c), h - 1), b = Zr(Hi(g / c), h - 1), p = d / c - l, x = g / c - b, w = (l + b) % 2 ? Ks(0, p + x - 1) : Zr(p, x), T = b * (h + 1) + l, v = u.faces[m], S = v[T], M = v[T + 1], k = v[T + h + 2], R = v[T + h + 1], N = (A, I) => A[3 * S + I] * (1 - p - x + w) + A[3 * M + I] * (p - w) + A[3 * k + I] * w + A[3 * R + I] * (x - w);
      for (let A = 0; A < 3; A++) a[y * 4 + A] = N(i.position.array, A), f[y * 3 + A] = N(i.normal.array, A);
      a[y * 4 + 3] = N(i.color.array, 0);
    }
  }
  return o.setAttribute("parentRock", new de(a, 4)), o.setAttribute("parentNormal", new de(f, 3)), { rock: o };
}
function Ki(t) {
  let e = 1 + P(0.048, 0.116, t) + P(0.166, 0.301, t), o = e > 2 ? 0 : e > 1 ? 1 : 2;
  return { lod: o, density: K(e - 2 + o) };
}
var { abs: fo, min: Fn, max: dn, ceil: Kr, floor: Qs } = Math, uo = 48, Qr = 12, Jr = 32, m0 = [-78, -55, -43, -35, -28, -23, -17, -12, -8, -5, -3, 0, 3, 5, 8, 12, 17, 23, 28, 35, 43, 55, 78], $r = /* @__PURE__ */ new Map();
function h0(t) {
  if ($r.has(t)) return $r.get(t);
  let e = G(t), o = m0.map((n) => {
    let s = Dt(e, n), r = fo(n);
    return s[1] -= r <= 8 ? 0.58 : r <= 17 ? 1.54 : r <= 43 ? 5 : 9, s;
  });
  return $r.set(t, o), o;
}
function Qi() {
  let t = new Float32Array(uo * Jr), e, o, n, s, r, a = false;
  function f(h, c, i, m) {
    if (a = !h.userData.belowTrail, !a) return;
    e = c.elements, o = fo(e[0]) + fo(e[8]), n = fo(e[1]) + fo(e[9]), s = fo(e[3]) + fo(e[11]), r = fo(e[7]), t.fill(-2);
    let g = dn(-32, 4 * Qs((i - 12) / 4)), d = Fn(2555, i + m);
    for (let y = g; y < d; y += 4) {
      let l = h0(y), b = 0, p = 0, x = -1;
      for (let w = 0; w < l.length; w++) {
        let T = l[w], v = T[0], S = T[1], M = T[2], k = v * e[3] + S * e[7] + M * e[11] + e[15];
        if (k <= 2.6) {
          x = -1;
          continue;
        }
        let R = (1 + (v * e[0] + S * e[4] + M * e[8] + e[12]) / k) * uo * 0.5, N = (v * e[1] + S * e[5] + M * e[9] + e[13]) / k;
        if (x > 0) {
          let A = dn(0, Kr(Fn(R, b))), I = Fn(uo, Qs(dn(R, b))), V = dn(k, x);
          if (I > A && V < Qr * (Jr - 2)) {
            let E = uo * Kr((V + 2) / Qr), B = Fn(N, p) - 0.013;
            for (let Q = A; Q < I; Q++) t[E + Q] = dn(t[E + Q], B);
          }
        }
        x = k, b = R, p = N;
      }
    }
    for (let y = uo; y < t.length; y++) t[y] = dn(t[y], t[y - uo]);
  }
  function u(h) {
    if (!a) return false;
    let c = h.matrix.elements, i = c[12], m = c[14], g = h.spread, d = c[13] + h.tall, y = i * e[3] + d * e[7] + m * e[11] + e[15], l = g * s + h.tall * r, b = y - l;
    if (b < 31) return false;
    let p = i * e[1] + d * e[5] + m * e[9] + e[13] + g * n, x = p / (p > 0 ? b : y + l) + 9e-3, w = (i * e[0] + d * e[4] + m * e[8] + e[12]) / y, T = (g * o + fo(e[4]) * h.tall + fo(w) * l) / b, v = dn(0, Qs((1 + w - T) * uo * 0.5)), S = Fn(uo, Kr((1 + w + T) * uo * 0.5)), M = Fn(Jr - 1, Qs(b / Qr)) * uo;
    for (let k = v; k < S; k++) if (t[M + k] < x) return false;
    return true;
  }
  return { update: f, hidden: u };
}
var { abs: ze, sin: Ji, cos: g0, max: Js, min: e1, sqrt: tc, floor: b0 } = Math;
function t1(t, e) {
  let { w: o, h: n, d: s, r, u: a, yaw: f } = t, u = t.root ?? Dt(r, a), [h, c, i] = u, m = e ? t.species : b0(ze(67 * h + 19 * i)) % 4, g = e ? [o / 4.03, n / 12, o / 4.03] : [o, n, s], d = e ? f + h * 0.937 + i * 0.27 : f, y = new Bt().makeRotationY(d);
  y.scale(new yt(...g)), y.setPosition(h, t.root ? c : e ? c - 0.08 - 1.5 * P(10, 25, ze(a)) - 0.85 * P(32, 90, ze(a)) : c - 0.18 * n, i);
  let l = e ? tc(n * n + o * o) * 0.61 : Js(o, n, s) * 1.32, b = new nn(new yt(h, e ? c + n * 0.49 : c, i), l), p = e ? t.light : t.tone, x = new so(p, p * (0.97 + 0.052 * g0(h)), p * (0.986 + 0.04 * Ji(i * 0.828)));
  if (e && r.s > 1760) {
    let v = Or(r.s, h, i);
    x.r *= 1 + v * (1.71 + 0.28 * Ji(i * 0.19)), x.g *= 1 + v * 0.46, x.b *= 1 - v * 0.48;
  }
  let w = e ? o * 1.03 + 0.19 : l, T = e ? n * 1.06 + 0.16 : l;
  return { sphere: b, variant: m, tree: e, radius: l, matrix: y, tint: x, spread: w, tall: T, station: r.s, distant: !!t.distant, profile: e ? Ui(t) : 0 };
}
function ec(t) {
  return t.trees.map((e) => t1(e, true)).concat(t.stones.map((e) => t1(e, false)), (t.distant || []).map((e) => t1(e, true)));
}
function y0(t) {
  let e = 0, o = 0, n = -1e3;
  return (s, r, a, f) => {
    if (f !== "Auto" || ze(r - n) > 28) e = 0, o = 0;
    else {
      let u = t ? mt(66e3, 31500, a) : mt(152e3, 72500, a), h = s / u;
      e = mt(e, h, h > e ? 0.26 : 0.08), e > 1.025 ? o = e1(1, o + e1(0.069, 0.092 * (e - 1))) : e < 0.88 && (o = Js(0, o - 0.012));
    }
    return n = r, o;
  };
}
function $i(t, e, o, n, s, r, a) {
  let f = ze(t.x * o[0] + t.z * o[2]) * n.x + ze(t.y * o[5]) * n.y + ze(t.x * o[8] + t.z * o[10]) * n.z;
  return ze(t.x * s + t.y * r + t.z * a) <= e + f + 0.32;
}
function x0(t, e, o) {
  let n = e.elements, s = o.center, r = o.half, a = n[12] + n[0] * s.x + n[8] * s.z - t.center.x, f = n[13] + n[5] * s.y - t.center.y, u = n[14] + n[2] * s.x + n[10] * s.z - t.center.z;
  return $i(t.across, t.camera.right, n, r, a, f, u) && $i(t.upright, t.camera.top, n, r, a, f, u);
}
export function oc(t, e, o) {
  let n = [], s = new no(), r = new xo(), a = new Bt(), f = new so(), u = 0, h = 0, c = new ei(), i = new yt(), m = Qi(), g = y0(o);
  function d(M, k) {
    c.set(M.position, M.userData.subject), c.closestPointToPoint(k.sphere.center, true, i);
    let R = k.matrix.elements, N = R[12], A = R[13], I = R[14], V = i.x - N, E = i.z - I;
    return k.tree ? i.y > A + k.radius * 1.85 || i.y < A - 0.31 ? false : V * V + E * E < (k.radius * 0.35 + 0.49) ** 2 : k.radius > 0.4 && i.distanceToSquared(k.sphere.center) < (k.radius * 0.77 + 0.37) ** 2;
  }
  function y(M, k, R) {
    const rock = !!M.attributes.parentRock;
    if (M.attributes.bend || M.attributes.parentRock) {
      let A = new ce();
      A.index = M.index, Object.assign(A.attributes, M.attributes);
      let I = (V, E) => {
        let B = new H1(new Float32Array(E * R), E);
        A.setAttribute(V, B);
      };
      if (A.attributes.bend) I("treeVisibility", 1);
      else if (o) I("stoneBasis", 4), I("stoneScale", 2), I("waterline", 3);
      else {
        let V = new Vs(new Float32Array(9 * R), 9);
        // The shader samples rock in world space. Keep the vertex inputs
        // within WebGPU's eight-buffer limit when binding matrix columns.
        A.deleteAttribute("uv");
        for (let [E, B, Q] of [["stoneBasis", 4, 0], ["stoneScale", 2, 4], ["waterline", 3, 6]]) A.setAttribute(E, new As(V, B, Q));
      }
      M = A;
    }
    // At exactly 64 KiB r188 copies the entire rock matrix array into a
    // uniform buffer per pass. One unused slot selects vertex attributes.
    const N = new Is(M, k, R + Number(rock && !o));
    N.setColorAt(0, f);
    const extra = rock ? M.attributes.stoneBasis.data : M.attributes.treeVisibility;
    const data = N.instanceData = {capacity:R, keys:new Array(R), matrices:N.instanceMatrix.array,
      colors:N.instanceColor.array, extra, moved:false, changed:false,
      matrixRange:{start:0,count:0}, colorRange:{start:0,count:0}, extraRange:{start:0,count:0}};
    if(!o)data.reorder=(count=N.count)=>{
      // The reflection pass permutes all three streams before drawing.
      // The full count is needed by the main view, including the suffix.
      upload(N.instanceMatrix,data.matrixRange,count);
      upload(N.instanceColor,data.colorRange,count);
      upload(extra,data.extraRange,count);
    };
    return N.frustumCulled = false, N.visible = false, N.layers.enable(1), N.count = 0, N.renderOrder = k.name === "bough" ? 200 : 75, s.add(N), n.push(N), N;
  }
  function l(mesh, prop, density) {
    const index=mesh.count++, data=mesh.instanceData;
    // The survey owns immutable transforms, tints and river planes. Only
    // the fade and rock morph can change while a prop keeps its slot.
    if(data.keys[index]!==prop){
      data.keys[index]=prop;
      const m=prop.matrix.elements, color=prop.tint, j=index*3;
      for(let i=0,base=index*16;i<16;i++)data.matrices[base+i]=m[i];
      data.colors[j]=color.r; data.colors[j+1]=color.g; data.colors[j+2]=color.b;
      data.moved=true;
      if(!prop.tree){
        const attrs=mesh.geometry.attributes, wet=prop.wet;
        attrs.stoneBasis.setXYZW(index,m[0],m[2],m[8],m[10]);
        attrs.stoneScale.setXY(index,m[5],density);
        if(wet)attrs.waterline.setXYZ(index,wet[0],wet[1],wet[2]);
        else attrs.waterline.setXYZ(index,0,0,-1e4);
        data.changed=true;
        return;
      }
    }
    if(o&&!prop.tree){mesh.geometry.attributes.stoneScale.setY(index,density);return;}
    const array=data.extra.array, at=prop.tree?index:index*9+5, value=Math.fround(density);
    if(array[at]!==value){array[at]=value; data.changed=true;}
  }
  // r188 visits attributes once per render call. Explicit versions avoid
  // a second full upload after the first pass consumes the update range.
  let uploadFrame=0;
  function upload(attribute,range,count){
    const size=count*(attribute.stride||attribute.itemSize);
    if(range.frame===uploadFrame&&attribute.updateRanges.length&&range.count>=size)return;
    range.frame=uploadFrame;
    range.count=attribute.updateRanges.length?Math.max(size,range.count):size;
    attribute.updateRanges[0]=range;
    attribute.needsUpdate=true;
  }
  function b(M, k) {
    return Array.from({ length: 4 }, (R, N) => [0, 1, 2].map((A) => {
      let I = M(N, A);
      return Object.keys(I).map((V) => {
        let E = y(I[V], e[V], k);
        E.userData.variant = N;
        return E.userData.detail = A, E;
      });
    }));
  }
  let p = b((M, k) => Oi(M, k, o), o ? 512 : 2048), x = b(Zi, o ? 512 : 1024);
  // Share each visible profile's vertices and material. Keep separate
  // instance buffers because the sun also sees objects outside the view.
  const shadowBatches = [];
  let nearCamera;
  function casters(family) {
    if (o) return [];
    return family.map(variant => variant.map(profile => profile.map(mesh => {
      const {geometry, material, instanceData} = mesh;
      const caster = y(geometry, material, instanceData.capacity);
      geometry.computeBoundingBox();
      const box = geometry.boundingBox;
      caster.userData = {...mesh.userData, bounds: {
        center: box.getCenter(new yt()), half: box.getSize(new yt()).multiplyScalar(0.5)
      }};
      caster.layers.set(2);
      caster.castShadow = true;
      // Upload the union once. The near camera draws a prefix of that
      // buffer, regardless of which shadow pass Three renders first.
      const batch = {caster, near:0, total:0, queued:0,
        props:new Array(instanceData.capacity), fades:new Float32Array(instanceData.capacity)};
      caster.onBeforeShadow = (renderer, object, view, shadowCamera) => {
        caster.count = shadowCamera === nearCamera ? batch.near : batch.total;
      };
      caster.onAfterShadow = () => { caster.count = batch.total; };
      shadowBatches.push(batch);
      return batch;
    })));
  }
  const T = casters(p), v = casters(x);
  if (!o) for (let M of n) M.castShadow || (M.receiveShadow = true);
  t.add(s), s.userData.stands = true;
  function S(M, k, R, N = 0, A = 0, I = 0, V = null) {
    ++uploadFrame;
    const casterRange = R === "Ultra" ? 336 : 135;
    nearCamera = V?.camera;
    a.multiplyMatrices(k.projectionMatrix, k.matrixWorldInverse), r.setFromProjectionMatrix(a, k.coordinateSystem);
    let E = g(u, N, I, R), B = R === "Ultra" ? o ? 0.6 : 1.64 : o ? mt(0.46, 0.31, I) : R === "Speed" ? 0.64 : R === "High" ? 1.13 : mt(0.83, 0.62, I), Q = R === "Ultra" ? o ? 175 : 482 : o ? 142 : R === "Speed" ? 194 : R === "High" ? 345 : 230, j = Q * 1.36, H = (R === "Ultra" && !o ? 842 : o ? mt(392, 254, I) : mt(610, 452, I)) * (1 - E * 0.21), L = H * 1.28, J = (mt(Math.sqrt(R === "Ultra" && !o ? 188e4 : 84e4), o ? 204 : 550, I) * (1 - E * 0.32)) ** 2;
    m.update(k, a, N, j);
    const subjectRange=k.userData.filming?k.position.distanceTo(k.userData.subject):11;
    let rt = r.planes;
    function ut(X) {
      let $ = X.matrix.elements, Z = $[13] + X.tall * 0.46;
      for (let it = 0; it < 4; it++) {
        let D = rt[it], F = D.normal;
        if (F.x * $[12] + F.y * Z + F.z * $[14] + D.constant + (ze(F.x) + ze(F.z)) * X.spread + ze(F.y) * X.tall * 0.63 < 0) return true;
      }
      return false;
    }
    u = 0, h = 0;
    for (let X of n) X.count = 0;
    for (let X of M) {
      let $ = ze(X.userData.station + 40 - N) - 40;
      if ($ > L) continue;
      let it = $ > j && X.userData.outcrops ? X.userData.outcrops : X.userData.instances;
      for (let D of it) {
        let { sphere: F, tree: W, radius: tt, matrix: et, variant: Y } = D, C = ze(D.station - N), ot = W ? Q * e1(1, 0.57 + 0.031 * D.tall) : H;
        if (C >= (W ? ot * 1.36 : L)) continue;
        let st = F.center.distanceToSquared(k.position);
        if (st > ot * ot || !W && st > tt * tt * J) continue;
        let z = tc(st);
        const casts = V && !o && z < casterRange + tt;
        const hidden = !r.intersectsSphere(F) || W && ut(D) || k.userData.subject && z < subjectRange + tt && d(k, D) || z > 32 && m.hidden(D);
        if (hidden && !casts) continue;
        let O, nt;
        if(W){
          nt=D.profile;
          O=1-P(0.76,1,Js(z,C/1.36)/ot);
        }else{
          const rock=Ki(B * tt / Js(1,z) * (1 - E * P(8,51,z) * 0.41));
          nt=rock.lod; O=rock.density;
        }
        if (casts) for (const batch of (W ? T : v)[Y][nt]) {
          const at = batch.caster, bounds = at.userData.bounds;
          if (at.count + batch.queued >= at.instanceData.capacity) continue;
          if (x0(V, et, bounds)) l(at, D, O);
          else if (V.outer && x0(V.outer, et, bounds)) {
            batch.props[batch.queued] = D;
            batch.fades[batch.queued++] = O;
          }
        }
        if (hidden) continue;
        for (let at of (W ? p : x)[Y][nt]) at.count >= at.instanceData.capacity || l(at, D, O);
        h++;
      }
    }
    for (const batch of shadowBatches) {
      const at = batch.caster;
      batch.near = at.count;
      for (let index=0; index<batch.queued; index++) {
        const prop = batch.props[index];
        l(at, prop, batch.fades[index]);
        batch.props[index] = null;
      }
      batch.total = at.count;
      batch.queued = 0;
    }
    for (let X of n) {
      if (X.visible = X.count > 0, !X.visible) continue;
      if(!o){
        const data=X.instanceData;
        if(data.moved){
          upload(X.instanceMatrix,data.matrixRange,X.count);
          upload(X.instanceColor,data.colorRange,X.count);
          data.moved=false;
        }
        if(data.changed){
          upload(data.extra,data.extraRange,X.count);
          data.changed=false;
        }
      }
      X.castShadow || (u += X.geometry.index.count * X.count / 3);
    }
  }
  return { group: s, update: S, get triangles() {
    return u;
  }, get visible() {
    return h;
  } };
}
var jn = { west: -100, north: 1636, width: 80, length: 464, ppm: 6, speed: 7, tile: 320, datum: -336, units: 512 }, nc = [{ west: -296, north: 1040, width: 320, length: 256, ppm: 3, offset: 0 }, { west: -176, north: 448, width: 192, length: 192, ppm: 2, offset: 768 }], sc = [960, 1152];
function $s(t, e, o) {
  return t.s >= 516 && t.s <= 652 && e >= -85 && e <= 50 ? o - Ie : e >= -t.w ? 4 : t.s >= 1156 && t.s <= 1407 && -e > $o(t.s) - 0.6 && e >= -242 ? o - Ut : bo(t.s) && -e < Ce(t.s) + 12 ? o - pe(t.s) : 4;
}
function tr(t, e, o = 1) {
  let n = G(t), [s, r] = Je(n, e), [a, f] = Je(G(t - o), e), [u, h] = Je(G(t + o), e), [c, i] = Je(n, e - 0.5), [m, g] = Je(n, e + 0.5), d = u - a, y = h - f, l = m - c, b = g - i, p = (pe(t + o) - pe(t - o)) / Math.min(-0.5, l * y - b * d), x = -p * b, w = p * l;
  return [x, w, pe(t) - x * s - w * r];
}
function rc(t) {
  let { station: e, radius: o } = t;
  if (e >= 516 && e <= 652 && Math.abs(t.matrix.elements[13] - Ie) < o + 0.62) return [0, 0, Ie];
  if (!(e >= 1158 && e <= 1404 || bo(e))) return;
  let n = t.matrix.elements, s = n[12], r = n[14], a = G(e), f = (s - a.x) * a.c + (r - a.z) * a.n;
  if (!(f > -a.w + o * 0.67)) {
    if (Ts(e, f) && -f > $o(e) - o && Math.abs(n[13] - Ut) < o + 0.62) return [0, 0, Ut];
    if (!(!bo(e) || -f > Ce(e) + o + 2 || Math.abs(n[13] - pe(e)) > o + 0.62)) return tr(e, f);
  }
}
var { cos: Gn, sin: mo, abs: ls, PI: or } = Math, o1 = class {
  constructor() {
    this.xyz = [], this.st = [], this.light = [], this.idx = [], this.bend = [], this.drain = [], this.chart = [];
  }
  point(e, o, n, s = [1, 1, 1]) {
    return this.xyz.push(...e), this.st.push(o, n), this.light.push(...s), this.bend.push(0), this.xyz.length / 3 - 1;
  }
  quad(e, o, n, s, r, a = [0, 0, 1, 1], f = r) {
    let [u, h, c, i] = a, m = this.point(e, u, h, r);
    this.point(o, c, h, r), this.point(n, c, i, f), this.point(s, u, i, f), this.bend[m + 2] = this.bend[m + 3] = 1, this.idx.push(m, m + 1, m + 2, m, m + 2, m + 3);
  }
  geometry(e) {
    let o = new ce();
    return this.columns && (o.userData.columns = this.columns), o.setAttribute("position", new re(this.xyz, 3)), o.setAttribute("uv", new re(this.st, 2)), o.setAttribute("color", new re(this.light, 3)), this.drain.length && (o.setAttribute("drain", new re(this.drain, 4)), o.setAttribute("chart", new re(this.chart, 4))), ["bough", "bark", "grass", "flag"].includes(e) && o.setAttribute("bend", new re(this.bend, 1)), e === "bark" && o.setAttribute("treeVisibility", new de(new Float32Array(this.xyz.length / 3).fill(1), 1)), o.setIndex(this.idx), o.computeVertexNormals(), o.computeBoundingSphere(), o;
  }
}, He = [0.28, 0.62, 1.1, 1.65, 2.45, 3.8, 5.6, 8.2, 12, 17, 23, 30], p0 = [kn, ...Be], w0 = He.concat([22,24,26,28,29,4.7, 6.4, 7.3, 9.1, 10.1, 11, 13, 14, 15, 16, 18.3, 19.7, 21.2, 25, 27]).sort((t, e) => t - e), v0 = He.concat([4.7, 6.9, 9.5, 10.8, 13.25, 14.5, 15.75, 18.5, 20, 21.5, 25, 27.5]).sort((t, e) => t - e), T0 = He.concat([1.98, 2.9, 3.35, 4.25, 4.71, 5.14, 6.03, 6.48, 6.92, 7.35, 7.78, 8.65, 9.1, 9.6, 10.1, 10.6, 11.1, 11.55, 12.65, 13.4, 14.2, 15, 16, 19, 21]).sort((t, e) => t - e);
function M0(t, e, o, singleRow) {
  let n = [560,640,960,1040,1280,2e3,2080,2240].includes(e) ? w0 : He, s = e >= 1760 && e < 2320 ? v0 : e >= 1120 && e < 1440 ? T0 : He, r = t.road, a = o ? 10 : 16, f = a + 1 + s.length + n.length, u = o ? St : St * 2;
  r.columns = f;
  for (let h = singleRow ?? 0; h <= (singleRow ?? u); h++) {
    let c = G(e + St * h / u), i = Ps(c), m = p0.find((g) => ls(g.s - c.s) < g.width + 22);
    for (let g = 0; g < f; g++) {
      let d = g - s.length, y = d < 0 ? -c.w - s[-d - 1] : d > a ? c.w + n[d - a - 1] : c.w * (2 * d / a - 1), l = ls(y) - c.w, b = 0.5 + y * 0.5 / c.w, p = 8e-3 * mo(c.s * 0.49 + y * 0.4) + 0.011 * mo(c.s * 0.16 + y * 0.71), x = (0.98 + 0.08 * Gn(c.s * 0.31 + y * 1.68) + 0.055 * mo(c.s * 0.64 + y) + 0.075 * mo(c.s * 0.098)) * (1 - 0.21 * c.f), w = i[2];
      if (l > 0) {
        let A = $t(c, y);
        w = K(($t(c, y + 0.77) + $t(c, y - 0.77) - 2 * A) * 1.6, -1, 1);
      }
      let [T, v] = Hr(e, c.s, y), S = Dt(c, y);
      if (S[1] -= ys(c, y, P(23.5, 32.5, ls(y)) * 6), m && l > 0 && y * (m.u ?? 1) > 0) {
        let [A, , I] = S, V = ws(m, A, I), E = ls(ps(m, A, I)), B = 0.56 * m.width + P(0, m.reach, V) * 1.71, Q = 1 - P(B * 0.5, B + 2.18, E + to(A * 0.55, I * 0.55) * 1.14), j = P(-4, 0, V) * (1 - P(m.reach, m.reach + 4.4, V));
        x *= 1 - 0.56 * Q * j * P(0.06, 1.08, l);
      }
      let M = d < 0 ? s !== He && (c.s === 1120 || c.s === 1440 || c.s === 1760 || c.s === 2320) : d > a && n !== He && (h === 0 || h === u), k = M ? d < 0 ? s[-d - 1] : n[d - a - 1] : 0;
      if (M && !He.includes(k)) {
        let A = He.findIndex((j) => j > k), I = d < 0 ? -1 : 1, V = He[A - 1], E = He[A], B = Dt(c, I * (c.w + V)), Q = Dt(c, I * (c.w + E));
        B[1] -= P(23.5, 32.5, c.w + V) * 6, Q[1] -= P(23.5, 32.5, c.w + E) * 6;
        for (let j = 0; j < 3; j++) S[j] = mt(B[j], Q[j], (k - V) / (E - V));
      }
      if(y < -c.w) S[1]=shapeBank(c.s,l,S[1]);
      let R = r.point(S, b + p, c.s / 7 + 0.032 * mo(y * 1.32 + c.s * 0.11), [x, T, v]), N = P(123, 135, c.s - 2400 + 0.051 * y * y);
      r.drain.push(y / c.w * (1 - 0.83 * N) + 1.23 * N, c.s, i[0], i[1]), r.chart.push(c.c, c.n, w, $s(c, y, S[1])), singleRow===undefined && h && g && r.idx.push(R - f - 1, R - f, R, R - f - 1, R, R - 1);
    }
  }
}
function Cn(t, e, o, n, s, r, a) {
  let [f, u, h] = (route?surveyPos:Re)(e, o), c = 6;
  for (let i = 0; i < c; i++) {
    let m = 2 * or * i / c, g = 2 * or * (i + 1) / c, d = [f + n * Gn(m), u + s, h + n * mo(m)], y = [f + n * Gn(g), u + s, h + n * mo(g)];
    t.quad(y, d, [d[0], u + r, d[2]], [y[0], u + r, y[2]], a);
  }
}
function S0(t, e) {
  let o = e.signs.filter((n) => n.type === "timber");
  for (let n = 0; n < o.length; n++) {
    let { r: s, u: r, h: a } = o[n], f = [0.74, 0.64, 0.52];
    if (Cn(t, s, r, 0.088, -0.39, a, f), n === 0) continue;
    let u = o[n - 1];
    for (let h of [0.28, 0.65]) {
      let c = Re(u.r, u.u), i = Re(s, r), m = ([g, d, y], l) => [g, d + h + 0.064 * mo(l), y + 0.056 * Gn(l)];
      for (let g = 0; g < 6; g++) {
        let d = g * or / 3, y = (g + 1) * or / 3;
        t.quad(m(c, d), m(c, y), m(i, y), m(i, d), f, [g / 6, 0, (g + 1) / 6, 2.4]);
      }
    }
  }
}
function A0(t, e) {
  S0(t.bark, e);
  for (let { r: o, u: n, type: s, side: r, h: a } of e.signs) if (s === "flag") {
    placeFlag(t,o,n,a,Cn,Re,Dt);
  } else courseHardware(t,{type:s,r:o,u:n,side:r},Dt,oe);
}
function ic(t, e) {
  let o = Bi(t), n = {}, s = {};
  for (let r of ["road", "bark", "grass", "flag", "board", "post", "gate", "finish", "timber", "iron", "masonry", "arch", "steel", "deck", "fasteners", "hangers","strands","lakeWood","lakeMetal"]) n[r] = new o1();
  M0(n, t, e), A0(n, o), ki(n, t, St, e), Di(n, t, St, e), _e.s >= t && _e.s < t + St && Pi(n.arch, n.grass, e);
  for(const fall of p0)if(fall!==ne && fall.s>=t && fall.s<t+St) cascadeBed(n.arch,fall,Tc,P);
  for (let [r, a] of Object.entries(n)) a.xyz.length && (s[r] = a.geometry(r));
  return { station: t, geometry: s, instances: ec(o) };
}
// Build the analytic centerline after worker transfer. All ten vertices in
// each radial ring share an axis, so triangle edges cannot break the line.
export function hangerAxes(pos) {
  const axis=new Float32Array(pos.length/3*4);
  for(let offset=0;offset<pos.length;offset+=30){
    let x=0,y=0,z=0;
    for(let i=offset;i<offset+30;i+=3){
      x+=pos[i]; y+=pos[i+1]; z+=pos[i+2];
    }
    x/=10;y/=10;z/=10;
    const radius=Math.hypot(pos[offset]-x,pos[offset+2]-z);
    for(let j=offset/3*4;j<offset/3*4+40;j+=4){
      axis[j]=x;axis[j+1]=y;axis[j+2]=z;axis[j+3]=radius;
    }
  }
  return axis;
}
function cc({ station: t, geometry: e, instances: o }, n, s) {
  let r = new no();
  if (t >= 480 && t <= 640 || t >= 1120 && t < 2320) for (let a of o) a.tree || (a.wet = rc(a));
  r.userData = { station: t, instances: o, outcrops: o.filter((a) => !a.tree && a.radius > 0.26) };
  for (let [a, f] of Object.entries(e)) {
    if(a==="grass"){
      r.userData.archTufts=f.attributes;
      continue;
    }
    let u = new ro(f,n[a]);
    if(a==="deck")u.name="Plank deck";
    if(a==="strands")u.name="Bridge hangers";
    if(a==="hangers"){
      u.name="Bridge hangers";
      if(!s) f.setAttribute("cableAxis",new re(hangerAxes(f.attributes.position.array),4));
    }
    s || (u.receiveShadow = true, u.castShadow = true, u.layers.enable(2)), (a !== "road" || t >= 1120 && t <= 1360) && u.layers.enable(1), r.add(u);
  }
  return r;
}
async function ac(t, e, o) {
  let n = [];
  try {
    for (let s of t) {
      if (s.userData.station > e + 3.5 * St) continue;
      let r = s.visible, a = s.children.filter((f) => f.frustumCulled);
      n.push({ group: s, visible: r, culled: a }), s.visible = true;
      for (let f of a) f.frustumCulled = false;
    }
    await o();
  } finally {
    for (let { group: s, visible: r, culled: a } of n) {
      s.visible = r;
      for (let f of a) f.frustumCulled = true;
    }
  }
}
async function lc(t, e) {
  let o = /* @__PURE__ */ new Set(), n = /* @__PURE__ */ new Map();
  function s(r) {
    n.has(r) || n.set(r, [r.visible, r.frustumCulled]), r.visible = true, r.frustumCulled = false;
  }
  try {
    // A track may hide entire districts before the first frame. Compile
    // one mesh per material and vertex layout, including nested groups.
    if (track.load) t.traverse(mesh=>{
      if(!mesh.isMesh||!mesh.userData.coursePack)return;
      const key=[mesh.material.id,!!mesh.isInstancedMesh,!!mesh.instanceColor,
        ...Object.entries(mesh.geometry.attributes).map(([name,a])=>name+a.itemSize)].join('/');
      if(o.has(key))return;
      o.add(key);
      for(let node=mesh;node&&node!==t;node=node.parent)s(node);
    });
    for (let r of t.children) if (r.userData.stands) {
      s(r);
      for (let a of r.children) a.castShadow || s(a);
    } else if (r.userData.watercourse) o.has(r.material) || (s(r), o.add(r.material));
    else if (r.isGroup && (r.userData.station != null || r.userData.aviation)) for (let a of r.children) !a.isMesh || o.has(a.material) || (s(r), s(a), o.add(a.material));
    await e();
  } finally {
    for (let [r, [a, f]] of n) Object.assign(r, { visible: a, frustumCulled: f });
  }
}
var n1 = 30;
function R0({ station: t, geometry: e, instances: o }) {
  let n = new Float64Array(o.length * n1);
  for (let a = 0; a < o.length; a++) {
    let f = o[a], u = a * n1;
    f.matrix.toArray(n, u), f.sphere.center.toArray(n, u + 16), f.tint.toArray(n, u + 19), n[u + 22] = f.radius, n[u + 23] = f.spread, n[u + 24] = f.tall, n[u + 25] = f.station, n[u + 26] = f.variant, n[u + 27] = +f.tree, n[u + 28] = +f.distant, n[u + 29] = f.profile;
  }
  let s = [n.buffer], r = [];
  for (let [a, f] of Object.entries(e)) {
    let u = {};
    for (let [c, i] of Object.entries(f.attributes)) u[c] = [i.array, i.itemSize], s.push(i.array.buffer);
    let h = f.index.array;
    s.push(h.buffer), r.push({ name: a, attributes: u, index: h, bounds: f.boundingSphere, columns: f.userData.columns });
  }
  return [{ station: t, props: n, pieces: r }, s];
}
function I0({ station: t, props: e, pieces: o }) {
  let n = {}, s = [];
  for (let r = 0; r < e.length; r += n1) {
    let a = e[r + 22];
    s.push({ matrix: new Bt().fromArray(e, r), sphere: new nn(new yt().fromArray(e, r + 16), a), tint: new so().fromArray(e, r + 19), radius: a, spread: e[r + 23], tall: e[r + 24], station: e[r + 25], variant: e[r + 26], tree: !!e[r + 27], distant: !!e[r + 28], profile: e[r + 29] });
  }
  for (let { name: r, attributes: a, index: f, bounds: u, columns: h } of o) {
    let c = n[r] = new ce();
    for (let [i, [m, g]] of Object.entries(a)) c.setAttribute(i, new de(m, g));
    c.setIndex(new de(f, 1)), c.boundingSphere = new nn().copy(u), h && (c.userData.columns = h);
  }
  return { station: t, geometry: n, instances: s };
}
function h2(t, e) {
  for (let o = -St; o < 2560; o += St) e(...R0(ic(o, t)));
}
async function uc(t, e, o = false) {
  let n = [], s = () => St * (n.length - 1);
  if (e && !o && typeof Worker < "u") {
    let r, a;
    try {
      r = new Worker(e, { type: "module", name: "Eagle Pass track" }), await new Promise((f, u) => {
        let h = () => {
          clearTimeout(a), a = setTimeout(u, 1e4);
        };
        r.onerror = r.onmessageerror = u, r.onmessage = ({ data: c }) => {
          try {
            if (c.station !== s()) throw Error("Missing track section");
            n.push(I0(c)), s() >= 2560 ? f() : h();
          } catch (i) {
            u(i);
          }
        }, h(), r.postMessage({ type: "track", portable: t });
      });
    } catch (f) {
      console.warn("Preparing remaining track locally", f?.message || "Worker unavailable");
    } finally {
      clearTimeout(a), r?.terminate();
    }
  }
  for (; s() < 2560; ) o || await new Promise((r) => setTimeout(r, 0)), n.push(ic(s(), t));
  return n;
}
var D0 = new yt(0, 1, 0), qo = new yt(), qn = new yt(), us = new Bt(), fc = new q1(), nr = new eo(), V0 = new oo(), sr = new yt(), E0 = new X1(1, 1, 1), P0 = new K1(1, 14, 9), Xt = 16342028, Ct = 1776416, mn = 2170394, ue = 10266030, Ot = 4606031, Ye = 15197663, Yt = class {
  constructor() {
    this.xyz = [], this.color = [], this.indices = [], this.st = [], this.normal = [];
  }
  geometry(e, o, n = 0.63, s = 0.01) {
    let r = new so(o), { position: a, normal: f } = e.attributes, u = e.index.array, h = this.xyz.length / 3;
    fc.getNormalMatrix(us);
    for (let c = 0; c < a.count; c++) qo.fromBufferAttribute(a, c).applyMatrix4(us), this.xyz.push(qo.x, qo.y, qo.z), qo.fromBufferAttribute(f, c).applyMatrix3(fc).normalize(), this.normal.push(qo.x, qo.y, qo.z), this.color.push(r.r, r.g, r.b), this.st.push(n, s);
    for (let c = 0; c < u.length; c++) this.indices.push(h + u[c]);
    return this;
  }
  shaped(e, o, n, s, r, a, f) {
    return sr.set(...o), nr.setFromEuler(V0.set(...s)), qn.set(...n), us.compose(sr, nr, qn), this.geometry(e, r, a, f);
  }
  box(e, o, n, s = [0, 0, 0], r, a) {
    return this.shaped(E0, e, o, s, n, r, a);
  }
  oval(e, o, n, s = [0, 0, 0], r, a) {
    return this.shaped(P0, e, o, s, n, r, a);
  }
  rod(e, o, n, s, r = n, a = 0.48, f = 0.14, u = 8) {
    let h = new yt(...e), c = new yt(...o);
    sr.lerpVectors(h, c, 0.5), qn.subVectors(c, h);
    let i = qn.length();
    return nr.setFromUnitVectors(D0, qn.normalize()), us.compose(sr, nr, qn.set(1, i, 1)), this.geometry(new Z1(r, n, 1, u), s, a, f);
  }
  ring(e, o, n, s, r, a, f = 36, u = 7, h = [0, Math.PI / 2, 0]) {
    return this.shaped(new Q1(o, n, u, f), e, [1, 1, 1], h, s, r, a);
  }
  shell(e, o, n = 0.48, s = 0.01, r = false, a = 16, f = 0.85) {
    let u = [], h = [], c = (m) => Math.sign(m) * Math.abs(m) ** f;
    for (let m = 0; m < e.length; m++) {
      let [g, d, y, l, b] = e[m];
      for (let p = 0; p < a; p++) {
        let x = p * 2 * Math.PI / a, w = b * c(Math.sin(x));
        if (u.push(g + l * c(Math.cos(x)), r ? d + w : d, r ? y : y + w), m) {
          let T = m * a + p, v = m * a + (p + 1) % a;
          r ? h.push(T - a, v - a, v, T - a, v, T) : h.push(T - a, T, v, T - a, v, v - a);
        }
      }
    }
    let i = new ce();
    return i.setAttribute("position", new re(u, 3)), i.setIndex(h), i.computeVertexNormals(), us.identity(), this.geometry(i, o, n, s);
  }
  build() {
    let e = new ce();
    for (let [o, n, s] of [["position", this.xyz, 3], ["normal", this.normal, 3], ["color", this.color, 3], ["uv", this.st, 2]]) e.setAttribute(o, new re(n, s));
    return e.setIndex(this.indices), e.computeBoundingSphere(), e;
  }
};
function Wn(t, e, o) {
  let n = new Is(e, o, 1);
  return n.frustumCulled = false, n.visible = false, n.setColorAt(0, new so(1, 1, 1)), n.instanceMatrix.setUsage(yo), t.add(n), n;
}
function Zt(t, e) {
  t.visible = true, t.setMatrixAt(0, e), t.instanceMatrix.needsUpdate = true;
}
var { sin: mc, cos: L0 } = Math;
function hc(t, e) {
  let o = 594 - 0.173 * (t - 555), n = (t - 563) * 0.364 + 0.32 * mc(e * 1.7), s = 8.58 + P(553, 602, t) * 9.1 + (1 - P(423, 527, t)) * 26 + 0.27 * L0(e * 1.64), r = G(o);
  return { x: r.x + r.c * n, y: r.h + s, z: r.z + r.n * n, heading: r.a + 2.035, bank: -0.134 + 0.153 * mc(0.95 * e), offset: n, along: o };
}
var { sin: Pe, cos: Le, PI: rr, abs: S2 } = Math, te = 1515563, s1 = 2635329, Wo = 9213086, gc = 2314602, hn = 16730893, gn = 16116694, xc = 16758049, ir = 2 * rr;
function bc(t) {
  let e = new Yt(), o = t ? 4 : 3, n = t ? 1.06 : 5.63;
  for (let s = 0; s < o; s++) {
    let r = ir * s / o, a = (f, u, h, c) => {
      let i = (f + u) * 0.5 * n;
      e.box([i * Le(r), 0, i * Pe(r)], [(u - f) * n, t ? 0.046 : 0.075, h], c, [0, -r, 0], 0.46, 0.29);
    };
    a(0.016, 0.14, t ? 0.09 : 0.14, Wo), a(0.14, 0.86, t ? 0.15 : 0.29, te), a(0.86, 0.90, t ? 0.15 : 0.29, gn), a(0.90, 0.95, t ? 0.15 : 0.29, te), a(0.95, 1, t ? 0.15 : 0.29, xc);
  }
  return e.build();
}
var pc = [[16729618, 16110988, 2504261, 16742672], [489610, 16777178, 865092, 1958331], [16294681, 16773055, 9836603, 15218976]];
function F0(t, e) {
  let o = new Yt(), n = [[0, 1.32], [2, 2.56], [5, 4.87], [8, 7.32], [11, 8.85], [14, 9.3], [16.4, 8.91], [18.7, 7.74], [20.6, 5.92], [22.1, 3.54], [22.7, 0]], s = n.map((u, h) => {
    let [c, i] = n[h - 1] || u, [m, g] = n[h + 1] || u;
    return (i - g) / (m - c);
  }), r = pc[t], a = 16, f = e ? 2 : 4;
  for (let u = 1; u < n.length; u++) {
    let [h, c] = n[u - 1], [i, m] = n[u];
    for (let g = 0; g < a; g++) {
      let d = u === 1 || u === 10 ? 2 : u === 2 || u === 8 ? 1 : u === 3 || u === 7 ? g % 2 ? 0 : 1 : g % 4 === 0 ? 3 : 0, y = new so(r[d]), l = o.xyz.length / 3;
      for (let b = 0; b <= f; b++) {
        let p = b / f, x = (g + p) * ir / a, w = Pe(p * rr), T = x - 0.127 * Le(p * rr);
        for (let [S, M, k] of [[h, c, s[u - 1]], [i, m, s[u]]]) {
          let R = new yt(Le(T), k, Pe(T)).normalize(), N = M * (0.987 + 0.022 * w), A = (0.71 + 0.32 * w) * (0.56 + 0.44 * P(0, 15, S));
          o.xyz.push(N * Le(x), S, N * Pe(x)), o.normal.push(...R.toArray()), o.color.push(y.r * A, y.g * A, y.b * A), o.st.push(0.75, 0.018);
        }
        let v = l + 2 * b;
        b && o.indices.push(v - 2, v - 1, v, v, v - 1, v + 1);
      }
    }
  }
  o.box([0, -3.15, 0], [1.95, 1.34, 1.72], 8210723), o.box([0, -2.55, 0], [2.07, 0.2, 1.86], te), o.rod([0, -1.63, 0], [0, -0.75, 0], 0.21, xc, 0.04, 0.55, 0.06, 6);
  for (let u of [-1, 1]) for (let h of [-1, 1]) o.rod([u * 0.84, -2.64, h * 0.76], [u * 0.98, 0.22, h * 0.98], 0.049, te, 0.044, 0.4, 0.12, 4);
  balloonDetails(o,e);return o.build();
}
function yc(t,portable) {
  let e = new Yt(), o = (n, s, r, a, f, u, h) => e.shell([[0, n, 0, r, a], [0, s, 0, r, a]], f, u, h, false, 16, 0.39);
  e.shell([[0, -5.34, 0, 0.1, 0.1], [0, -5.32, 0, 1.47, 1.04], [0, -5.08, 0, 1.78, 1.21], [0, -4.59, 0, 1.91, 1.32], [0, -4.12, 0, 1.95, 1.32]], t, 0.29, 0.12, false, 16, 0.4), o(-4.14, -2.62, 1.94, 1.302, 1915729, 0.087, 0.56), o(-3.01, -2.72, 1.95, 1.307, 5011588, 0.13, 0.61), o(-4.34, -4.21, 1.972, 1.356, gn, 0.36, 0.15), o(-4.16, -4.05, 1.97, 1.34, s1, 0.24, 0.68), o(-2.78, -2.5, 1.984, 1.344, t, 0.32, 0.16), e.box([0, -2.47, 0], [3.57, 0.14, 2.38], gn, [0, 0, 0], 0.47, 0.18), e.box([0, -5.33, 0], [2.67, 0.17, 1.69], te);
  for (let n of [-1, 1]) {
    let s = 1.31 * n;
    for (let r of [-1.46, -0.57, 0.57, 1.46]) e.box([r, -3.39, s], [0.084, 1.55, 0.088], te);
    e.box([0, -3.88, s], [3.13, 0.061, 0.099], Wo), e.box([0, -4.09, s], [0.065, 2.32, 0.1], te);
    for (let r of [-1.56, -1.27, -0.98]) e.box([r, -4.65, s], [0.116, 0.41, 0.071], gn, [0, 0, -0.4]);
    e.box([1.943 * n, -3.35, 0], [0.072, 1.44, 0.084], te);
    for (let r of [-0.87, 0.87]) e.box([1.87 * n, -3.46, r], [0.09, 1.6, 0.089], s1), e.rod([1.28 * n, -2.42, r], [0.25 * n, -1.77, r * 0.31], 0.084, Wo);
    e.box([0.62 * n, -0.11, 0], [0.27, 0.41, 0.35], s1);
  }
  return e.rod([0, -1.96, 0], [0, -0.12, 0], 0.136, Wo), e.box([0, -0.21, 0], [1.81, 0.22, 0.35], te), e.box([0, -1.84, 0], [0.99, 0.23, 0.74], te), gondolaDetails(e,portable),e.build();
}
function j0(t) {
  let e = new Yt(), o = 6901303, n = 3747109, s = 4278609, r = 9204049, a = 24, f = 2.86, u = ir / a;
  for (let h of [-0.857, 0.857]) {
    let c = (i, m) => [m * Le(i), m * Pe(i), h];
    for (let i = 0; i < a; i++) {
      let m = i * u;
      e.box(c(m, f - 0.27), [0.39, 0.705, 0.235], i % 2 ? o : 6179126, [0, 0, m], 0.73, 2), e.box(c(m, f - 0.019), [0.117, 0.765, 0.258], s, [0, 0, m], 0.34, 0.66), i % 3 === 0 && (e.box(c(m, 1.533), [2.46, 0.21, 0.24], r, [0, 0, m], 0.81, 2), t || e.box(c(m, 1.99), [0.134, 0.256, 0.265], s, [0, 0, m], 0.34, 0.73), t || e.rod(c(m, 2.56), [2.56 * Le(m), 2.56 * Pe(m), h * 1.25], 0.087, s, 0.081, 0.53, 0.52, 6)), !t && i % 3 !== 0 && e.box([2.62 * Le(m), 2.62 * Pe(m), h * 1.144], [0.104, 0.104, 0.049], s, [0, 0, m], 0.37, 0.68);
    }
    e.rod([0, 0, h * 0.67], [0, 0, h * 1.26], 0.61, n, 0.51, 0.71, 0.23, 12);
  }
  for (let h = 0; h < a; h++) {
    let c = u * h;
    e.box([f * Le(c), f * Pe(c), 0], [0.57, 0.108, 1.76], h % 3 === 0 ? r : o, [0, 0, c + 0.31], 0.54, 2), e.box([(f - 0.29) * Le(c), (f - 0.29) * Pe(c), 0], [0.108, 0.73, 1.69], n, [0, 0, c], 0.51, 2);
  }
  millWheelDetails(e,t);return e.build();
}
function C0(t, e, o) {
  if (e) return { name: "airframe" };
  let n = new jo({ side: Lo });
  n.name = "airframe";
  let s = Kt("color", "vec3"), r = q(1.2, 1.8, Ft().y), a = q(is[1] - 0.59, is[1] + 1.11, Gt.y).oneMinus().mul(r);
  return n.colorNode = wt(() => {
    let f = s.toVar();
    return we(r.greaterThan(0.5), () => {
      let u = We, h = Ge(u.xy), c = ft(Es(u.y, u.x).mul(1.91).add(u.z.mul(0.37)), h.mul(0.386).add(u.z.mul(0.13))), i = bt(o, c).level(Ge(t.eye.sub(Gt)).mul(0.062).add(1.63)).rgb, m = q(0.71, 0.95, u.z.abs()).mul(0.36).add(0.64).mul(q(0.38, 1.24, h).mul(0.5).add(0.5));
      f.mulAssign(i.mul(1.98).add(0.18).mul(a.mul(-0.6).add(1)).mul(m));
    }), f;
  })(), n.roughnessNode = Ft().x.sub(a.mul(0.277)), n.metalnessNode = Ft().y.sub(r.mul(2)), n.emissiveNode = s.mul(r.mul(-0.14).add(0.17)), n.outputNode = wt(() => Pt(t.aerial(ae.rgb.mul(t.cloudLight(Gt).toVarying("vFlyingLight")), Gt), 1))(), n;
}
function wc(t, e, o, n) {
  let s = C0(e, o, n), r = new no();
  r.userData.aviation = true;
  let a = (v) => {
    let S = Wn(r, v, s);
    return S.layers.enable(1), S;
  }, f = a(rescueHelicopter(Yt, o)), u = a(bc(false)), h = a(bc(true)), c = pc.map((v, S) => a(F0(S, o))), i = [a(yc(16071692,o)), a(yc(16753422,o))], m = a(j0(o)), g = [[-17.5, 6.7, -106], [38, 16, -154], [-67, 43, -210]], d = new Bt(), y = new Bt(), l = new Bt(), b = new oo(), p = new xo(), x = new Bt(), w = new nn();
  if(!o)for(const part of [f,u,h]){part.layers.enable(2);part.castShadow=true}
  t.add(r);
  function T(v, S) {
    let M = S.time, k = S.station;
    const filming=S.cameraView==="drone";
    for (let N of r.children) N.visible = false;
    if (r.visible = filming || k < 220 || k >= 385 && k < 632 || k >= 1776 && k < 2144, !r.visible || (p.setFromProjectionMatrix(x.multiplyMatrices(v.projectionMatrix, v.matrixWorldInverse), v.coordinateSystem), k >= (filming?1710:1930) && (w.center.fromArray(is), w.radius = 3.38, p.intersectsSphere(w) && (d.makeRotationFromEuler(b.set(0, -Ur.a, M * ir / (0.8 * 24), "YXZ")).setPosition(...is), Zt(m, d)), k >= (filming?2330:2080)))) return;
    if (k >= (filming?1610:1776)) {
      for (let N = 0; N < 2; N++) {
        let { position: A, swing: I } = wi(M, N * 2 - 1, k, S.cameraView === "tour");
        w.center.fromArray(A), w.center.y -= 2.73, w.radius = 3.81, p.intersectsSphere(w) && (d.makeRotationFromEuler(b.set(9e-3 * Le(M * 0.81 + N), -Pr.a, I, "YXZ")), Zt(i[N], d.setPosition(...A)), S.cabins = (S.cabins || 0) + 1);
      }
      return;
    }
    if (k < (filming?380:220)) {
      for (let [N, [A, I, V]] of g.entries()) {
        let E = M * 0.17 + N * 1.63, B = A + 3.46 * Pe(E), Q = I + 1.79 * Le(E * 0.56), j = V + 0.94 * Pe(E * 0.78);
        w.center.set(B, Q + 9, j), w.radius = 15, p.intersectsSphere(w) && (d.makeRotationFromEuler(b.set(0.015 * Pe(E), E * 0.21, 0.022 * Le(E))), Zt(c[N], d.setPosition(B, Q, j)));
      }
      return;
    }
    if(filming && k>970)return;
    let R = hc(k, M);
    w.center.set(R.x, R.y, R.z), w.radius = 8.1, p.intersectsSphere(w) && (S.flyby = [R.x, R.y, R.z], y.makeRotationFromEuler(b.set(-0.087, -R.heading, R.bank, "YXZ")).setPosition(R.x, R.y, R.z), Zt(f, y), d.makeRotationY(M * 37.18).setPosition(0, 1.98, 0), Zt(u, d.premultiply(y)), l.makeRotationZ(-rr * 0.5).setPosition(0.39, 1.29, 7.04), Zt(h, d.makeRotationY(M * 94.13).premultiply(l).premultiply(y)));
  }
  return { group: r, update: T };
}
function cr(t, e, o, n, packed) {
  let s = Ht(e.y).oneMinus(), r = xt(t.negate(), t.sub(0.24)).mul(s.mul(s).mul(1.63).add(1)), a = It(Mt(1).sub(r.mul(0.5))), f = a.mul(a), u = f.mul(f).oneMinus().toVar(), h = Gt, { north: c, west: i, width: m, length: g, ppm: d, tile: y, datum: l, units: b } = jn;
  return we(u.lessThan(0.999).and(h.z.lessThan(-c)).and(h.z.greaterThan(-c - g)).and(o.z.sub(h.z).greaterThan(8)), () => {
    let p = m * d, x = g * d, w = ft(y + 4, x + 1), T = ft((p - y - 4) / m, y / g), v = ft(255 * 256 / b, 255 / b), S = (k) => {
      let R = lt(o, h, k), A = ft(R.x.sub(i), R.z.negate().sub(c)).mul(T).clamp(ft(0.5), ft(p - y - 4.5, y - 0.5)), I = w.add(A).div(ft(p, x + y + 2)), V = packed
        ? ft(bt(n,A.add(packed.start).mul(packed.scale)).level(0).r,
             bt(n,A.add(packed.other).mul(packed.scale)).level(0).r)
        : bt(n, I).level(0).gb;
      return zt(V, v).add(l).sub(R.y);
    }, M = xt(S(0.31), xt(S(0.53), S(0.75)));
    u.assign(xt(u, q(0.03, 0.34, M)));
  }), u;
}
// These custom fragments bypass the standard material lighting path.
// Keep skylight, ambient fill and the reflected scene separate from sunlight.
function directShade(light,strength){
  return lt(Mt(1),light.daylight,strength)
}
export function waterMaterials(t, e, o, n, s, ripples) {
  let r = { side: Lo, roughness: 0.083, ior: Ls, transparent: true, depthWrite: true, forceSinglePass: true, blending: L1, blendSrc: j1, blendDst: C1, blendSrcAlpha: F1, blendDstAlpha: N1 }, a = new vo(r), f = new vo(r), u = new jo({ side: Lo, roughness: 0.32, transparent: true, depthWrite: true, forceSinglePass: true }), h = Gt, c = Kt("color", "vec3"), i = t.time, m = (v) => bt(t.weather, v).level(0);
  // Two travelling fields provide broad swell and wind-ripple detail.
  // Hardware mip selection attenuates tiny normals before they shimmer.
  const wave = uv => bt(ripples,uv).rgb;
  a.positionNode = wt(() => {
    const p=We.xz, chop=q(1.2,1.3,c.b);
    const crest=ee(p.x.mul(.91).add(p.y.mul(1.32)).sub(i.mul(1.7)));
    const swell=po(p.x.mul(.53).sub(p.y.mul(.64)).add(i.mul(.92)));
    const lift=crest.mul(.006).add(swell.mul(.011)).mul(chop.mul(1.63).add(1));
    return We.add(_(0,lift,0));
  })();
  a.fragmentNode = wt(() => {
    const sunlight=directShade(t,1).toVar();
    const drift=ft(i.mul(.014),i.mul(-.022));
    const swell=wave(h.xz.mul(ft(.071,.109)).add(drift));
    const chop=wave(h.zx.mul(ft(.291,.217)).sub(drift.mul(1.73)));
    const slope=swell.rg.sub(.5).mul(.056).add(chop.gr.sub(.5).mul(.023));
    let v = _t(h.sub(t.eye)), S = i.mul(9e-3), M = q(1.2, 1.3, c.b), k = Ft(), [R, N] = nc, A = ft(...sc), I = lt(ft(R.west, R.north), ft(N.west, N.north), M), V = lt(Mt(R.ppm), Mt(N.ppm), M), E = ft(h.x, h.z.negate()).sub(I).mul(V).add(ft(0, M.mul(N.offset))), B = bt(n, E.div(A)).level(0), Q = B.r, j = B.b.mul(20), H = q(10, 104, Ge(h.sub(t.eye))).mul(-0.63).add(1), L = m(k.mul(ft(0.38, 1.71)).add(ft(S, S.negate()))), J = m(k.yx.mul(ft(1.34, 0.83)).add(ft(S.mul(-1.6), S.mul(2.2)))), rt = ee(h.x.mul(0.62).add(h.z.mul(0.83)).sub(i.mul(0.67))), ut = Mt(0.44).add(M.mul(0.56)), X = q(0.03, 2.4, j).oneMinus(), $ = ee(j.mul(12).add(i.mul(3.4)).add(J.g.mul(6))).mul(X), Z = L.rg.add(J.gr).sub(1).mul(ft(.019,.032)).add(slope).add(rt.mul(38e-4)).mul(ut).add(ft($.mul(9e-3), $.mul(0.014))), it = c.g.mul(M), D = J.r.mul(0.39).add(L.g), F = _t(_(Z.x.mul(H), 1, Z.y.add(it.mul(D).mul(0.081)).mul(H))), W = zn(v, F), tt = ft(W.x, W.z.negate()).mul(V), et = (Qe) => bt(n, E.add(tt.mul(Qe)).div(A)).level(0), ct = j.add(0.77).add(Z.y.mul(7)), Y = et(ct), C = ct.add(Y.b.mul(20)).add(1.61), ot = et(C), st = xt(Y.g.mul(15).sub(W.y.mul(ct)), ot.g.mul(15).sub(W.y.mul(C))), z = q(-0.19, 0.47, st).mul(q(7, 18, j).oneMinus()), U = e.reflected(h, W, Z.mul(.34).mul(H), Mt(1)), O = xt(z, X.mul(0.92)), nt = lt(U, _(0.023, 0.042, 0.049).mul(L.g.add(0.54)), O.mul(0.89)), at = It(zt(v.negate(), F)), dt = ye(at.oneMinus(), 5).mul(1 - Co).add(Co), ht = q(0.04, 0.96, Q.add(J.g.sub(0.5).mul(0.14))), pt = q(0.011, 0.069, L.r.add(J.g).sub(1).abs()).oneMinus().mul(ht.oneMinus()).mul(dt.oneMinus()).mul(L.b.add(0.46)).mul(H), Nt = lt(_(0.045, 0.175, 0.133), _(0.018, 0.138, 0.191), M), vt = lt(_(4e-3, 0.069, 0.083), _(4e-3, 0.028, 0.072), M), Wt = lt(Nt, vt, ht).add(_(0.063, 0.19, 0.142).mul(pt)).mul(t.cloudLight(h).toVarying("vWaterLight").mul(sunlight.mul(.62).add(.22)).add(.17)), qt = lt(Wt.mul(X.mul(-0.61).add(1)), nt, dt.mul(.70).add(.143).add(M.oneMinus().mul(.135))), At = ye(It(zt(t.sun, W)), H.mul(490).add(245)).mul(3.17).mul(H), Vt = q(0.63, 1.136, D.add(J.b.mul(0.51))).mul(it), Te = lt(qt.add(_(1, 0.73, 0.47).mul(At.mul(O.oneMinus()).mul(sunlight))), _(0.72, 0.93, 1.02).mul(sunlight.mul(.56).add(.44)), Vt);
    return Pt(t.aerial(Te, h), 1);
  })();
  let { width: g, length: d, ppm: y, tile: l } = jn, b = ft(g * y, d * y + l + 2), p = (v) => ft(v.x.sub(jn.west), v.z.negate().sub(jn.north)), x = (v) => bt(o, v.mul(y).div(b)).level(0), w = (v) => bt(o, Fo(v).mul(l).add(ft(1, d * y + 1)).div(b)).level(0);
  f.positionNode = wt(() => {
    let v = p(We), S = x(v), M = ee(v.x.mul(2.4).add(v.y.mul(2.1)).sub(i.mul(3.21))), k = S.b.mul(0.12).add(M.mul(0.054).mul(S.b.add(0.12))).mul(q(0.25, 0.55, S.a));
    return We.add(_(0, k, 0));
  })();
  f.fragmentNode = wt(() => {
    let v = p(h), S = x(v), M = S.rg.mul(255).sub(128).mul(jn.speed / 126), k = It(Ge(M).mul(0.21)), R = It(S.a.mul(255).sub(64).div(191)), N = q(2.5, 3.5, c.b).oneMinus(), A = q(3.5, 4.5, c.b), I = Ge(h.sub(t.eye)), V = q(9, 53, I).oneMinus(), E = i.mul(0.94).add(v.x.mul(0.027)).add(v.y.mul(0.018)), B = Fo(E).sub(0.5), Q = Fo(E.add(0.5)).sub(0.5), j = Ht(B).mul(2), H = M.mul(1 / 0.94), L = v.sub(H.mul(B)), J = v.sub(H.mul(Q)), rt = lt(w(L.mul(0.124)), w(J.mul(0.124)), j), ut = ft(i.mul(0.047), i.mul(-0.073)), X = lt(wave(L.yx.mul(.285).add(ut)), wave(J.yx.mul(.285).add(ut)), j), $ = q(0.015, 0.39, R).oneMinus(), Z = xt(S.b, c.g), it = Mt(0.112).add(A.mul(0.209)).add(Z.mul(0.34)).add(k.mul(0.181)).mul(N.mul(-0.53).add(1)), D = rt.rg.sub(0.5).add(X.gr.sub(0.5).mul(0.61).mul(V)).mul(it).mul(V.mul(0.79).add(0.21)), F = _t(_(D.x, 1, D.y.add(k.mul(0.032)))), W = _t(h.sub(t.eye)), tt = zn(W, F), et = It(zt(W.negate(), F)).oneMinus(), ct = ye(et, 5).mul(1 - Co).add(Co), Y = v.add(ft(tt.x, tt.z.negate()).mul(Mt(0.84).add(D.x.mul(4.5)))), C = q(0.26, 0.65, x(Y).a).oneMinus().mul(V), ot = e.reflected(h, tt, D.mul(0.24), Mt(1)), st = t.cloudLight(h).toVarying("vRiverSun").mul(directShade(t,.83)), z = lt(ot, _(0.028, 0.046, 0.054), C.mul(0.92)), U = ye(It(zt(tt, t.sun)), Mt(330).sub(Z.mul(181))).mul(5.1).mul(V), O = lt(_(0.041, 0.218, 0.193), _(0.085, 0.18, 0.129), N), nt = lt(_(7e-3, 0.085, 0.112), _(0.016, 0.09, 0.093), N), at = q(0.012, 0.097, Ht(rt.r.add(X.g).sub(1))).oneMinus().mul(R.oneMinus()).mul(V).mul(ct.oneMinus()).mul($.oneMinus()), dt = lt(O, nt, q(0.025, 0.87, R)).add(_(0.045, 0.127, 0.106).mul(at)).mul(st.mul(0.73).add(0.26)).mul($.mul(-0.53).add(1)), ht = lt(dt, z, ct.mul(.74).add(.14).add(N.mul(.089))).add(_(1, 0.86, 0.63).mul(U.mul(st))), gt = rt.b.mul(0.64).add(X.b.mul(0.4)).sub(0.32), pt = rt.a.sub(0.621).mul(1.52).add(X.b.sub(.49).mul(.48)), Nt = Z.mul(0.879).add(gt.mul(V.mul(0.9).add(0.1))).add(pt.mul(V.mul(0.47).add(0.53))), vt = q(0.46, 1.22, Nt).mul(q(0.068, 0.44, Z)), Tt = _(0.71, 0.86, 0.93).mul(st.mul(0.68).add(0.27)).mul(X.g.mul(0.59).add(0.64)).mul($.mul(-0.26).add(1)), Wt = lt(ht, Tt, vt.mul(0.87).add(Z.mul(0.105)));
    return Pt(t.aerial(Wt, h), 1);
  })();
  u.positionNode = wt(() => {
    const phase=Ft().y.sub(i).mul(8.7).add(Ft().x.mul(2.13));
    const edge=It(c.r).mul(q(1.1,1.9,c.b).oneMinus());
    const spray=ee(phase).mul(.043).add(po(phase.mul(.57)).mul(.049)).mul(edge);
    return We.add(_(spray,0,spray.mul(.63)));
  })();
  u.fragmentNode = wt(() => {
    let v = Ft().x, S = Ft().y.sub(i), M = bt(s, ft(v.mul(0.117), S.mul(0.328))).bias(0.08).rgb, k = bt(s, ft(v.mul(0.31).add(M.g.mul(0.056)), Ft().y.mul(0.687).sub(i.mul(0.604)).add(M.r.mul(0.071)))).rgb, R = bt(s, ft(v.mul(0.44).add(k.g.mul(0.061)), S.mul(1.13).add(M.r.mul(0.18)))).rgb, N = q(1.4, 1.9, c.b), A = It(c.b), I = q(2.6, 3.2, c.b), V = M.r.mul(0.61).add(k.r.mul(0.39)), E = M.g.mul(0.71).add(k.g.mul(0.29)), B = R.b.mul(0.56).add(k.b.mul(0.44)), Q = V.sub(0.5).mul(1.04).add(E.sub(0.5).mul(0.73)).add(B.sub(0.5).mul(0.64)), j = It(c.r.mul(1.09).add(Q.mul(0.54)).mul(q(0, 0.27, c.r))), H = q(0.04, 0.77, j.add(A.mul(0.15)).sub(0.062)), L = c.g.mul(0.36).add(A.mul(0.115)), J = q(0.45, 0.765, B.add(V.sub(0.48).mul(0.57))), ut = q(0.428, 1.033, V.mul(0.88).add(E.mul(0.49)).add(L).add(J.mul(0.127)).sub(0.127)).mul(0.66).add(J.mul(0.24)).add(R.r.mul(0.17)).clamp(), X = V.mul(0.45).add(B.mul(0.55)).add(c.g.mul(0.208)), $ = q(0.479, 0.757, X.add(I.mul(0.064))), Z = q(0.61, 0.822, k.b.add(M.r.sub(0.51).mul(0.29))), it = _(0.023, 0.107, 0.116).add(_(0.082, 0.143, 0.186).mul(M.g)), D = lt(it, _(0.79, 0.896, 0.954), $.mul(0.87).add(Z.mul(0.57)).clamp()), F = lt(_(0.013, 0.072, 0.089), _(0.86, 0.981, 1.048), ut), W = E.mul(0.74).add(0.53).mul(V.mul(0.42).add(0.74)), tt = ye(It(zt(_t(h.sub(t.eye)), t.sun)), 5).toVarying("vMistPhase"), et = _(0.97, 0.82, 0.59).mul(tt.mul(0.5)).mul(j.oneMinus()), ct = t.cloudLight(h).toVarying("vSprayLight").mul(directShade(t,1)).mul(0.63).add(0.37), Y = lt(F.mul(W).add(et), D, N).mul(ct), C = It(A.mul(0.39).add(0.18).add(ut.mul(0.5)).add(Q.mul(0.26))), ot = H.mul(C), st = j.mul(0.088).add($.mul(0.65)).add(Z.mul(0.65)).add(c.g.mul(0.47)).mul(q(0.02, 0.72, j)).clamp(), z = lt(ot, st, N);
    const foam=wave(ft(v.mul(.77).add(k.r.mul(.09)),S.mul(.93)));
    const wake=e.wake?.sample(h)
    const disturbed=wake?wake.z.mul(N).mul(I.oneMinus()).mul(.87):Mt(0)
    const air=q(.38,.75,foam.b).mul(.23).add(disturbed).mul(j).clamp();
    const spray=lt(Y,_(.93,.995,1.04).mul(ct),air);
    return z.lessThan(.018).discard(), Pt(t.aerial(spray,h),z.add(air.mul(.46)).clamp());
  })();
  a.name = "lake"; f.name = "river"; u.name = "spill";
  return { lake: a, river: f, spill: u };
}
var { sin: he, cos: Uo, abs: lr, min: fs, max: Un, sqrt: r1, PI: ar } = Math, ds = class {
  constructor() {
    this.xyz = [], this.st = [], this.data = [], this.ix = [];
  }
  write(e, o, n, s, r, a) {
    return this.xyz.push(...e), this.st.push(o, n), this.data.push(s, r, a), this.xyz.length / 3 - 1;
  }
  grid(e, o, n, s = false) {
    for (let r = 0; r <= o; r++) for (let a = 0; a <= e; a++) {
      let f = n(a / e, r / o);
      if (a && r) {
        let u = f - e - 2, h = f - e - 1, c = f - 1;
        s ? this.ix.push(u, f, h, u, c, f) : this.ix.push(u, h, f, u, f, c);
      }
    }
  }
  mesh(e) {
    let o = new ce();
    for (let [n, s, r] of [["position", this.xyz, 3], ["uv", this.st, 2], ["color", this.data, 3]]) o.setAttribute(n, new re(s, r));
    return o.setIndex(this.ix), o.computeVertexNormals(), o.computeBoundingSphere(), new ro(o, e);
  }
};
function B0(t, e) {
  let o = new ds(), [n, , s] = vs(1, 0, 3);
  o.grid(e ? 42 : 155, e ? 65 : 210, (a, f) => {
    let u = 1158 + f * 246, h = $o(u), c = mt(h, 238, a * (0.34 + 0.66 * a)), [i, m, g] = Dt(G(u), -c), d = 0;
    return o.write([i, Ut, g], i * 0.054, g * 0.054, K((Ut - m) / 7, 0, 1.25), d, 0);
  }, true);
  let r = o.mesh(t);
  return r.geometry.userData.columns = e ? 43 : 156, r.renderOrder = 90, r;
}
function Tc(t, e, o, n) {
  return [t.x + n * t.nx + e * t.nz, t.y - o, t.z + n * t.nz - e * t.nx];
}
export function fordRocks(station){
  const instances=[]
  for(let block=St*Math.floor((station-14)/St);block<=station+14;block+=St){
    for(const stone of Bi(block).stones){
      if(Math.abs(stone.r.s-station)<=11&&stone.u>=-18&&stone.u<=13&&stone.w>.064)
        instances.push(t1(stone,false))
    }
  }
  return {instances,prototype:variant=>Yi(variant,0).geometry}
}
function fordGround(portable){
  const step=portable?1:.5
  return groundSampler(s=>{
    const station=Math.floor(s/St)*St,road=new o1()
    M0({road},station,portable,(s-station)/step)
    road.w=G(s).w
    return road
  },step)
}
function kc(t, e, o) {
  const paths=channels.filter(path=>path.source===t.s),streams=[],impacts=[]
  let rock
  if(paths.length){
    const {instances,prototype}=fordRocks(t.s)
    rock=rockHeight(instances,prototype)
  }
  let n = new ds(), s = Jt(128 + t.s), r = t === $n, a = t === Jo || t === ne, f = t === $e, u = t === S1, h = 0, c = 0, i = 0, m = (l, b) => to(b * 0.47 + t.s * 0.12, l * 12.7) * 0.8 + to(b * 1.61, l * 21.53 + 6.17) * 0.28, g = (l, b) => l === 1 || t === ne ? 0 : m(l, b) * (f ? 0.593 : a ? 0.146 : 0.428), d = (l, b) => l === 1 || t === ne ? 0 : m(l + 0.48, b) * (f ? 0.817 : a ? 0.263 : 0.387);
  for (let [l, b] of t.steps) {
    let v = function(M, k, R, N, A = true) {
      let I = s(), V = s() * 6.28, E = A ? 0.036 : s() * 0.33, B = A ? 1 : 0.84 + s() * 0.24, Q = r ? o ? 46 : 104 : a ? o ? 11 : 22 : f ? o ? 14 : 26 : o ? 25 : 52, j = A ? Un(3, Math.ceil(R * (o ? 3.2 : 6.4))) : 2;
      const stopped=[]
      n.grid(j, Q, (H, L) => {
        let J = 0.39 * P(0.28, 0.92, L) + 0.45 * P(0.82, 1, L) + 0.26 * (1 - P(0, 0.25, L)), rt = r ? 1.7 * L * L + 0.92 * he(7 * L) * L : 0, ut = to(6.7 * I + L * 3.1, M + 14.57), X = mt(M, k, L) + rt + (0.086 + 0.11 * L) * ut, $ = mt(R, N, L * L) * (1 + 0.114 * he(V + 14 * L) + 0.06 * I * Uo(L * 27 + I * 3)), Z = A ? $ : $ * (0.68 + 0.46 * ut), it = X + (H - 0.5) * Z + fs(R, 0.39) * he(11 * L + V) * L * L * 0.61, D = 0.31 * he(it * 4.9 + V + L * 7) + 0.123 * Uo(it * 12.7 + L * 16) + 0.09 * L * Uo(31 * L + V), F = mt(g(c, it), g(l, it), L * L), W = mt(d(c, it), d(l, it), L), tt = t.h * h - 0.045 + (p + fs(0.14 * p, 0.46)) * L * L + F, et = t.reach * c - 0.14 + w * B * L + D * (r ? 1.73 : a ? 0.37 : 0.87) + W;
        if (t === ne) {
          let nt = 1.44 * fs(1, L / 0.68);
          et = L < 0.68 ? 0.04 + 0.84 * P(0, 0.18, L) + 2.96 * he(nt) : 3.81 + (L - 0.68) * 1.32, tt = 0.096 + 3.01 * (1 - Uo(nt)) + P(0.046, 0.37, L) * 0.43 + Un(0, L - 0.68) * (8.32 + 8.94 * (L - 0.68)), et += 0.27 * D;
        }
        if (h === 0 && t !== ne) {
          // A shallow feeder stream crosses the crest before accelerating
          // into the gorge. Sink its upstream edge into the source bed.
          const upstream=1-P(0,.17,L), scale=fs(1,t.h/18);
          et-=upstream*3.4*scale;
          tt=mt(tt,-.56*scale+.12*scale*ut+.91*scale*(1-P(0,.045,L)),upstream);
        }
        let ct = Tc(t, it, tt, et), Y = he(H * ar), C = to(it * 2.7 + I, L * 4.74 + M), st = K((A ? r ? 0.78 : f ? 0.89 : a ? 0.71 : 0.91 : 0.29) + 0.14 * ut + C * (A ? 0.18 : 0.24)), z = M + (H - 0.5) * mt(R, N, 0.4), U = A ? 1 : 1 - P(0.53 + I * 0.3, 1, L) * 0.72, O = (h === 0 ? 1 : P(-0.04, 0.17, L)) * (b === 1 ? 1 : 1 - P(0.88, 1.065, L));
        if(rock && b===1 && L>.55){
          const strand=Math.round(H*j)
          // Stop each strand on its first collision. Its momentum becomes
          // discharge on the exposed surface, including high boulder tops.
          if(!stopped[strand]){
            const top=rock(ct[0],ct[2])
            if(ct[1]<=top){
              ct[1]=top-.085
              stopped[strand]=ct
            }
          }else ct=stopped[strand]
          if(A&&L===1)impacts.push(ct)
        }
        return n.write(ct, z * (a ? 1.68 : 1.04) + I * 4.35, i + x * L + E + C * 0.031, K(Y * (A ? 1.62 : 0.69 + 0.36 * ut)) * U * O, J, st);
      });
    }, S = function(M, k, R, N, A) {
      v(M, k, R, N);
      for (let Q = 0; Q < A; Q++) {
        let j = (s() - 0.5) * (f ? 0.84 : 1), H = (0.023 + s() * 0.066) * fs(6, R);
        v(M + j * R * 1.41, k + j * N * 1.65, H, H * (1.07 + s() * 1.46), false);
      }
      // Fords already form their own foam at the actual point of impact.
      if (t === ne || b === 1 && (t.group === "gorge" || paths.length)) return;
      let I = b === 1 ? f ? 0.72 : 0.76 : f ? 0.448 : a ? 0.13 : 0.54, V = N * (f ? 1.12 : 1.25), E = o ? 3 : 5, B = Un(5, Math.ceil(V * (o ? 1.35 : 2.55)));
      n.grid(B, E, (Q, j) => {
        let H = k + (Q - 0.5) * V * (0.83 + j * 0.3), L = to(H * 2 + t.s, j * 2 + h * 17), J = he(ar * j), rt = J * I * (0.64 + 0.39 * L), ut = t.h * b + g(l, H), X = t.reach * l + d(l, H) + I * (j * 3.47 - 1.1 + 1.12 * L), $ = Tc(t, H, ut - rt + I * j * j * 0.37, X);
        if (f && b === 1) {
          let D = xs(H), F = w * (1 - r1(K((t.y - t.h * h + 0.045 - D) / (p + 0.46)))) + 0.14;
          $[0] -= t.nx * F, $[2] -= t.nz * F, $[1] = D + rt - 0.11 - 0.17 * j * j;
        }
        let Z = K(he(ar * Q) * 1.78) * P(0, 0.27, j) * (1 - P(0.55, 1, j)), it = K(0.65 + 0.37 * L + 0.24 * to(H * 0.86 + h, j * 0.73));
        return n.write($, H * 1.27, i + x + j * 0.49 + L * 0.07, Z, it, 3.4);
      });
    }, p = t.h * (b - h), x = r1(2 * p / 9.81), w = t.reach * (l - c), T = o ? 6 : 15;
    if (r) S(-2.04, -2.61, 7.63, 9.12, T + 2), S(4.26, 5.51, 1.78, 1.16, 4);
    else if (u) h ? (S(-1.36, -4.58, 2.56, 4.11, T), S(1.47, 3.61, 1.48, 2.79, T)) : S(0, 0.12, 3.8, 5.46, T);
    else if (f) {
      let M = he(14.5 * h), k = he(14.5 * b);
      S(-5.87 + 0.62 * M, -5.87 + 0.62 * k, 3.17 + M, 4.66, 3), S(0.074 - M, 0.074 - k, 5.88 - 0.91 * M, 7.37, 4), S(6.13 + 0.91 * M, 6.13 + 0.91 * k, 2.39 + 0.74 * M, 3.93, 3);
    } else t === ne ? S(0, 0, 0.98, 1.62, 4) : t === Jo ? S(0.65 * Uo(8 * h), 0.73 * he(9 * b), 1.83 + h * 2, 3.37, 3) : t === kn && (h ? (S(-0.65, -1.05, 2.93, 4.38, o ? 5 : 7), S(1.38, 2.25, 1.14, 2.69, o ? 3 : 6)) : S(-0.12, 0.18, 2.88, 4.52, o ? 6 : 9));
    i += x, c = l, h = b;
  }
  if (t === ne) {
    let l = o ? 34 : 56, b = o ? 6 : 10, p = (x) => (7.92 - x) * 0.47 - 0.43 * P(3.21, 6, -x);
    n.grid(b, l, (x, w) => {
      let T = mt(7.92, -5.95, w), v = 2 * x - 1, S = v * (1.32 + 0.11 * he(T * 3.7) + 0.073 * Uo(T * 9.87)), M = Eo(T, S), k = he(x * ar), R = P(3.03, 5.54, T), N = P(3, 4.23, -T), A = 0.163 + 0.092 * to(T * 1.77, v * 3.1), I = Un(A, R * (0.75 + 0.25 * Uo((T - 6.57) * 2.7)), N);
      M[1] += (6e-3 + 0.026 * I) * he(5 * T + v * 2.7) * k, M[1] -= (1 - k) ** 2 * (0.044 + 0.24 * R + 0.44 * N);
      let V = P(0, 0.08, w) * (1 - P(0.938, 1, w));
      return n.write(M, v * Mn(T) * 2.4, p(T), V * k, I, 2.4);
    });
  }
  if(paths.length){
    const ground=fordGround(o)
    for(const path of paths)streams.push(addChannel(n,path,ground,o,rock,impacts))
  }
  let y = n.mesh(e);
  y.userData.streams=streams
  return y.renderOrder = 94, y.layers.enable(1), y;
}
function zc(t, e, o) {
  let n = [B0(e.lake, o)];
  for (let a of en) n.push(kc(a, e.spill, o));
  for (let a of n) a.visible = false, a.userData.watercourse = true, t.add(a);
  let s = new xo(), r = new Bt();
  return (a, f) => {
    let u = f.userData.filming || a > 740 && a < 1580;
    u && s.setFromProjectionMatrix(r.multiplyMatrices(f.projectionMatrix, f.matrixWorldInverse), f.coordinateSystem);
    let h = false;
    for (let c of n) c.visible = u && s.intersectsSphere(c.geometry.boundingSphere), h ||= c.visible;
    return h;
  };
}
function Mc(t, e, o, n, s) {
  let r = new ds(), a = Math.ceil((n - o) / (e ? s ? 2 : 1.25 : .5)), f = s ? e ? 18 : 72 : e ? 24 : 74;
  r.grid(f, a, (h, c) => {
    let i = mt(o, n, c), m = G(i), g = Ce(i), d = s ? mt(-77, 48, h) : mt(-m.w - 0.24, -g - 2, h) - 1.4 * P(0.87, 1, h), [y, l] = Je(m, d), b = s ? Ie : pe(i), p = s ? K((b - Dt(m, d)[1]) * 0.29, 0, 1.08) : 0, x = s ? 0 : M1(i), w = s ? 0 : pe(i - 1) - b, T = P(0.14, 0.41, w) * (0.25 + 0.75 * x), v = T * 0.27;
    if (!s && lr(i - ne.s) < 9) {
      let M = i - Vo(-5.1), k = d + 5.23 + M * 0.48, R = k * k * 0.47 + M * M * 0.28;
      v = Un(v, 0.94 * (1 - P(0.14, 1.94, R)));
    }
    for (let M of Be) {
      if (lr(i - M.s) > 24) continue;
      let k = y - M.x - M.nx * M.reach, R = l - M.z - M.nz * M.reach;
      v = Un(v, 1 - P(1.7, M.width * 1.52, r1(k * k + R * R)));
    }
    let S = s ? 0 : (0.013 + x * 0.029 + T * 0.081 + v * 0.051) * he(i * 1.65 + 1.12 * he(d * 0.91) + 0.41 * d) * Uo(0.45 * i + d * 0.72);
    return r.write([y, b + S, l], d * 0.125, i * 0.108, p, v, s ? 1.5 : 3.5 - k1(i) + x);
  }, !s);
  let u = r.mesh(t);
  return u.renderOrder = 90, u.geometry.userData.columns = f + 1, u.geometry.boundingSphere.radius += 0.21, u;
}
function Sc(t, e, o) {
  let n = [];
  function s(f, u, h) {
    f.visible = false, f.userData.watercourse = true, n.push({ mesh: f, start: u, stop: h }), t.add(f);
  }
  s(Mc(e.lake, o, ...Me, true), 330, 728);
  const hollow=new ds()
  plungePool(hollow,fordGround(o),o)
  const pool=hollow.mesh(e.lake)
  pool.renderOrder=90
  pool.name='Horsetail plunge pool'
  pool.userData.closedBasin=true
  s(pool,810,1102)
  for (let f = Zo[0] - 8; f < Zo[1] + 8; f += 80) {
    let u = fs(f + 80, Zo[1] + 8);
    s(Mc(e.river || e.lake, o, f, u, false), f - 186, u + 32);
  }
  for (let f of Be) s(kc(f, e.spill, o), f.s - 235, f.s + 57);
  let r = new Bt(), a = new xo();
  return (f, u, h = false) => {
    a.setFromProjectionMatrix(r.multiplyMatrices(u.projectionMatrix, u.matrixWorldInverse), u.coordinateSystem);
    let c = 0;
    for (let { mesh: i, start: m, stop: g } of n) i.visible = (u.userData.filming || f >= m && f <= g + (h ? 154 : 0)) && a.intersectsSphere(i.geometry.boundingSphere), i.visible && c++;
    return c;
  };
}
function Ac(t, e = globalThis) {
  return !t && e.matchMedia?.("(dynamic-range: high)")?.matches === true;
}
function Rc(t, e) {
  let o = e && t.backend.isWebGPUBackend ? t.backend.context : null, n = o?.getConfiguration?.(), s = !!o && n?.format === "rgba16float" && n?.toneMapping?.mode === "extended", r = wt(([a, f]) => {
    let u = Mt(s ? 4.5 : 1), h = xt(_(0), a.mul(f)), c = zt(h, _(0.243, 0.661, 0.096)), i = h.mul(c.div(c.add(0.104)).mul(0.5).add(0.69)), m = xt(xt(i.x, i.y), i.z), g = Mt(s ? 0.82 : 0.61), d = u.sub(g), y = xt(m.sub(g), 0), l = wo(m, g).add(y.mul(d).div(d.add(y))), b = i.mul(l.div(xt(1e-6, m))), p = y.div(y.add(s ? 6.6 : 3.62)).mul(0.36);
    return os(lt(b, _(l), p), _(0), _(u));
  }, { color: "vec3", exposure: "float", return: "vec3" });
  t.library.addToneMapping(r, vr), t.toneMapping = vr, t.outputColorSpace = es, t.hdr = s;
}
function Ic(t) {
  let e = -100, o = 0, n = -1, s = 1, r = 1;
  return (a, f, u) => {
    if (Math.abs(a - e) > 2) {
      e = a, r = 0;
      for (let m = -7; m <= 17; m += 2) {
        let g = Math.min(2559, Math.max(0, a + m));
        r += (t(g, -1.47) + t(g, 0) + t(g, 1.47)) / 39;
      }
    }
    let h = 1.018 + 0.345 * u * (1 - r) + 0.075 * (1 - r), c = n < 0 || Math.abs(a - n) > 45 || a === 0 || f < o, i = Math.min(0.115, f - o);
    return s = c ? h : s + (h - s) * (1 - Math.exp(-i * (h > s ? 1.77 : 3.71))), n = a, o = f, s;
  };
}
function G0(t, e, scattering, extent) {
  return wt(() => {
    // Keep every AA tap inside the active viewport, even at the last
    // half texel. The light shafts are resolved across the full display.
    const center=Mr.mul(extent.xy), last=extent.xy.sub(extent.zw)
    let o = ft(1).div(oi), n = (w) => bt(t, wo(center.add(w.mul(o)),last)).level(0).rgb.toVar(), s = bt(t, wo(center,last)).level(0).rgb.toVar(), r = n(ft(-1, 0)), a = n(ft(1, 0)), f = n(ft(0, -1)), u = n(ft(0, 1)), h = (w) => {
      let T = w.sub(s);
      return zt(T, T);
    }, c = h(r), i = h(a), m = h(f), g = h(u), d = xt(c, i), y = xt(m, g), l = xt(d, y), b = xt(xt(r, a), xt(f, u)).max(s), p = xt(b.x, xt(b.y, b.z)).mul(0.152).add(0.014), x = s.toVar();
    const air=bt(scattering,Mr).level(0).toVar();
    return we(l.greaterThan(p.mul(p)), () => {
      let w = d.greaterThanEqual(y), T = qe(w, ft(qe(c.greaterThan(i), -1, 1), 0), ft(0, qe(m.greaterThan(g), -1, 1))), v = T.yx, S = qe(w, qe(c.greaterThan(i), r, a), qe(m.greaterThan(g), f, u)), M = S.sub(s), k = s.add(S).mul(0.5), R = M.div(xt(l, 1e-5)), N = (j) => zt(n(T.mul(0.5).add(v.mul(j))).sub(k), R), A = N(1), I = N(-1), V = It(xt(A, I).mul(2)).mul(0.345).toVar();
      we(e.greaterThan(1), () => {
        let j = xt(N(3).sub(Ht(A)), N(-3).sub(Ht(I)));
        V.assign(xt(V, It(j.mul(2)).mul(0.224))), we(e.greaterThan(3), () => {
          let H = xt(N(6).sub(Ht(A)), N(-6).sub(Ht(I)));
          V.assign(xt(V, It(H.mul(2)).mul(0.114)));
        });
      });
      let E = It(xt(wo(c, i), wo(m, g)).div(l)), B = lt(V, wo(0.21, V.add(0.077)), E).mul(It(l.div(p.mul(p)).sub(1).mul(0.45))), Q = lt(xt(s, _(0)).sqrt(), xt(S, _(0)).sqrt(), B);
      x.assign(Q.mul(Q));
    }), Pt(x.mul(air.a.oneMinus()).add(air.rgb), 1);
  })();
}
function Vc(t, e, o, n, atmosphere,quality) {
  // Real subpixel coverage for the entire HDR scene. The overlay and the
  // final tone-mapping pass remain single-sampled.
  const samples=quality==="Ultra"?4:0;
  let s = new Ss(1, 1, { samples, type: on, colorSpace: ks.workingColorSpace, minFilter: No, magFilter: No, generateMipmaps: false }), r = io(3);
  s.depthTexture=new DepthTexture(1,1);
  const extent=io(new zs(1,1,.5,.5));
  const rays=lightShafts(t,o,atmosphere,s.depthTexture,samples,extent);
  const a=new ii(t,G0(s.texture,r,rays.texture,extent));
  function f(scale=1) {
    s.setSize(n.width,n.height);
    sceneViewport(s,scale,extent.value);
    t.setRenderTarget(s);
  }
  return { samples,get viewport(){return s.viewport},dispose(){rays.dispose();s.dispose();a.dispose?.();},async compile() {
    f();
    try {
      await t.compileAsync(e, o);
    } finally {
      t.setRenderTarget(null);
    }
  }, draw(u, h, frame, scale) {
    r.value = u === "Ultra" ? 9 : u === "High" || u === "Auto" && h < 0.28 ? 6 : u === "Speed" || h > 0.81 ? 1 : 3, f(scale);
    try {
      t.render(e, o);
    } finally {
      t.setRenderTarget(null);
    }
    rays.update(n.width,n.height,u,frame);
    a.render();
  } };
}
var Pc = "river-1f493dcadff8a00a.png", i1 = [[2142.368, -50.417, -292.531, -1956.917, 0.724, 0.14, 0.392], [2146.064, -46.083, -293.338, -1958.25, 0.632, 0.153, 0.558], [2147.256, -42.583, -293.622, -1956.75, 0.183, -3.384, 0.91], [2149.123, -43.25, -294.035, -1959.583, 1.217, -0.533, 0.676], [2154.226, -40.083, -295.048, -1962.917, 1.435, -1.991, 0.649], [2158.281, -39.583, -295.621, -1966.75, 0.887, -0.205, 0.369], [2166.007, -32.917, -295.783, -1970.417, 1.846, -3.28, 0.845], [2174.031, -30.917, -296.019, -1976.917, -1.103, -2.921, 0.651], [2188.476, -35.583, -297.48, -1988.917, 0.47, -0.205, 0.394], [2191.111, -39.25, -298.028, -1990.917, -0.839, -0.475, 0.45], [2192.109, -33.417, -298.313, -1992.25, 2.078, -2.048, 0.85], [2195.666, -33.083, -299.048, -1995.583, 0.347, -3.149, 0.92], [2196.257, -30.083, -299.164, -1996.583, -0.929, -2.068, 0.793], [2196.511, -42.75, -299.216, -1995.583, -1.297, -1.145, 0.663], [2200.57, -44.25, -299.939, -1999.417, -0.903, -1.854, 0.734], [2201.161, -34.25, -300.112, -2000.75, 0.242, -3.896, 0.617], [2202.548, -31.083, -300.343, -2002.583, -1.034, -1.723, 0.71], [2205.211, -45.917, -300.965, -2003.583, 1.384, -1.483, 0.623], [2205.752, -32.417, -301.136, -2005.417, -1.721, -1.446, 0.751], [2214.445, -33.583, -303.15, -2013.25, -0.3, -0.145, 0.302], [2217.209, -39.25, -303.546, -2013.917, -1.073, -0.127, 0.581], [2221.521, -43.583, -304.036, -2016.25, -2.863, -1.3, 0.849], [2236.153, -42.417, -304.753, -2030.917, -0.291, -0.062, 0.39], [2237.41, -54.75, -304.757, -2027.083, -0.012, -0.098, 0.292], [2240.286, -58.25, -304.794, -2029.25, -0.285, -2.507, 0.622], [2242.226, -47.25, -304.801, -2034.75, 1.026, -2.412, 0.558], [2246.808, -48.417, -305.136, -2039.583, -1.106, -0.665, 0.498], [2252.172, -52.417, -305.824, -2043.417, -2.378, -0.466, 0.689], [2254.948, -56.083, -306.215, -2044.417, -0.649, -0.656, 0.299], [2258.947, -55.417, -306.975, -2049.75, -0.903, -0.388, 0.449], [2264.244, -63.417, -308.346, -2051.75, 0.437, -0.197, 0.332], [2266.135, -59.417, -308.769, -2056.083, -1.611, -1.918, 0.718], [2268.975, -60.417, -309.377, -2058.917, -1.191, -1.759, 0.678], [2277.87, -64.083, -310.478, -2067.75, -1.192, -1.652, 0.639], [2282.003, -64.75, -311.611, -2072.083, -0.542, -0.243, 0.367], [2287.667, -66.417, -313.451, -2077.583, -0.918, -0.342, 0.44]];
var Lc = "shore-a329bc3c57f047e5.png";
var Nc = "trail-b1c4e3d3120b9198.png";
var Fc = "cascade-ce43b326d6fcd1c4.webp";
var { sin: ge, cos: Xe, min: bn, max: Io, abs: Se, atan2: jc, floor: Ro, hypot: Cc } = Math, yn = 384, Do = 12, Oo = 0, c1 = 1, Bc = 2, _o = 3, On = 4, Gc = 5, a1 = 6, qc = 7, q0 = [...en, ...Be], W0 = Array.from({ length: (se[1] - se[0]) / ve }, (t, e) => {
  let o = se[0] + ve * (e + 0.5);
  return {s:o,light:Mi(o)};
}), U0 = 212, O0 = (t, e) => e.depth - t.depth;
function ms(t, e) {
  if(route)return route.moisture(t,e/G(t).w);
  let o = G(t);
  return fi(e / o.w, Ps(o)[e < 0 ? 0 : 1], 0.5, t);
}
function _0(t, e) {
  let o = t.v, n = (t.rearRate || 0) * 0.334, s = K((n - o) / Io(3, o), -0.42, 0.32), r = K(0.19 * t.throttle + 2.35 * Io(0, s) + 0.38 * t.brake + 0.31 * t.rough + 0.27 * Se(t.steer) + 0.39 * Se(t.velocity) / Io(4, o) + 0.65 * t.land), f = t.grounded && !t.departure && !t.resetTime && (route || !je(t.s)) && !t.tour ? P(0.8, 8.5, o) * K((o + 0.8 * n) / 65, 0.16, 1.19) : 0, u = e.puddle, h = K(Io(e.clay, e.damp * 0.42, t.mud * 0.86)) * (1 - u * 0.73), c = f * (4.15 + 6.46 * r + 2.96 * u);
  return { pace: f, force: r, clay: h, water: u, lift: c, count: f * (50 + 79 * r + h * 492), spread: f * (3.46 + 3.66 * u + 3.43 * r + 1.8 * t.brake) };
}
function Wc(t, e, o) {
  let n = K(t.velocity / Io(3, t.v), -0.82, 0.82), s = e.a + Math.asin(n) - e.k * 1.72, r = o && t.grounded && !t.departure && !t.resetTime && !je(t.s);
  return [ge(s), Xe(s), r ? P(1, 5, t.v) : 0, t.mud];
}
export {Uc as raceParticles}
function Uc(t, e = []) {
  const spray=tyreSpray(ms,t)
  function waterDrop(px,py,pz,width,length,angle,alpha,mist,tint,seed){
    R(px,py,pz,width,length,angle,alpha,mist?Oo:_o,.57*tint,.76*tint,.93*tint,seed)
  }
  let o = Array.from({ length: U0 }, () => ({ end: -1 })), n = Ni(e), s = /* @__PURE__ */ new Map(), r = Jt(220403249), a = new Float32Array(yn * Do), f = Array.from({ length: yn }, () => ({})), u = [], h = 0, c = -1, i = 0, m = 0, g = 0, d = 0, y = 0, l, b, p, x, w, T, v = { buffer: a, count: 0, update: it }, S = () => r() * 2 - 1, M = { dust: 0, drift: 0, dirt: 0, spray: 0, shafts: 0, needles: 0, mud: 0, visor: 0 }, k = Object.keys(M);
  function R(D, F, W, tt, et, ct, Y, C, ot, st, z, U, O = 51) {
    if (Y < 1e-3 || u.length >= yn) return;
    let nt = -(D * l[2] + F * l[6] + W * l[10] + l[14]);
    if (nt < 0.27 || nt > O) return;
    let at = nt * b, dt = Io(tt, et);
    if (Se(D * l[0] + F * l[4] + W * l[8] + l[12]) > at * p + dt || Se(D * l[1] + F * l[5] + W * l[9] + l[13]) > at + dt) return;
    // Let clods fly past a low chase lens without covering the rider.
    if(route&&C===a1)Y*=P(.76,1.95,nt)*P(.055,.027,dt/at)
    if (C !== qc && (Y *= P(0.31, C === Oo ? 2.45 : C === On ? 8 : C === Gc ? 2.1 : 1.04, nt)), C === Oo || C === On) {
      let gt = bn(1, at * Math.sqrt(p * (C === On ? 0.54 : x < 0.55 ? 0.115 : 0.27) / Io(1e-3, tt * et)));
      tt *= gt, et *= gt, Y *= P(0.2, 0.8, gt);
    }
    if (Y < 1e-3) return;
    let ht = f[u.length];
    ht.x = D, ht.y = F, ht.z = W, ht.depth = nt, ht.rx = tt, ht.ry = et, ht.angle = ct, ht.alpha = Y, ht.kind = C, ht.r = ot, ht.g = st, ht.b = z, ht.seed = U, u.push(ht), M[k[C]]++;
  }
  function N(D) {
    if (s.has(D)) return s.get(D);
    let F = Jt(Math.imul(2654435769, D + 1139)), W = [], tt = D * 4 + 2, et = je(tt) ? 0.035 : G(tt).f * (1 - tn(tt)), ct = Math.floor(3 + et * 21);
    for (let C = 0; C < ct; C++) {
      let ot = D * 4 + 4 * F(), st = (F() * 2 - 1) * 5.35, z = G(ot), U = 0.18 + 3.89 * F() ** 1.25, O = z.x + st * z.c, nt = $t(z, st) + U, at = z.z + st * z.n, dt = t(ot + U * Rt[2] / Rt[1], st - U * Rt[0] / Rt[1]);
      W.push({ x: O, y: nt, z: at, seed: F(), sun: dt, phase: F() * 6.28, size: 5e-3 + 0.013 * F() ** 2 });
    }
    if (et > 0.15 && !bs(tt)) {
      let C = D * 4 + F() * 4, ot = G(C), st = (F() * 2 - 1) * 3.5, z = ot.x + st * ot.c, U = ot.z + st * ot.n, O = $t(ot, st), nt = t(C, st);
      W.push({ mist:true,x:z,y:O+.43,z:U,sun:nt,seed:F(),phase:F()*6.28,size:1.08+1.25*F() });
    }
    let Y = n.get(D);
    if (Y) {
      let { x: C, y: ot, z: st, s: z, u: U, gold: O } = Y, nt = Ro(0.14 + O * 1.86 + F());
      for (let at = 0; at < nt; at++) {
        let dt = ot - $t(G(z), U);
        if (dt < 0.8) break;
        W.push({ needle: true, x: C, y: ot, z: st, gold: O, height: dt, seed: F(), sun: t(z, U), phase: F() * 6.28, cycle: F(), size: (0.025 + 0.015 * F()) * (1 - 0.46 * O) });
      }
    }
    return s.set(D, W), W;
  }
  function A(D, F, W, tt) {
    let et = Ro(D.s / 4);
    for (let st of s.keys()) (st < et - 4 || st > et + 14) && s.delete(st);
    let ct = Rt[0] * l[0] + Rt[1] * l[4] + Rt[2] * l[8], Y = Rt[0] * l[1] + Rt[1] * l[5] + Rt[2] * l[9], C = jc(Y, ct), ot = Cc(ct, Y);
    for (let st = et - 3; st <= et + 12; st++) {
      if (st < 0 || st > 600) continue;
      let z = (1 - P(24, 43, st * 4 - D.s)) * P(-11, -5, st * 4 - D.s);
      if (z) for (let U of N(st)) {
        let { x: O, y: nt, z: at, seed: dt, sun: ht, size: gt } = U;
        if (U.needle) {
          if (dt > x || tt) continue;
          let qt = U.phase + w * (2.3 + dt), At = U.gold, Vt = (U.cycle + w * (0.82 + 0.58 * dt) / (U.height + 1.6)) % 1, Te = P(0, 0.12, Vt) * (1 - P(0.76, 1, Vt)), Qe = bn(3, U.height * 0.68) * Vt, gs = Se(ge(qt * 1.19)), Tn = (0.36 + 0.64 * ht) * (0.78 + 0.36 * gs);
          R(O + Qe * (0.46 + 0.33 * W[0]) + 0.21 * ge(qt), nt - U.height * Vt + 0.06 * Xe(2 * qt), at + Qe * W[1] + 0.26 * Xe(0.71 * qt), gt * (0.6 + 0.4 * gs), gt * 0.077, qt * 0.84 + 0.49 * ge(1.7 * qt), z * Te * 0.76, Gc, (0.18 + 0.64 * At) * Tn, (0.115 + 0.22 * At) * Tn, 0.028 * Tn, dt, 21);
          continue;
        }
        let pt = U.phase + w * (0.42 + 0.4 * dt), Nt = 0.6 * ge(pt) + 0.18 * W[0];
        if (U.mist) {
          R(O + Nt, nt + 0.16 * ge(0.7 * pt), at + W[1], gt * 1.41, gt * 0.43, 0.21 * ge(pt), z * F * (0.052 + 0.051 * ht), Oo, 0.53 + ht * 0.37, 0.35 + ht * 0.23, 0.17 + ht * 0.2, dt);
          continue;
        }
        if (dt > x || tt && dt > 0.25) continue;
        let vt = 0.45 + 0.55 * ge(2.4 * pt) ** 2, Tt = 0.43 + 0.57 * ht, Wt = z * Tt * vt * (0.41 + 0.34 * F);
        R(O + Nt, nt + 0.26 * Xe(pt * 0.85) + 0.093 * ge(pt * 3), at + 0.34 * Xe(pt), gt, gt * 1.12, U.phase + pt * 0.58, Wt, c1, 1, 0.84, 0.61, dt);
      }
    }
  }
  function I(D) {
    if (D < se[0] - 79 || D > se[1] + 24) return;
    for (let ct of W0) {
      let Y = Se(D - ct.s);
      if (Y > 78) continue;
      let [C, ot, st] = ct.light, z = 1 - P(56, 78, Y), U = 0.94 + 0.06 * ge(w * 1.7 + ct.s);
      if (R(C - 0.22, ot, st, 0.94, 1.02, 0, 0.24 * z * U, c1, 2.41, 0.63, 0.084, 0.51, 81), R(C - 0.22, ot, st, 0.42, 0.49, 0, 0.68 * z, c1, 4.38, 1.93, 0.36, 0.19, 81), Y > 43) continue;
    }
  }
  let V = Jt(1512025), E = Array.from({ length: 112 }, () => ({ seed: V(), across: V() * 2 - 1, spin: V() * 6.28, cycle: V(), radius: V() })), B = E.slice(51, 90).map(({ seed: D, across: F, spin: W }, tt) => {
    let et = tt % 3 === 0, ct = tt % 3 === 1, Y = et ? -5.18 : ct ? 4.71 : 6.63, C = (et ? 0.67 : ct ? 0.38 : 0.47) * (0.76 + 0.38 * D), [ot, st, z] = Eo(Y, F * 0.9);
    return { life: C, x: ot, y: et ? pe(Vo(Y)) + 0.061 : st, z, k: Xe(W) };
  });
  function Q(D) {
    if (!(D.s < 2070 || D.s > 2310)) for (let F = 0; F < i1.length; F++) {
      let [W, tt, et, ct, Y, C, ot] = i1[F], st = Se(W - D.s);
      if (st >= 43 || W < D.s - 10) continue;
      let z = ot * (1 - P(24, 43, st)) * P(-10, -5, W - D.s);
      if (z < 0.02) continue;
      let U = (D.tour ? 13 : 5) * x * z;
      for (let O = 0; O < U; O++) {
        let { cycle: nt, across: at, spin: dt, seed: ht, radius: gt } = E[(F * 13 + O) % E.length], pt = (1.03 + ht * 1.95) * z, Nt = 2 * pt / 9.81, vt = (w + nt * 3) % Nt, Tt = vt / Nt, Wt = pt * vt - 4.905 * vt * vt, qt = 3e-3 + 0.012 * gt * z, At = at * (0.117 + 0.63 * vt), Vt = z * P(0, 0.17, Tt) * (1 - P(0.53, 1, Tt));
        R(tt + At + vt * Y * 0.46, et + 0.084 + Wt, ct + At * Xe(dt) + vt * C * 0.46, qt, qt * (1.17 + 0.77 * Se(2 * Tt - 1)), at * (1 - 2 * Tt), Vt * 0.71, _o, 0.73, 0.92, 1.12, ht, 44);
      }
    }
  }
  function j(D) {
    if (!(D.s < 382 || D.s > 2327)) for (let F of q0) {
      let W = F === en[0] || A1(F), tt = F === ne || F === Jo, et = tt ? 0.32 : F === $e ? 0.78 : bn(2.2, F.width / 4.15), ct = D.tour ? 1 - P(101, 177, Se(D.s - F.s)) : P(F.s - 207, F.s - 129, D.s) * (1 - P(F.s + 22, F.s + 54, D.s));
      if (ct < 1e-3) continue;
      let Y = x < 0.55 ? 3 : Se(D.s - F.s) > 72 ? 2 : 1;
      for (let C = 0; C < (tt ? 44 : W ? 112 : F === $e ? 89 : 57); C += Y) {
        let { cycle: ot, across: st, spin: z, seed: U, radius: O } = E[C], nt = F.steps.length > 1 && (F === $e ? C % 4 !== 0 : C % 5 === 1), at = tt ? C > 14 : C > 61, [dt, ht] = F.steps[nt ? C % (F.steps.length - 1) : F.steps.length - 1], gt = ot + w * (0.35 + 0.49 * U) * (at ? 1.64 : 1);
        gt -= Ro(gt);
        let pt = nt ? 2.54 : 3.47, Nt = at ? gt * (1 - gt) * 7.5 : gt * (2.2 + O * 2.7), vt = F === $e && !nt, Tt = F.reach * dt + (gt * (at ? 3.14 : 3.85 + 1.9 * U) + 0.48 * Xe(z + gt * 5)) * (tt ? 0.39 : nt ? 0.46 : vt ? 0.78 : 1), Wt = F.form === "fork" && !nt, qt = F === $e ? 8.89 : Wt ? 1.58 : et * pt, At = st * (qt + 2.06 * gt * et) + 0.73 * et * ge(5 * gt + z) + (Wt ? Math.sign(st) * 3.94 : 0), Vt = F.x + F.nx * Tt + F.nz * At, Te = F.z + F.nz * Tt - F.nx * At, gs = (vt ? xs(At) : F === $n ? Ie : F.y - F.h * ht) + Nt * et + 0.04, Tn = at ? 0.016 + 0.035 * O : (nt ? 0.73 : 0.91) * (0.83 + 1.86 * gt + 0.82 * O) * bn(1.62, et), La = P(0, 0.14, gt) * (1 - P(0.34, 1, gt)) * ct * (Y === 1 ? 1 : Y === 2 ? 1.43 : 2.17), Na = at ? 0.66 : nt ? 0.138 : W ? 0.117 : F === $n ? 0.197 : 0.149;
        R(Vt, gs, Te, Tn * 1.21, Tn * (at ? 2.11 : 1), z + 0.72 * gt, La * Na * (W && !at ? .38 : 1), at ? _o : Oo, 0.71, 0.88, 1.02, U, 246);
      }
      if (F === ne) for (let C = 0; C < 39; C += Y) {
        let { cycle: ot, spin: st, seed: z, radius: U } = E[C + 51], { life: O, x: nt, y: at, z: dt, k: ht } = B[C], gt = (ot + w / O) % 1, pt = gt * O, Nt = 4.905 * pt * (O - pt), vt = (0.011 + 0.028 * U) * (C % 3 === 0 ? 1.26 : 1), Tt = P(0, 0.15, gt) * (1 - P(0.61, 1, gt)) * ct;
        R(nt + F.nx * pt * 1.67, at + Nt, dt + F.nz * pt * 1.67 + pt * ht, vt, vt * (1.27 + Se(gt - 0.5) * 2), st, Tt * 0.83, _o, 0.73, 0.92, 1.12, z, 85);
      }
    }
  }
  // Soil rolls off the rear quadrant of the driven wheel. Dense, heavy
  // clods tumble low. Lighter grit escapes in a faster, wider fan.
  function roost(q,bike,row,side,jet,tint){
    const clay=q.kind===a1,heavy=clay&&q.seed<.31+.24*jet.clay
    const strength=jet.force,slip=K(((bike.rearRate||0)*.334-bike.v)/Io(3,bike.v)*4)
    const along=bike.v*((heavy?.32:.19)+.29*r()-.22*slip)
    const across=side*(.58+jet.spread*(.21+.87*r()))-.38*bike.velocity-.62*bike.steer
    const forward=ge(bike.heading),right=Xe(bike.heading)
    q.vx=forward*along+right*across
    q.vz=-right*along+forward*across
    q.grade=row.gr*(q.vx*row.n-q.vz*row.c)+row.bank*(q.vx*row.c+q.vz*row.n)
    q.vy=.79+jet.lift*(.59+.69*r())*(heavy?.87:1)
    q.duration=.32+.23*r()+.065*strength
    q.end=q.start+q.duration
    q.size=heavy?.025+.034*r()**1.58:clay?.009+.016*r()**1.5:.006+.011*r()
    const soil=route.weather.soil,lit=tint*(heavy?.63+.81*r():1.02+1.18*r())
    q.r=soil[0]*lit;q.g=soil[1]*lit;q.b=soil[2]*lit
  }
  function H(D, F, W, tt, et, ct, Y, C, ot) {
    let st = G(F), z = o[h];
    h = (h + 1) % o.length;
    let U = r() < 0.5 ? -1 : 1, O = et === Oo, at = et === a1, dt = U * (0.025 + r() * (ot ? 0.055 : 0.093)), ht = D.heading + (tt ? D.fork : 0), gt = st.x + st.c * W, pt = $t(st, W), Nt = st.z + st.n * W, vt = D.v, Tt = ot ? vt * (0.46 - r() * (0.39 + 0.32 * Y)) : tt ? vt * (0.92 + r() * 0.45) + 1.4 : O ? vt * 0.28 : -r() * (1.24 + 0.19 * vt), Wt = ot ? U * (0.38 + r() * ot.spread) - 0.27 * D.velocity - 0.57 * D.steer : U * (0.44 + r() * (O ? 1.66 : 3.64)) - 0.98 * D.steer;
    z.s = F, z.u = W + dt, z.x = gt + dt * st.c, z.y = pt + (tt ? 0.17 : 0.064), z.z = Nt + dt * st.n, z.vx = ge(ht) * Tt + Xe(ht) * Wt, z.vz = -Xe(ht) * Tt + ge(ht) * Wt, z.vy = ot ? 0.89 + ot.lift * (0.6 + 1.11 * r()) + st.gr * Tt : O ? 0.69 + 1.26 * r() : (tt ? 3.29 : 1.23) + r() * (1.4 + 3.62 * Y) + st.gr * Tt, z.kind = et, z.start = T - C, z.seed = r(), z.duration = ot ? 0.28 + 0.26 * r() : O ? 0.68 + 0.52 * r() : 0.37 + 0.52 * r(), z.end = z.start + z.duration, z.size = at ? 6e-3 + 0.036 * r() ** 2.21 : O ? 0.19 + 0.218 * r() : 8e-3 + 0.026 * r() ** 1.77, at && (z.vy *= 1.43 - 15.5 * z.size), z.spin = S() * 18, z.angle = r() * 6.28, z.alpha = O ? (0.33 + 0.4 * Y) * (1 - ct.wetness) * (0.68 + 0.32 * r()) : 0.98;
    let qt = t(F, W), At = (0.4 + 0.6 * qt) * (0.77 + 0.47 * r());
    if(route){
      z.grade=0
      if(ot&&!O)return roost(z,D,st,U,ot,At)
      const tint=route.weather.soil,lift=At*(O?4:at?.93:1.55);
      z.r=tint[0]*lift;z.g=tint[1]*lift;z.b=tint[2]*lift;
    }else if (at) {
      let Vt = (0.46 + r() * 0.82) * At * (1 - ct.wetness * 0.48);
      z.r = 0.235 * Vt, z.g = 0.083 * Vt, z.b = 0.028 * Vt;
    } else if (O) z.r = 0.52 * At, z.g = 0.262 * At, z.b = 0.113 * At;
    else {
      let Vt = (1 - 0.63 * ct.wetness) * At * (0.31 + r());
      z.r = 0.123 * Vt, z.g = 0.056 * Vt, z.b = 0.024 * Vt;
    }
  }
  let L = Jt(157621), J = Array.from({ length: 14 }, () => ({ end: -1 })), rt = -1, ut = 0;
  function X(D, tt) {
    if (D.v < 12 || T - rt < 0.19) return;
    if (tt < 0.32) return;
    rt = T;
    let et = P(12, 34, D.v) * tt;
    for (let ct = 0; ct < Math.round(et * 10 * x); ct++) {
      let Y = J[ut];
      ut = (ut + 1) % J.length, Y.seed = L(), Y.x = (L() < 0.5 ? -1 : 1) * (0.51 + 0.45 * L()), Y.y = -0.55 + 0.97 * L(), Y.radius = 6e-3 + 0.015 * L() ** 2, Y.start = T + 0.035 + L() * 0.085, Y.life = 0.4 + 0.54 * L(), Y.end = Y.start + Y.life;
    }
  }
  function $(D, F) {
    let W = D.matrixWorld.elements, tt = 0.36 * b;
    for (let et of J) {
      if (et.end <= T || T < et.start) continue;
      let ct = (T - et.start) / et.life, Y = ct * ct * (0.051 + 0.16 * et.seed) * K(F.v / 31), C = et.x * (1 + Y) * p * tt, ot = (et.y + Y * 0.48 - ct * ct * et.radius * 4) * tt, st = W[12] + C * W[0] + ot * W[4] - 0.36 * W[8], z = W[13] + C * W[1] + ot * W[5] - 0.36 * W[9], U = W[14] + C * W[2] + ot * W[6] - 0.36 * W[10], O = et.radius * tt * (1 - 0.38 * ct), nt = 0.73 * P(0, 0.045, ct) * (1 - P(0.39, 1, ct));
      R(st, z, U, O, O * (1.12 + 0.32 * ct), -0.23 * et.x, nt, qc, 0.43, 0.58, 0.72, et.seed, 1);
    }
  }
  function Z(D, F, W, tt, external) {
    const peak=spray.advance(D,F,T,(W?.44:1)*x)
    if (!W && tt) X(D,peak)
    if (!D.grounded || D.flight || D.departure || D.resetTime || D.v < 1.6 || je(D.s) || D.tour) return;
    const rear=tyreContact(D,false),front=tyreContact(D,true)
    let et = D.s - i, ct = K(0.15 * D.throttle + 0.32 * Se(D.roll) + 0.45 * Se(D.steer) + 0.38 * D.brake + 0.35 * D.rough + D.land * 0.86), Y = D.land > m + 0.088, C = P(1.6, 14, D.v), ot = (W ? 0.38 : 1) * x * C, z = ms(rear.s,rear.u);
    if (external) {
      let at = _0(D, z);
      if(route)at.count=at.pace*(112+78*at.force+342*at.clay)
      y += (W ? 0.36 : 1) * x * (F * at.count + (Y ? 21 * D.land : 0));
      let dt = bn(72, Ro(y));
      y -= Ro(y);
      for (let gt = 0; gt < dt; gt++) {
        let pt = (gt + r()) / dt, Nt = rear.s - et * pt, vt = rear.u - D.velocity * F * pt;
        if (je(Nt)) continue;
        const Tt=ms(Nt,vt),clay=Io(Tt.clay,.42*Tt.damp,D.mud*.86)
        const qt=route?K(.16+.87*clay+.14*at.force,0,.91):clay
        const At=r()<qt?a1:Bc
        if (Tt.puddle>0 && r()<Tt.puddle*(route?.77:.91)) continue;
        H(D,Nt,vt,false,At,Tt,at.force,F*pt,at)
        if(route){
          // A short, low tail of torn-up soil. Sample by emission rather
          // than per frame so high-refresh displays get the same density.
          if(Tt.puddle>.12||r()>.16)continue
          const plume=o[h]
          H(D,Nt,vt,false,Oo,Tt,at.force,F*pt,at)
          plume.size=.078+.118*r()
          plume.duration=.19+.12*r()
          plume.end=plume.start+plume.duration
          plume.vy*=.39
          plume.alpha=.24+.17*clay
          plume.r*=.51;plume.g*=.51;plume.b*=.51
        }else if (gt % 4 === 0 && Tt.wetness > 0.38 && Tt.puddle <= 0.01) {
          let Vt = o[h];
          H(D, Nt, vt, false, Oo, Tt, at.force, F * pt, at), Vt.size = 0.12 + 0.21 * r(), Vt.duration = 0.21, Vt.end = Vt.start + Vt.duration, Vt.vy *= 0.57, Vt.alpha = 0.56 * Tt.wetness, Vt.r = 0.17 + 0.27 * Tt.puddle, Vt.g = 0.08 + 0.46 * Tt.puddle, Vt.b = 0.041 + 0.66 * Tt.puddle;
        }
      }
    }
    g += ot * ((45 + ct * 97) * F + (Y ? 19 * D.land : 0)), d += ot * (1 - z.wetness) * ((27 + ct * 24) * F + (Y ? 4 * D.land : 0));
    let O = bn(58, Ro(g)), nt = bn(14, Ro(d));
    g -= Ro(g), d -= Ro(d);
    for (let at = 0; at < O + nt; at++) {
      let dt = r(), ht = at < O && r() < 0.29, tyre = ht ? front : rear, gt = tyre.s - et * dt, pt = tyre.u - D.velocity * F * dt;
      if (je(gt) || external && !ht && at < O) continue;
      let Nt = ms(gt, pt);
      if (Nt.puddle>0 && r()<Nt.puddle) continue;
      H(D, gt, pt, ht, at >= O ? Oo : Bc, Nt, ct, F * dt);
    }
  }
  function it(D, F, W, tt = false, et = false) {
    u.length = 0;
    for (let Y of k) M[Y] = 0;
    l = F.matrixWorldInverse.elements, b = 1 / F.projectionMatrix.elements[5], p = F.aspect, x = W.quality === "Speed" ? 0.48 : W.quality === "Ultra" ? 1.23 : W.quality === "High" ? 1 : 0.86 - 0.37 * (W.pressure || 0), w = tt ? 0 : W.time, T = D.time + (D.coast?.age || 0);
    let ct = T - c;
    if (et || D.tour || c < 0 || ct < 0 || ct > 0.51 || i - D.s > 1 || D.resetTime) {
      spray.reset(D)
      for (let Y of o) Y.end = -1;
      for (let Y of J) Y.end = -1;
      rt = -1, ct = 0, i = D.s, g = d = y = 0, m = D.land;
    }
    if (!et) {
      const external=D.chase||D.replay||W.externalCamera||W.cameraView==="drone"||W.cameraView==="chase"
      let Y = W.cameraView === "helmet" && !external && !D.tour && !D.coast;
      if (ct > 0) Z(D, ct, tt, Y, external)
      if (Y && !tt) $(F,D)
      spray.draw(T,l,waterDrop)
      if (!D.departure && !D.resetTime) {
        let C = tn(D.s), ot = P(Me[0] - 22, Me[0], D.s) * (1 - P(Me[1] - 9, Me[1], D.s));
        if(!route){A(D, W.forest * (1 - C) * (1 - ot), W.wind, tt), I(D.s), j(D), tt || Q(D);}
      }
      for (let C of o) {
        if (C.end <= T) continue;
        let { kind: ot, size: st, seed: z } = C, U = ot === Oo, O = ot === _o, nt = T - C.start, at = nt / C.duration, dt = nt / (1 + nt * (U ? 2.2 : O ? 1.9 : ot === a1 ? 0.52 : 0.97)), ht = C.x + C.vx * dt + (U ? nt * W.wind[0] * 0.78 : 0), gt = C.y + nt * (C.vy - (U ? 0 : 4.905 * nt)), pt = C.z + C.vz * dt + (U ? nt * W.wind[1] * 0.83 : 0), Nt = gt - C.y;
        if(C.grade){gt+=C.grade*dt;Nt=gt-C.y}
        if (!U && Nt < 0.35 && nt > 0.06) {
          let At = G(C.s), Vt = ht - C.x, Te = pt - C.z, Qe = $t(G(C.s + Vt * At.n - Te * At.c), C.u + Vt * At.c + Te * At.n);
          if (gt < Qe) {
            C.end = -1;
            continue;
          }
        }
        let vt = U ? st + nt * (1.62 + z * 1.21) : st, Tt = U ? vt * 0.78 : O ? vt * 2.13 : vt * (0.56 + 0.61 * z), Wt = U ? C.angle + C.spin * nt * 0.047 : O ? ge(C.angle) * 0.52 : C.angle + C.spin * nt, qt = C.alpha * (1 - P(U ? 0.13 : 0.61, 1, at)) * P(0, 0.026, at);
        R(ht, gt, pt, vt, Tt, Wt, qt, ot, C.r, C.g, C.b, z);
      }
    }
    m = D.land, i = D.s, c = T, u.sort(O0), v.count = u.length;
    for (let Y = 0; Y < u.length; Y++) {
      let C = u[Y], ot = Y * Do;
      a[ot] = C.x, a[ot + 1] = C.y, a[ot + 2] = C.z, a[ot + 3] = C.seed, a[ot + 4] = C.rx, a[ot + 5] = C.ry, a[ot + 6] = C.angle, a[ot + 7] = C.kind, a[ot + 8] = C.r, a[ot + 9] = C.g, a[ot + 10] = C.b, a[ot + 11] = C.alpha;
    }
    return W.airDebris = { ...M }, v;
  }
  return v;
}
function Oc(t, e, o) {
  const clods=route?soilClods(t,yn,route.weather.soil):null
  let n = new Ds(2, 2), s = new ti();
  s.index = n.index, Object.assign(s.attributes, n.attributes);
  let r = new Vs(o.buffer, Do);
  r.setUsage(yo);
  for (let [i, m] of [["particle", 0], ["ellipse", 4], ["particleColor", 8]]) s.setAttribute(i, new As(r, 4, m));
  let a = new jo({ depthTest: true, depthWrite: false, transparent: true, fog: false }), f = Kt("particle", "vec4"), u = Kt("ellipse", "vec4"), h = Kt("particleColor", "vec4");
  a.positionNode = wt(() => {
    let i = po(u.z), m = ee(u.z), g = u.xy.mul(We.xy), d = kr.element(0).xyz, y = kr.element(1).xyz;
    return f.xyz.add(d.mul(g.x.mul(i).sub(g.y.mul(m)))).add(y.mul(g.x.mul(m).add(g.y.mul(i))));
  })(), a.fragmentNode = wt(() => {
    let i = Ft().mul(2).sub(1), m = u.w, g = zt(i, i), d = It(g.oneMinus()), y = h.a.toVar(), l = h.rgb.toVar(), b = f.w;
    return we(m.lessThan(0.5), () => {
      let p = i.mul(0.24).add(ft(b, b.mul(3.47))).add(e.time.mul(0.013)), x = bt(e.weather, p).level(0), w = x.r.mul(0.88).add(x.g.mul(0.47)).add(x.b.mul(0.12));
      y.mulAssign(It(w.mul(1.63).sub(0.46)).mul(d).mul(d));
    }).ElseIf(m.lessThan(1.5), () => {
      y.mulAssign(d.mul(d).mul(0.56).add(q(0, 0.29, g).oneMinus().mul(0.44)));
    }).ElseIf(m.lessThan(2.5), () => {
      let p = i.x.mul(0.53).add(i.y.mul(0.82)).add(b.sub(0.5).mul(0.31)), x = q(0.57, 0.72, Ht(p)).oneMinus();
      y.mulAssign(x.mul(q(0.61, 0.96, g).oneMinus())), l.mulAssign(lt(_(0.39, 0.48, 0.56), _(1.86, 1.58, 1.38), q(0.07, 0.17, p)));
    }).ElseIf(m.lessThan(3.5), () => {
      let p = q(0.37, 0.79, g);
      y.mulAssign(d.mul(1.8).clamp()), l.mulAssign(p.mul(0.55).add(0.45));
      let x = i.sub(ft(-0.26, 0.41));
      l.addAssign(q(0, 0.18, zt(x, x)).oneMinus().mul(1.69));
    }).ElseIf(m.lessThan(4.5), () => {
      let p = bt(e.weather, ft(i.x.mul(0.031).add(b), i.y.mul(0.42).add(e.time.mul(0.012)))).level(0), x = It(p.r.mul(1.35).add(p.g.mul(0.4)).sub(0.22));
      y.mulAssign(d.mul(d).mul(x));
    }).ElseIf(m.lessThan(5.5), () => {
      let p = i.y.add(i.x.mul(i.x).mul(0.26)), x = Ht(p).add(q(-0.35, 1, i.x).mul(0.63));
      y.mulAssign(q(0.31, 0.79, x).oneMinus().mul(d.mul(3).clamp())), l.mulAssign(q(-0.27, 0.18, p).mul(0.55).add(0.71));
    }).ElseIf(m.lessThan(6.5), () => {
      let p = bt(e.weather, i.mul(0.021).add(ft(b, b.mul(6.7)))).level(0).r.sub(0.5), x = g.add(Ht(i.x.mul(0.73).add(i.y).sub(b.mul(0.3))).mul(0.39)).add(p.mul(0.91));
      y.mulAssign(q(0.72, 0.89, x).oneMinus());
      let w = q(-0.14, 0.28, i.y.sub(i.x.mul(0.67)).add(p.mul(1.64)));
      l.mulAssign(w.mul(1.26).add(0.34).add(p.mul(0.61)));
      let T = q(0.49, 0.77, x).mul(w).mul(q(0.07, 0.22, p));
      l.addAssign(_(0.29, 0.215, 0.142).mul(T));
    }).Else(() => {
      let p = i.sub(ft(-0.37, 0.46)), x = q(2e-3, 0.065, zt(p, p)).oneMinus(), w = q(0.36, 0.79, g), T = q(0.14, 0.73, i.y.negate().add(i.x.mul(0.28)));
      l.assign(l.mul(T.mul(1.79).add(0.057)).add(x.mul(2.42))), y.mulAssign(It(w.mul(0.54).add(0.045).add(x)).mul(q(0.73, 1, g).oneMinus()));
    }), Pt(l, y);
  })();
  let c = new ro(s, a);
  return c.frustumCulled = false, c.visible = false, c.renderOrder = 1800, t.add(c), (i = false) => {
    const count=clods?clods(o.buffer,o.count,Do,a1,i):o.count
    c.visible = i || count > 0, s.instanceCount = i ? 1 : Math.min(count, yn), c.visible && (r.clearUpdateRanges(), r.addUpdateRange(0, s.instanceCount * Do), r.needsUpdate = true);
  };
}
var { sin: Ho, cos: Xn, sqrt: h1, PI: Zn, tan: $0, abs: x3 } = Math;
function g1(rear=false,portable=false){
  return knobbyWheel(new Yt(),rear?.334:Ns,rear,portable);
}
function ma(t, e, o) {
  let n = new no();
  t.add(n);
  let s = Wn(n, g1(false, o), e), r = new Bt(), a = new eo(), f = new oo(), u = new yt(), h = new yt(1, 1, 1);
  function c(i, m, g, d, y) {
    if (y || Math.abs(g[0]) > 1 + .5*i.aspect) {
      s.visible = false;
      return;
    }
    soilWheel(s.geometry,m);
    let { width: l, height: b, bottom: p } = yi(i.aspect, d), [x, w, T] = d ? [0, 0, 0] : g, v = T * Zn / 180, S = 2 * $0(i.fov * Zn / 360), M = 0.5 - p - b * (0.25 - w + 0.674 * Xn(v)) - 0.0175, k = l * x + b * 0.674 * Ho(v) + l * 43e-4, R = M * S, N = 1.14, A = Ns, I = N + A * R / h1(1 + R * R);
    u.set(k * S * I, -R * N - A * h1(1 + R * R), -N), u.x -= Ho(m.fork) * (I - N) + 0.8 * Ho(v) * A / h1(1 + R * R), a.setFromEuler(f.set(-m.spin, -m.fork, -v, "ZYX")), r.compose(u, a, h).premultiply(i.matrixWorld), Zt(s, r);
  }
  return { pose: c, front: s, group: n };
}
var { sin: Ke, cos: Fe, min: ya, max: ha, PI: tl, atan2: xa, atan: el } = Math, Ne = new yt(), yr = new yt(), ho = new yt(), hr = new Bt(), Kn = new Bt(), Qn = new Bt(), go = new Bt(), ga = new yt(0, 1.016, -0.42), ol = new yt(), nl = new oo(), gr = new yt(0, 0.91, 0.416).normalize();
// Restore road assistance gradually as the suspension absorbs the landing.
function flightBlend(rider, path) {
  return path ? P(0, .18, path.age) : P(0, .44, rider.land || 0);
}
function pa(t, e) {
  const flight = t.departure || t.flight;
  if (flight) return e.set(flight.x, t.y, flight.z);
  let o = G(t.s);
  return e.set(o.x + o.c * t.u, t.y, o.z + o.n * t.u);
}
function sl(t, e, o) {
  let n = G(e.s), s = e.departure, r = e.coast;
  pa(e, Ne);
  // Release the launch camera's offsets without sampling the next bend.
  const path = s || e.flight, launch = path?.station ?? e.s;
  const airborne = flightBlend(e, path);
  let a = P(3, 37, e.v), f = s ? P(0, 1.22, s.age) : 0, u = r ? P(0.23, 1, r.progress) : 0, h = el((G(launch + 5.4).h - G(launch - 5.4).h) / 10.8), c = mt(h * 0.81 + e.pitch * 0.14, K(e.pitch, -0.39, 0.18), airborne) * (1 - u), i = e.manual ? e.heading : mt(e.heading, G(launch).a, (o ? 0.72 : 0.38) * (1 - airborne));
  // Orbit the boom around the rider, then resolve ground clearance at the
  // new camera position. Neither the chassis nor its contact points move.
  let g = (s ? mt(i, xa(s.vx, -s.vz) + (o ? 0.24 : 0.68), f) : i) + (e.viewYaw || 0) + (o || e.manual ? 0 : Ms(launch) * (1 - airborne)), d = e.viewPitch || 0;
  let y = 4.94 + 0.28 * a + 1.05 * u + 0.25 * f, l = 0.265 - c - d * 0.77 - 0.102 * u, b = y * Fe(l), p = n.n * Ke(g) + n.c * Fe(g), x = G(e.s - b * p), w = e.u + b * (n.n * Fe(g) - n.c * Ke(g)), T = $t(x, w), v = ha(1.13 + y * Ke(l), T - Ne.y + 0.54);
  t.position.set(Ne.x - Ke(g) * b, Ne.y + v, Ne.z + Fe(g) * b);
  let S = 1.88 + 0.09 * a + 0.38 * u - 0.18 * f - 0.49 * P(0.28, 3.8, e.jump), M = (e.roll * 0.274 + e.body.lean * 0.32 * (1 - airborne)) * (1 - 0.7 * f);
  return yr.set(Ne.x + Fe(g) * M, Ne.y + S, Ne.z + Ke(g) * M), t.lookAt(yr), o || t.rotateZ(-0.056 * e.roll), t.fov = 65.5 + 5 * a + 1.3 * f + 7 * u + ha(0, 0.448 - t.aspect) * 46, t.near = 0.29, Ne.y += 0.97, t.userData.subject = Ne, true;
}
function wa(t, e, o) {
  if (e.chase) return sl(t, e, o);
  let n = e.departure;
  if (!(!!n && e.edgeView !== false)) return t.userData.subject = null, false;
  let r = o ? 0 : P(0.05, 1.9, n.age), a = Math.atan2(n.vx, -n.vz), f = a + 0.445 + 0.434 * r + (e.viewYaw || 0), u = 4.64 + r * 0.15, h = 2.1 - 0.16 * r + ya(0.33, 0.042 * e.jump) - (e.viewPitch || 0)*1.85;
  return Ne.set(n.x, e.y + 0.95, n.z), t.position.set(n.x - Ke(f) * u, e.y + h, n.z + Fe(f) * u), yr.set(n.x + Ke(a) * 0.24, e.y + 1.52, n.z - Fe(a) * 0.24), t.lookAt(yr), t.fov = 65.5 + r * 3.1, t.userData.subject = Ne, t.near = 1.18, true;
}
function Jn(t = 1, e = 1) {
  if (typeof document > "u") return new OffscreenCanvas(t, e);
  let o = document.createElement("canvas");
  return o.width = t, o.height = e, o;
}
function Ta(t, e, o, n, s, r = 0) {
  let a = t.length / (10 * o), f = [], u = 10, h = 10, c = 0;
  for (let T = 0; T < a - 1; T += h) for (let v = 0; v < o - 1; v += h) {
    let S = Math.min(h, o - 1 - v) + 1, M = Math.min(h, a - 1 - T) + 1;
    f.push({ x: v, y: T, w: S, h: M }), c += S * M;
  }
  let i = n(c * u * 4), m = n(e.length * 4), g = n(f.length * 10 * 4), d = new Float32Array(s.buffer, i, c * u), y = new Uint32Array(s.buffer, m, e.length), l = new Float32Array(s.buffer, g, f.length * 10), b = new Uint32Array(s.buffer, g, f.length * 10), p = 0, x = 0, w = 0;
  for (let { x: T, y: v, w: S, h: M } of f) {
    b[w] = p, b[w + 1] = S * M, b[w + 2] = x, b[w + 3] = (S - 1) * (M - 1) * 6;
    let k = 1e6, R = 1e6, N = 1e6, A = -1e6, I = -1e6, V = -1e6;
    for (let E = 0; E < M; E++) {
      let B = (v + E) * o + T;
      d.set(t.subarray(B * u, (B + S) * u), p * u);
      for (let j = 0; j < S; j++) {
        let H = (B + j) * u, L = t[H], J = t[H + 1], rt = t[H + 2];
        k = Math.min(k, L), R = Math.min(R, J), N = Math.min(N, rt), A = Math.max(A, L), I = Math.max(I, J), V = Math.max(V, rt);
      }
      if (p += S, E === M - 1) continue;
      let Q = ((v + E) * (o - 1) + T) * 6;
      for (let j = Q; j < Q + (S - 1) * 6; j++) {
        let H = e[j] - B;
        y[x++] = E * S + (H >= o ? S + H - o : H);
      }
    }
    l[w + 4] = (k + A) * 0.5, l[w + 5] = (R + I) * 0.5, l[w + 6] = (N + V) * 0.5, l[w + 7] = 0.5 * (A - k) + 0.03, l[w + 8] = 0.5 * (I - R) + 0.03 + r, l[w + 9] = 0.5 * (V - N) + 0.03, w += 10;
  }
  return { ptr: i, idx: m, info: g, count: f.length };
}
async function p1(t, e) {
  const updateSun=portableSun(Jn);
  const drawHangers=portableHangers(), hangerBatches=[];
  let lightAtlas;
  if (!e) {
    let I = route?.weather?.sea!=null ? __COASTAL__ : __RASTER__;
    e = Uint8Array.fromBase64 ? Uint8Array.fromBase64(I) : Uint8Array.from(atob(I), (V) => V.charCodeAt(0));
  }
  let n = (await WebAssembly.instantiate(e)).instance.exports, s = n.memory, r = t.getContext("2d", { alpha: false }), a = Jn(), f = a.getContext("2d", { willReadFrequently: true }), u = false, h = Number(n.__heap_base.value), c, i, m;
  function g(I) {
    let V = h;
    return h = h + I + 15 & -16, h > s.buffer.byteLength && (s.grow(Math.ceil((h - s.buffer.byteLength) / 65536) + 32), c = null), V;
  }
  let d = 66e4, y = g(d * 4), l = g(d * 4), b = /* @__PURE__ */ new Map(), p = /* @__PURE__ */ new WeakMap(), x = /* @__PURE__ */ new WeakMap(), w = g(16 * 512 * 4), T = g(3 * 512 * 4), v = g(yn * Do * 4);
  function S(I, V, E, B) {
    let Q = I?.image;
    if (!Q) {
      n.tex(V, 0, 1, 1, 0, 0, 0, E);
      return;
    }
    let j = V === 15 || E === 11 ? 1 : Math.min(1, (V === 14 ? 768 : V === 13 ? 512 : E === 14 || E === 2 || E === 7 ? 2048 : 1024) / Math.max(Q.width, Q.height)), H = x.get(I);
    if (H?.res === j && V !== 15) {
      for (let [X, $, Z, it] of H.levels) n.tex(V, X, $, Z, it, I.wrapT === 1e3 ? 1 : 0, B ? 1 : 0, E);
      return;
    }
    let L = [], J = Math.round(Q.width * j), rt = Math.round(Q.height * j), ut = 0;
    for (; J > 2 && rt > 2 && ut < 12; ) {
      a.width = J, a.height = rt, I.flipY !== false && f.setTransform(1, 0, 0, -1, 0, rt), f.imageSmoothingEnabled = true, f.imageSmoothingQuality = "medium", f.drawImage(Q, 0, 0, J, rt);
      let X = f.getImageData(0, 0, J, rt).data, $ = g(V === 15 ? J * rt * 2 : X.length);
      // The mountain texture also holds surveyed normals, and the river
      // chart holds flow vectors. Do not copy their historic sun masks.
      if(E===4)for(let k=3;k<X.length;k+=4)X[k]=255;
      if(E===11&&I.name==="river")for(let y=2785;y<rt;y++)
        for(let x=324;x<J;x++)X[(y*J+x)*4]=255;
      if (V === 15) {
        let Z = new Uint16Array(s.buffer, $, J * rt);
        lightAtlas={ptr:$,width:J,height:rt};
        for (let it = 0; it < J * rt; it++) Z[it] = X[it * 4] | X[it * 4 + 1] >> 4 << 8 | X[it * 4 + 2] >> 4 << 12;
      } else new Uint8Array(s.buffer, $, X.length).set(X);
      if (L.push([ut, J, rt, $]), n.tex(V, ut++, J, rt, $, I.wrapT === 1e3 ? 1 : 0, B ? 1 : 0, E), V === 15 || E === 4 || E === 11) break;
      J >>= 1, rt >>= 1;
    }
    a.width = a.height = 1, V !== 15 && x.set(I, { res: j, levels: L });
  }
  function M(I) {
    let V = I.geometry, E = I.material, B = E.name, Q = B === "road", j = B === "massif", H = B === "slope", L = { road: 2, grass: 3, massif: 4, slope: 5, bough: 6, flag: 7, rock: 8, bark: 9, machine: 10, lake: 11, spill: 12, airframe: 13, timber: 14, arch: 15 }[B] || 0, J = b.get(E);
    if (J === void 0) {
      if (J = b.size + (b.size >= 13 ? 3 : 0), J >= 24) throw new Error("Exceeded portable material slots");
      if (b.set(E, J), S(E.map, J, L, E.alphaTest), Q) {
        S(E.userData.shadow, 15, 0, false), S(E.userData.ground, 14, 0, false), S(E.userData.rock, 13, 0, false);
        let { data: z, width: U, height: O } = E.userData.trail.image, nt = g(z.length);
        new Uint8Array(s.buffer, nt, z.length).set(z), n.trail(nt, U, O);
      }
    }
    let rt = V.attributes, ut = rt.position.count;
    if (ut > 28672 && !V.userData.columns) throw new Error("Portable mesh batch too large");
    let X = rt.position.array, $ = rt.uv.array, Z = rt.color.array, it = rt.normal.array, D = rt.drain?.array, F = rt.bend?.array, W = rt.chart?.array, tt = !!V.userData.columns, et = tt ? 0 : g(ut * 40), ct = tt ? 0 : g(V.index.count * 4), Y = tt ? new Float32Array(ut * 10) : new Float32Array(s.buffer, et, ut * 10);
    for (let z = 0; z < ut; z++) {
      let U = z * 10, O = z * 3;
      if (Y[U] = X[O], Y[U + 1] = X[O + 1], Y[U + 2] = X[O + 2], Y[U + 3] = $[z * 2], Y[U + 4] = $[z * 2 + 1], Y[U + 5] = L === 11 || L === 12 ? Z[O] : Math.sqrt(Math.max(0, Z[O])), Y[U + 6] = Q || H || j || L === 11 || L === 12 ? Z[O + 1] : Math.sqrt(Z[O + 1]), Y[U + 7] = Q || H || j || L === 11 || L === 12 ? Z[O + 2] : Math.sqrt(Z[O + 2]), Q) {
        let nt = it[O] * Rt[0] + it[O + 1] * Rt[1] + it[O + 2] * Rt[2];
        Y[U + 5] *= Math.sqrt(Math.min(1.38, 0.49 + 1.6 * Math.max(0, nt)));
        let at = D[z * 4];
        Y[U + 8] = at;
        let dt = 1 - P(-0.04, 0.58, W[z * 4 + 3]);
        Y[U + 5] *= 1 - 0.46 * dt, Y[U + 9] = Math.abs(at) > 1.49 ? -Math.max(dt * 0.39, 1 - Math.abs(it[O + 1])) : D[z * 4 + (at < 0 ? 2 : 3)];
      } else H && (Y[U + 5] = Z[O + 2], Y[U + 7] = it[O] * Rt[0] + it[O + 1] * Rt[1] + it[O + 2] * Rt[2]), Y[U + 8] = L === 8 ? Math.sqrt(rt.parentRock.getW(z)) : H || L === 15 ? it[O] : F?.[z] || 0, Y[U + 9] = it[O + 1];
    }
    if (tt) {
      let U = { tiles: Ta(Y, V.index.array, V.userData.columns, g, s, L === 11 ? 0.21 : 0), id: J };
      return p.set(I, U), U;
    }
    new Uint32Array(s.buffer, ct, V.index.count).set(V.index.array);
    let C = 0;
    if (I.isInstancedMesh && (C = g(it.byteLength * (L === 8 ? 3 : 1)), new Float32Array(s.buffer, C, it.length).set(it), L === 8)) {
      new Float32Array(s.buffer, C + it.byteLength, it.length).set(rt.parentNormal.array);
      let z = new Float32Array(s.buffer, C + it.byteLength * 2, it.length), U = rt.parentRock.array;
      for (let O = 0; O < ut; O++) for (let nt = 0; nt < 3; nt++) z[O * 3 + nt] = U[O * 4 + nt];
    }
    let ot = null;
    if (I.isInstancedMesh && L !== 10 && L !== 13) {
      let z = 0, U = 0, O = 0;
      for (let nt = 0; nt < ut; nt++) z = Math.max(z, Math.hypot(X[nt * 3], X[nt * 3 + 2])), U = Math.min(U, X[nt * 3 + 1]), O = Math.max(O, X[nt * 3 + 1]);
      ot = { r: z, mid: (U + O) * 0.5, h: (O - U) * 0.5 };
    }
    let st = { v: et, n: ut, index: ct, count: V.index.count, id: J, normals: C, bounds: ot };
    return p.set(I, st), st;
  }
  function k(I) {
    if (!I.visible) return;
    let { v: V, n: E, index: B, count: Q, id: j, normals: H, bounds: L, tiles: J } = p.get(I) || M(I);
    const chain=I.geometry.userData.chain;
    if(chain && p.get(I).chainPhase!==chain.phase){
      const pos=I.geometry.attributes.position.array,norm=I.geometry.attributes.normal.array;
      const packed=new Float32Array(s.buffer,V,E*10);
      const begin=chain.start*3, end=begin+chain.count*3;
      new Float32Array(s.buffer,H+begin*4,end-begin).set(norm.subarray(begin,end));
      for(let j=begin,k=chain.start*10;j<end;j+=3,k+=10){
        packed[k+1]=pos[j+1]; packed[k+2]=pos[j+2];
      }
      p.get(I).chainPhase=chain.phase;
    }
    const tread=I.geometry.userData.tread;
    if(tread && p.get(I).treadKey!==tread.key){
      const packed=new Float32Array(s.buffer,V,tread.clean.length/3*10);
      const {color,uv}=I.geometry.attributes;
      for(let j=0,k=0;j<tread.clean.length;j+=3,k+=10){
        packed[k+3]=uv.array[j/3*2];
        packed[k+5]=Math.sqrt(color.array[j]);
        packed[k+6]=Math.sqrt(color.array[j+1]);
        packed[k+7]=Math.sqrt(color.array[j+2]);
      }
      p.get(I).treadKey=tread.key;
    }
    if(I.name==="Bridge hangers"){hangerBatches.push(p.get(I));return;}
    if (J) n.terrain(J.ptr, J.idx, J.info, J.count, j);
    else if (H) {
      let rt = new Float32Array(s.buffer, w, I.count * 16);
      rt.set(I.instanceMatrix.array.subarray(0, I.count * 16));
      let ut = I.geometry.attributes.treeVisibility;
      if (ut) for (let $ = 0; $ < I.count; $++) rt[$ * 16 + 3] = ut.array[$];
      let X = I.geometry.attributes.stoneScale;
      if (X) {
        let $ = I.geometry.attributes.waterline.array;
        for (let Z = 0; Z < I.count; Z++) rt[Z * 16 + 3] = X.array[Z * 2 + 1], rt[Z * 16 + 7] = $[Z * 3], rt[Z * 16 + 11] = $[Z * 3 + 1], rt[Z * 16 + 15] = $[Z * 3 + 2];
      }
      new Float32Array(s.buffer, T, I.count * 3).set(I.instanceColor.array.subarray(0, I.count * 3)), n.instances(V, E, B, Q, j, w, T, H, I.count, L?.r || 0, L?.mid || 0, L?.h || 0);
    } else n.batch(V, E, B, Q, j);
  }
  function R(I) {
    let V = g(I.byteLength);
    new Uint8Array(s.buffer, V, I.byteLength).set(I);
    let E = hi(), B = g(E.byteLength);
    new Uint8Array(s.buffer, B, E.byteLength).set(E), n.clouds(V, B);
  }
  function N(I, V, E, B) {
    V.updateMatrixWorld();
    let Q = m * 0.5 * V.projectionMatrix.elements[5];
    new Float32Array(s.buffer, n.camera(), 16).set(V.matrixWorldInverse.elements);
    let j = new Float32Array(s.buffer, n.environment(), 625);
    if (j.set(E.zenithRGB, 0), j.set(E.horizonRGB, 3), j.set(E.sunVector, 6), j.set(E.valleyFogColor, 9), j[12] = E.valleyFogDensity, j[13] = E.averageTrailWetness, j.set(E.puddleGlintTint, 14), j.set(E.eye, 17), j[20] = E.time, j[21] = E.localHaze, j[22] = E.fogScaleHeight, j.set(E.cloudOffset, 23), j.set(E.wind, 25), j[27] = E.exposure || 1, j[28] = E.quality === "Speed" ? 0 : 1 - (E.pressure || 0) * 0.76, j.set(E.tyreTrail, 621), j[29] = -18, j[30] = -1090, j[31] = 1 / 16e3, j.set(E.silhouetteRidgeHeights, 32), j.set(E.ridgeSlopes, 224), j.set(E.ridgeDistances, 416), j.set(E.bikeContact, 608), j[612] = E.contactWeight, j[613] = E.machineLight, j[614] = E.bikeHeight, j[615] = E.helmetCaster ? 2 : E.riderPose ? 1 : 0, j.set(E.bootContact, 616), !u) {
      let L = I.children.find((J) => J.material?.name === "massif");
      L && !p.has(L) && M(L), u = true;
    }
    if(lightAtlas)updateSun(I,E,new Uint16Array(s.buffer,lightAtlas.ptr,lightAtlas.width*lightAtlas.height),lightAtlas.width,lightAtlas.height,mesh=>{
      const rec=p.get(mesh);
      return rec?.v ? new Float32Array(s.buffer,rec.v,rec.n*10) : null;
    });
    hangerBatches.length=0;
    n.begin(i, m, y, l, Q);
    let H;
    for (let L of I.children) if (L.visible && L.isGroup) {
      if (L.userData.stands) H = L;
      else if (L.userData.station === void 0) {
        // mode 2 projects the physical model without drawing its pixels.
        // Leave the screen-space wheel visible, out of the light pass.
        const cockpit=E.helmetCaster && L.userData.cockpitWheel;
        if(cockpit)new Float32Array(s.buffer,n.environment(),625)[615]=0;
        for (let J of L.children) k(J);
        if(cockpit)new Float32Array(s.buffer,n.environment(),625)[615]=2;
      }
    }
    for (let L of I.children) if (L.visible && L.isGroup && L.userData.station !== void 0) for (let J of L.children) k(J);
    if (H) for (let L = 0; L < 3; L++) {
      L > 0 && n.tileDepth();
      for (let J of H.children) J.userData.detail === L && k(J);
    }
    for (let L of I.children) L.visible && L.isMesh && L.material.name !== "lake" && L.material.name !== "spill" && k(L);
    if (E.basinVisible || E.whitewater) {
      for (let L of I.children) L.visible && L.material?.name === "lake" && k(L);
      for (let L of I.children) L.visible && L.material?.name === "spill" && k(L);
    }
    n.sky(), B?.count && (new Float32Array(s.buffer, v, B.count * Do).set(B.buffer.subarray(0, B.count * Do)), n.particles(v, B.count));
    drawHangers(n,hangerBatches,y,l,i,m,Q);
    n.antialias(E.quality === "High" || E.quality === "Ultra" ? 6 : E.quality === "Speed" || E.pressure > 0.8 ? 1 : 3), c || (c = new ImageData(new Uint8ClampedArray(s.buffer, l, i * m * 4), i, m)), t.width !== i && (t.width = i), t.height !== m && (t.height = m), r.putImageData(c, 0, 0);
  }
  function A(I, V) {
    let E = Math.min(1, Math.sqrt(d / (I * V)));
    i = Math.floor(I * E), m = Math.floor(V * E), c = null;
  }
  return { render: N, setSize: A, weather: R, prepare(I) {
    for (let V of I.children) p.has(V) || M(V);
  }, get memory() {
    return h;
  }, software: true };
}
function ll(t) {
  if (t.quality === "Ultra" || t.quality === "High" || (t.cameraView === "tour" || t.cameraView === "drone") && t.quality === "Auto" && t.pressure < 0.4) {
    if (t.basinVisible && t.station > (t.quality === "Ultra" ? 1090 : 1160) && t.station < 1396 && t.eye[1] > Ut + 0.2) return Ut;
    if (t.whitewater && t.station > 491 && t.station < 668 && t.eye[1] > Ie + 0.2 && (t.quality === "Ultra" || t.eye[1] < Ie + 22 || t.cameraView === "tour" || t.cameraView === "drone")) return Ie;
  }
}
function ul(t) {
  if (t.whitewater && (t.quality === "Ultra" || (t.cameraView === "tour" || t.cameraView === "drone") && (t.quality === "High" || t.quality === "Auto" && t.pressure < 0.4))) {
    if (t.station >= (t.quality === "Ultra" ? 1792 : 1850) && t.station < (t.quality === "Ultra" ? 2110 : 1950)) return tr(t.station + 19, -15, 11);
    if (t.station >= (t.quality === "Ultra" ? 2110 : 2170) && t.station < (t.quality === "Ultra" ? 2304 : 2200)) return tr(t.station + 12, -11, 8);
  }
}
export function waterMirrors(t, e, o, n, s) {
  const surfaces=[], sight=new xo(), viewProjection=new Bt(), pass={};
  let a = new Uint8Array(768), f = new Rs(a, 192, 1, B1);
  f.wrapS = ts, f.magFilter = f.minFilter = No;
  let webGPU = t.backend.isWebGPUBackend === true, u = webGPU || t.backend.isWebGLBackend === true, h = u ? new Ss(1, 1, { type: on, depthBuffer: true, colorSpace: ks.workingColorSpace }) : null, c = u ? o.clone() : null, i = io(new Bt()), m = io(0), g = io(new yt(...di)), d = new yt(), y = new yt(), l = new _1(), b = new zs(), p = new zs(), x = -100, w = 0, T, v = io(new zs(0, 1, 0, 0)), S = io(0.42), M = new eo(), k = new yt(), R = wt(([A, I, V, E]) => {
    if(route)return n.reflectedSky(I);
    let B = Es(I.x, I.z.negate()).div(2 * Math.PI).add(0.0026041666666666665), Q = bt(f, ft(B, 0.5)).level(0), j = Q.r.mul(1.5).sub(0.2), H = I.y.div(xt(1e-3, I.xz.length())), L = q(j.sub(0.021), j.add(6e-3), H), J = It(H.div(xt(0.08, j))), rt = Q.b.mul(255 / 0.026).mul(J.mul(0.34).add(0.66)), ut = A.add(I.mul(rt.div(xt(0.18, I.xz.length())))), X = ut.xz.sub(ft(-18, -1090)).div(16e3).add(0.5), $ = bt(s, X).level(0.46), Z = $.rg.mul(2).sub(1), it = xt(1e-4, Mt(1).sub(zt(Z, Z))).sqrt(), D = It(zt(_(Z.x, it, Z.y), n.sun)), F = q(0.33, 0.56, it.add($.b.sub(0.5).mul(0.5))), W = q(770, 1320, ut.y).mul(F), tt = lt(_(0.021, 0.042, 0.093), _(0.19, 0.39, 0.69), W).add(_(0.48, 0.31, 0.16).mul(D).mul(W.mul(1.46).add(0.53))), et = n.aerial(tt, ut), ct = lt(et, n.reflectedSky(I), L);
    if (!u || !E) return ct.mul(g);
    let Y = i.mul(Pt(A, 1)), C = Y.xy.div(xt(0.01, Y.w)).mul(ft(0.5, -0.5)).add(0.5).add(V.mul(0.61)), ot = bt(h.texture, C).level(0).rgb, st = It(ft(0.5).sub(C.sub(0.5).abs()).mul(18)), z = q(0.085, S, zt(Pt(A, 1), v).abs()).oneMinus();
    return lt(ct, ot, m.mul(z).mul(st.x).mul(st.y)).mul(g);
  });
  function N(A, I, V, instances) {
    if (Math.abs(A.station - x) > 2) {
      let $ = A.ridgeSlopes;
      for (let Z = 0; Z < 192; Z++) a[Z * 4] = Math.max(0, Math.min(255, ($[Z] + 0.2) * 170)), a[Z * 4 + 1] = Math.min(255, Math.max(0, (A.silhouetteRidgeHeights[Z] - 620) * 0.144)), a[Z * 4 + 2] = Math.min(255, A.ridgeDistances[Z] * 0.026), a[Z * 4 + 3] = 255;
      f.needsUpdate = true, x = A.station;
    }
    let E = u ? (route ? A.reflectSea ? route.weather.sea : undefined : ll(A)) : void 0, B = u && !route ? ul(A) : void 0;
    if (E === void 0 && !B || (B ? l.setComponents(-B[0], 1, -B[1], -B[2]).normalize() : l.setComponents(0, 1, 0, -E), l.distanceToPoint(o.position) < 0.2)) return m.value = 0, T = void 0, false;
    let Q = B ? "stream" : E;
    m.value = B ? 0.89 : 1;
    let [H,L] = mirrorSize(I, V, A.quality, B);
    if (A.cameraView !== "drone" && A.quality !== "Ultra" && ++w < (B ? 4 : 3) && T === Q && h.width === H && h.height === L && k.distanceToSquared(o.position) < 9 && Math.abs(M.dot(o.quaternion)) > 0.997) return false;
    w = 0;
    let J = l.normal;
    v.value.set(J.x, J.y, J.z, l.constant), S.value = B ? 1.27 : 0.42, h.setSize(H, L), c.layers.set(1), c.fov = o.fov, c.aspect = o.aspect, c.near = o.near, c.far = o.far, c.position.copy(o.position).addScaledVector(J, -2 * l.distanceToPoint(o.position)), d.set(0, 0, -1).applyQuaternion(o.quaternion).reflect(J), y.set(0, 1, 0).applyQuaternion(o.quaternion).reflect(J).negate(), c.up.copy(y), c.lookAt(d.add(c.position)), c.coordinateSystem = t.coordinateSystem, c.updateProjectionMatrix(), c.updateMatrixWorld(), l.constant += 0.022, l.applyMatrix4(c.matrixWorldInverse), b.set(l.normal.x, l.normal.y, l.normal.z, l.constant), p.set(Math.sign(b.x), Math.sign(b.y), 1, 1).applyMatrix4(c.projectionMatrixInverse);
    let rt = b.dot(p);
    if (rt <= 1e-5) return m.value = 0, T = void 0, false;
    clipMirror(c.projectionMatrix,b,rt,webGPU);
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert(), i.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse);
    h.viewport.set(0,0,H,L);
    h.scissorTest=false;
    // Slower presets may reuse a capture for several camera poses.
    if(A.quality==="Ultra" && surfaces.length){
      viewProjection.multiplyMatrices(o.projectionMatrix,o.matrixWorldInverse);
      sight.setFromProjectionMatrix(viewProjection,o.coordinateSystem,o.reversedDepth);
      if(!focusWater(h,c,surfaces,sight,i.value,v.value,S.value)){
        m.value=0;
        T=undefined;
        return false;
      }
    }
    const counters=t.info?.render, calls=counters?.drawCalls, triangles=counters?.triangles;
    const start=performance.now();
    let X = t.getRenderTarget();
    try {
      instances?.limit(c);
      t.setRenderTarget(h), t.render(e, c);
    } finally {
      instances?.restore();
      t.setRenderTarget(X);
    }
    pass.drawMs=performance.now()-start;
    pass.calls=counters?.drawCalls-calls;
    pass.triangles=counters?.triangles-triangles;
    return k.copy(o.position), M.copy(o.quaternion), T = Q, true;
  }
  // Ultra renders the main scene with MSAA, but the water camera uses
  // a separate single-sample pipeline. Prepare its actual target without
  // publishing a reflection until the first real water capture.
  async function warm(width,height,quality) {
    if (!u || quality !== "Ultra" || width <= 1 || height <= 1) return;
    h.setSize(...mirrorSize(width,height,quality,false));
    c.copy(o,false);
    c.layers.set(1);
    c.coordinateSystem=t.coordinateSystem;
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    const previous=t.getRenderTarget(), face=t.getActiveCubeFace?.(), level=t.getActiveMipmapLevel?.();
    try {
      t.initRenderTarget?.(h);
      t.setRenderTarget(h);
      await t.compileAsync(e,c);
    } finally {
      t.setRenderTarget(previous,face,level);
    }
  }
  // Captures belong to this shared renderer. A course can sample a
  // displaced water surface without binding the mirror to its own pass.
  function planar(point,ripple,fallback){
    const clip=i.mul(Pt(point,1)),uv=clip.xy.div(xt(.01,clip.w)).mul(ft(.5,-.5)).add(.5).add(ripple);
    const edge=It(ft(.5).sub(uv.sub(.5).abs()).mul(21));
    return lt(fallback,bt(h.texture,uv).level(0).rgb,m.mul(edge.x).mul(edge.y).mul(q(.01,.3,clip.w)));
  }
  return { reflected: R, planar, update: N, surfaces, pass, warm, get target() {
    return m.value ? h : null;
  } };
}
var pr = wt(([t]) => _t(si.mul(Pt(t, 0)).xyz)), Q3 = _(0, 1, 0), Xo = (t = {}) => new jo({ side: Lo, roughness: 0.88, ...t }), xe = Kt("color", "vec3"), za = (t) => wt(([e, o, n]) => {
  let s = ye(Ht(o), _(4)), r = s.div(xt(1e-4, s.x.add(s.y).add(s.z))), a = e.mul(n);
  return bt(t.rock, a.zy).rgb.mul(r.x).add(bt(t.rock, a.xz).rgb.mul(r.y)).add(bt(t.rock, a.xy).rgb.mul(r.z));
}), ka = wt(([t]) => ee(t.x.mul(0.08).add(t.z.mul(0.37))).mul(0.114).add(po(t.z.mul(0.011).sub(t.x.mul(0.026))).mul(0.17))), fl = wt(([t, e]) => e.add(_(ee(t.z.mul(1.1)), 0, po(t.x.mul(1.7))).mul(0.023)).normalize());
function dl(t) {
  let e = (o) => ft(o.z.mul(0.88).add(o.x.mul(0.62)), o.y.sub(o.x.mul(0.24)).add(o.z.mul(0.31))).mul(0.0325);
  return wt(([o, n, s, r, a, f]) => {
    let u = (R, N, A) => bt(R, o[N].mul(A)).grad(r[N].mul(A), a[N].mul(A)).rgb, h = u(t.floor, "xz", 0.25), c = ye(Ht(n), _(4)), i = c.div(xt(1e-4, c.x.add(c.y).add(c.z))), m = u(t.rock, "zy", 0.079).mul(i.x).add(u(t.rock, "xz", 0.079).mul(i.y)).add(u(t.rock, "xy", 0.079).mul(i.z)), g = u(t.rock, "xz", 1.54), d = bt(t.gneiss, e(o)).grad(e(r), e(a)).rgb, y = m.r.mul(0.68).add(g.g.mul(0.19)).add(d.g.mul(1.25)).sub(h.g.mul(0.96)).sub(0.17), l = Mt(1).sub(Ht(n.y)).add(s.mul(-0.073)).add(y.mul(0.34)).add(ka(o).mul(0.17)), b = q(0.138, 0.39, l), p = q(0.073, 0.25, l.add(d.g.mul(0.21))), x = lt(g.mul(_(0.58, 0.68, 0.85)), d.mul(_(0.49, 0.54, 0.69)), 0.48), w = h.mul(_(0.75, 0.99, 0.67)).mul(ka(o).add(0.99)), T = lt(lt(w, x, p), m.mul(_(0.66, 0.79, 0.92)).mul(d.mul(3.24).add(0.35)), b), v = f.add(g.g.sub(0.14).mul(1.02)).add(y.mul(0.52)), S = q(0.04, 0.77, v).oneMinus(), M = q(-0.06, 0.36, v).oneMinus(), k = lt(g.mul(_(0.62, 0.54, 0.48)), x, b.mul(0.64).add(0.18));
    return lt(T, k.mul(d.mul(1.74).add(0.62)), S).mul(lt(_(1), _(0.29, 0.38, 0.43), M));
  });
}
function ml(t, e, o) {
  let n = Xo({ roughness: 0.89 }), s = Gt, r = s.xz.sub(ft(-18, -1090)).div(16e3).add(0.5), a = bt(t.massif, r).bias(-0.18), f = a.rg.mul(2).sub(1), u = _(f.x, xt(2e-4, Mt(1).sub(zt(f, f))).sqrt(), f.y), h = _t(lt(co, u, 0.89)), c = o(s, h, Mt(1 / 540)), i = ft(s.x.add(s.z.mul(0.82)), s.y.add(s.x.mul(0.33)).sub(s.z.mul(0.31))).div(ft(565, 395)), m = bt(t["gneiss-xy"], i).bias(-1.3).rgb, g = m.rg.mul(2).sub(1), d = _t(h.add(_(g.x, g.y, g.x.negate()).mul(0.34))), y = bt(t.gneiss, i).bias(-1.17).rgb, l = a.b.sub(0.5), b = zt(d, e.sun), p = d.y, x = m.b.sub(0.58).add(c.r.sub(0.17).mul(2.1)), w = s.y.add(l.mul(665)).sub(b.mul(93)).add(x.mul(465)), T = p.add(l.mul(0.57)).add(x.mul(0.35)), v = q(782, 1270, w).mul(q(0.325, 0.515, T)), S = q(0.54, 0.89, p).oneMinus(), M = lt(_(0.31, 0.52, 0.76), _(0.85, 0.935, 0.96), q(0.23, 0.82, T)), k = c.mul(_(0.57, 0.6, 0.69)).mul(y.r.mul(1.45).add(0.86)), R = lt(_(0.16, 0.155, 0.16), y.mul(_(0.58, 0.58, 0.67)), 0.64), N = bt(t.floor, s.xz.div(247)).rgb.mul(_(0.23, 0.48, 0.42)), A = q(-380, 626, w.sub(p.mul(273))), I = lt(N, R, A);
  n.colorNode = lt(lt(I, k, S), M, v), n.normalNode = pr(d), n.roughnessNode = lt(Mt(0.92), Mt(0.53), v);
  let V = Mt(1), E = lt(_(0.22, 0.38, 0.77), _(1), V), B = _(5e-3, 0.011, 0.024).add(M.mul(v).mul(_(0.106, 0.182, 0.241)));
  return n.outputNode = wt(() => {
    let Q = ae.rgb.mul(E).mul(e.cloudLight(s)), j = q(-0.16, 0.22, b).mul(V).oneMinus(), H = Q.add(B.mul(j)).add(_(0.075, 0.033, 0.015).mul(It(b)).mul(V)), L = s.sub(e.eye);
    return Pt(e.scatter(e.aerial(H, s), _t(L), Ge(L)), 1);
  })(), n;
}
var xr = (t, e) => lt(Mt(t[0]), Mt(t[1]), e), hl = wt(([t, e, o, n, cut]) => {
  let s = e.x.mul(un), r = Fo(s).sub(0.5).mul(2).add(0.5).clamp(6e-3, 0.994), a = ft(s.floor().add(r).div(un), e.y.oneMinus()), f = bt(t, ft(a.x.mul(cut.oneMinus()).add(cut),a.y)).level(0).r.mul(q(1.33, 1.46, o).oneMinus()), u = It(f.mul(255 / 74)), h = f.add(n.sub(0.37).mul(0.18)), c = q(0.259, 0.63, h), i = q(0.651, 0.905, h);
  return Pt(u, c, i, q(0.72, 0.993, h));
});
function gl(t, e, o, n) {
  let s = new vo({ side: Lo, metalness: 0, specularIntensity: 1 }), r = Gt, a = co, f = Kt("drain", "vec4"), u = Kt("chart", "vec4"), h = f.x, c = h.abs(), i = qe(h.lessThan(0), f.z, f.w), m = bt(t.dirt, Ft()).rgb, g = bt(t.dirt, Ft().mul(ft(3.21, 3.54)).add(ft(0.12, 1.31))).rgb, d = bt(t.blocks, Ft()).rgb, y = bt(t.wetAtlas, xe.gb.mul(t.wetScale)).level(0).r, l = d.b.oneMinus().mul(0.68).add(g.g.mul(1.43)).clamp(), b = hl(t.wetAtlas, xe.gb, c, l, t.wetScale.x), p = b.x, x = b.y, w = b.z, T = q(4, 23, Ge(r.sub(e.eye))).toVarying("vTrackFalloff").oneMinus(), v = ee(f.y.mul(0.79)).mul(0.019).add(0.435), S = c.sub(v), M = q(0.014, 0.057, Ht(S)).oneMinus().mul(T).mul(p).mul(w.oneMinus()), k = po(f.y.mul(32.4).add(Ht(S).mul(87)).add(l.mul(2.1))), R = q(-0.43, 0.31, k).mul(M), N = q(0.57, 0.81, c).mul(q(1.04, 1.37, c).oneMinus()).mul(i).mul(q(0.12, 0.37, g.g.add(ee(r.z.mul(1.27).add(c.mul(17))).mul(0.11)))), A = wt(() => {
    let et = r.dFdx().toVar(), ct = r.dFdy().toVar(), Y = _(0).toVar();
    return we(c.greaterThan(0.61), () => {
      Y.assign(n(r, a, u.z, et, ct, u.w));
    }), Y;
  })(), I = c.add(A.r.sub(0.1).mul(0.52)).add(g.g.mul(0.63)).add(ee(f.y.mul(1.67)).mul(0.029)), V = q(0.889, 1.184, I.sub(p.mul(0.124))), E = y.oneMinus(), B = m.mul(g.mul(0.9).add(_(0.64, 0.91, 1.03))).mul(d.b.mul(0.39).add(0.83)), Q = B.mul(Mt(1).sub(p.mul(0.4))).mul(lt(_(1), _(0.52, 0.48, 0.46), x)).mul(R.mul(-0.53).add(1)), j = lt(B.mul(_(0.39, 0.34, 0.29)), _(0.037, 0.022, 0.012), b.w.mul(0.73)), H = lt(Q, j, w), L = lt(H, A, V);
  s.colorNode = L.mul(xe.r).mul(Mt(1).sub(E.mul(0.41)).sub(N.mul(0.33)));
  let J = lt(lt(lt(xr(ci, l), xr(ai, l), p), xr(li, l), x), xr(ui, l), w), rt = q(5, 31, Ge(r.sub(e.eye))).toVarying("vWaterDistance"), ut = xt(q(-0.03, 0.38, u.w.add(l.mul(0.17))).mul(0.51).add(0.43), q(0.01, 0.19, u.w.negate()).mul(0.86));
  s.roughnessNode = lt(J.add(w.mul(rt).mul(0.086)).add(R.mul(0.146)), ut, V), s.iorNode = lt(Mt(1.48), Mt(Ls), w);
  const impact=o.wake.sample(r);
  let X = ee(r.x.mul(11).add(r.z.mul(14)).sub(e.time.mul(1.6))).mul(0.63), $ = ft(ee(r.x.mul(31).add(r.z.mul(18)).add(e.time.mul(3))).add(X), po(r.z.mul(24).sub(r.x.mul(6)).add(e.time.mul(2.7))).sub(X)).mul(32e-4).mul(e.wind.x.add(0.44)).mul(rt.mul(-0.69).add(1)).add(impact.xy), Z = d.rg.mul(2).sub(1), it = _(u.x.mul(Z.x).sub(u.y.mul(Z.y)), 0, u.y.mul(Z.x).add(u.x.mul(Z.y))), D = _(u.y, 0, u.x.negate()).mul(M.mul(k).mul(0.15)), F = _t(a.add(it.mul(Mt(0.41).sub(x.mul(0.21)))).add(D)), W = _t(_($.x, 1, $.y)), tt = _t(lt(lt(F, W, w), fl(r, a), V));
  return s.normalNode = pr(tt), s.outputNode = wt(() => {
    let et = _(1), ct = q(0.15, 0.55, l).mul(0.22).add(0.78), Y = lt(Mt(1), ct, T.mul(w.oneMinus()).mul(V.oneMinus())), C = e.cloudLight(r).toVarying("vTrailCloud"), ot = ae.rgb.mul(et).mul(Y).mul(C), st = _t(r.sub(e.eye)), z = zn(st, tt), U = ye(It(zt(st.negate(), tt)).oneMinus(), 5).mul(1 - Co).add(Co), O = It(x.mul(0.18).add(w.mul(0.82))).mul(U).add(x.mul(0.028)).add(w.mul(0.073)).mul(V.oneMinus()).clamp(), nt = It(zt(tt, e.sun)), at = q(0.19, 0.71, l).mul(x).mul(w.oneMinus()).mul(nt).mul(T), dt = _(0.019, 7e-3, 2e-3).mul(w).mul(U.oneMinus()).mul(C), ht = ot.add(_(0.073, 0.027, 9e-3).mul(at).add(dt).mul(et).mul(Y)).toVar();
    return we(O.greaterThan(8e-4), () => {
      let gt = o.rider.sample(o.reflected(r, z, $),r,$,w,e.eye);
      ht.assign(lt(ht, gt.mul(Y), O.mul(R.mul(-0.42).add(1))));
    }), we(e.tyreTrail.z.greaterThan(1e-3), () => {
      let gt = r.xz.sub(e.bike.xy).add(ft(e.bike.z, e.bike.w.negate()).mul(0.718)), pt = zt(gt, ft(e.tyreTrail.x.negate(), e.tyreTrail.y)), Nt = Ht(zt(gt, e.tyreTrail.yx)), vt = q(-0.075, 0.064, pt).mul(q(1.37, 3.8, pt).oneMinus()).mul(e.tyreTrail.z), Tt = Nt.add(l.sub(0.5).mul(0.046)), Wt = ee(f.y.mul(61.5).add(Nt.mul(36)).add(l.mul(2.4))), qt = q(0.047, 0.095, Tt).oneMinus().mul(vt).mul(Wt.mul(0.215).add(0.53)).mul(p.mul(0.57).add(0.4)), At = Ht(Tt.sub(0.08).sub(pt.mul(0.203))), Vt = q(0.014, 0.093, At).oneMinus().mul(vt).mul(w).mul(l.mul(0.58).add(0.38));
      ht.assign(ht.mul(qt.oneMinus()).add(_(0.33, 0.51, 0.55).mul(Vt)));
    }), Pt(e.aerial(lt(ht,_(.59,.77,.84).mul(C),impact.z.mul(w).mul(V.oneMinus()).mul(.57)), r), cr(u.w, st, e.eye, t.wetAtlas, t.riverRegion));
  })(), s;
}
function Sa() {
  let t = Kt("treeVisibility", "float");
  Fo(Fo(zt(ni.xy, ft(0.06711056, 583715e-8))).mul(52.982)).greaterThanEqual(t).discard();
}
function bl(t, e, o) {
  let n = t === "bough", s = n, r = t === "flag", a = s || r, f = Xo({ alphaTest: n ? 0.356 : s ? 0.29 : 0 }), u = e ? s ? bt(e, Ft()).bias(0.04) : bt(e, Ft()) : Pt(1), h = Gt, c = u.rgb.mul(xe);
  if (f.colorNode = c, a) {
    f.colorNode = Pt(c, u.a);
    let m = Kt("bend", "float");
    f.positionNode = wt(() => windPosition(n ? zr : We,m,o,t,ee,_))();
  }
  let i = s ? n ? 0.107 : 0.148 : 0.45;
  return f.emissiveNode = c.mul(i), f.outputNode = wt(() => {
    n && Sa();
    let m = ae.rgb.mul(o.cloudLight(h).toVarying("vCanopyLight"));
    if (!s) return Pt(o.aerial(m, h), ae.a);
    let g = ye(It(zt(_t(h.sub(o.eye)), o.sun)), 4), d = Kt("bend", "float"), y = q(0.22, 0.91, d).mul(q(0.36, 0.86, u.a).oneMinus().add(0.42)), l = zt(co, o.sun).abs(), b = It(u.a.oneMinus().mul(1.67).add(0.21)).mul(q(0.07, 0.79, d)), p = zt(co, o.sun).negate().mul(0.48).add(0.52), x = c.mul(_(1.76, 1.27, 0.53)).mul(b.mul(p).mul(g.mul(1.4).add(0.48)));
    if (!n) return Pt(o.aerial(m.add(x), h), ae.a);
    let w = c.mul(_(1.56, 1.37, 0.78)).mul(y.mul(l.mul(0.65).add(0.39)).add(g.mul(1.07))).add(x), T = m.mul(_(0.68, 0.82, 1.02)).add(_(2e-3, 9e-3, 0.014)).add(w);
    return Pt(o.aerial(T, h), ae.a);
  })(), f;
}
function yl(t, e) {
  let o = Xo({ roughness: 0.79 }), n = Kt("parentRock", "vec4"), s = Kt("parentNormal", "vec3"), r = Kt("stoneBasis", "vec4"), a = Kt("stoneScale", "vec2"), f = a.y;
  o.positionNode = wt(() => {
    let H = n.xyz.sub(We).mul(f.oneMinus());
    return zr.add(_(zt(H.xz, r.xz), H.y.mul(a.x), zt(H.xz, r.yw)));
  })();
  let u = _t(wt(() => {
    let H = lt(s, Kt("normal", "vec3"), f), L = r.xy.div(zt(r.xy, r.xy)), J = r.zw.div(zt(r.zw, r.zw)), rt = L.mul(H.x).add(J.mul(H.z));
    return _(rt.x, H.y.div(a.x), rt.y);
  })().toVarying("vRockNormal")), h = lt(_(1, 0.983, 0.974).mul(n.w), xe, f).toVarying("vRockAO"), c = Gt, i = _t(c.dFdx().cross(c.dFdy())), m = qe(zt(u, i).lessThan(0), i.negate(), i), g = _t(lt(u, m, 0.35)), d = ye(Ht(g), _(5)), y = d.div(xt(1e-4, d.x.add(d.y).add(d.z))), l = c.mul(0.222), b = (H, L) => bt(H, L).bias(-0.12).rgb, p = b(t.gneiss, l.zy).mul(y.x).add(b(t.gneiss, l.xz).mul(y.y)).add(b(t.gneiss, l.xy).mul(y.z)), x = za(t)(c, g, Mt(1.12)), w = t["gneiss-xy"], T = (H) => b(w, H).rg.mul(2).sub(1), v = T(l.zy), S = T(l.xz), M = T(l.xy), k = _(0, v.y, v.x).mul(y.x).add(_(S.x, 0, S.y).mul(y.y)).add(_(M.xy, 0).mul(y.z)), R = _t(g.add(k.mul(0.71))), N = bt(t.floor, c.xz.mul(0.46)).rgb, A = q(0.59, 0.91, g.y).mul(q(0.065, 0.19, N.g.sub(p.r.mul(0.11)))).mul(0.83), I = p.mul(x.mul(1.89).add(0.51)).mul(_(0.73, 0.85, 1.06)), V = q(0.047, 0.23, p.g).mul(0.47).add(0.61), E = Kt("waterline", "vec3"), B = c.y.sub(zt(c.xz, E.xy).add(E.z)).toVarying("vRockClearance"), Q = q(0.04, 0.48, B.add(p.g.mul(0.59)).sub(x.r.mul(0.42))).oneMinus();
  o.colorNode = lt(I.mul(V), N.mul(0.73), A.mul(Q.oneMinus())).mul(h).mul(lt(_(1), _(0.33, 0.39, 0.45), Q)), o.roughnessNode = lt(os(x.r.mul(0.61).add(0.609), 0.58, 0.95), Mt(0.215).add(q(0.01, 0.19, B.negate()).mul(0.58)), Q), o.normalNode = pr(R);
  let j = _(4e-3, 7e-3, 0.014).mul(h);
  return o.outputNode = wt(() => Pt(e.aerial(ae.rgb.mul(e.cloudLight(c).toVarying("vStoneLight")).add(j), c), cr(B, _t(c.sub(e.eye)), e.eye, t.river)))(), o;
}
function xl(t, e) {
  let o = Xo({ roughness: 0.925 }), n = bt(t.bark, Ft()).rgb, s = bt(t["bark-xy"], Ft()).rg.mul(2).sub(1), r = co, a = _(r.z.mul(s.x), s.y, r.x.negate().mul(s.x)), f = Gt;
  return o.colorNode = n.mul(xe).mul(_(0.85, 0.89, 0.92)), o.normalNode = pr(_t(r.add(a.mul(0.41)))), o.outputNode = wt(() => (Sa(), Pt(e.aerial(ae.rgb.mul(e.cloudLight(f).toVarying("vTrunkLight")), f), 1)))(), o;
}
function Aa(t, e, o) {
  let n = za(t), s = dl(t), r = Xo();
  r.colorNode = s(Gt, co, xe.g, Gt.dFdx(), Gt.dFdy(), xe.b).mul(xe.r), r.roughnessNode = xt(q(-0.04, 0.4, xe.b).mul(0.45).add(0.43), q(0.01, 0.19, xe.b.negate()).mul(0.86)), r.outputNode = wt(() => Pt(e.aerial(ae.rgb.mul(e.cloudLight(Gt)), Gt), cr(xe.b, _t(Gt.sub(e.eye)), e.eye, t.river)))();
  let a = { road: gl(t, e, o, s), massif: ml(t, e, n), slope: r, rock: yl(t, e), bark: xl(t, e) };
  for (let c of ["bough", "flag", "board", "post", "gate", "finish"]) a[c] = bl(c, t[c], e);
  // The grass bends with the pine canopy. Its shadows use these same
  // world-space vertices, and the pebbles have zero flexibility.
  const verge=a.verge=bl("verge",null,e);
  verge.positionNode=wt(() => {
    const p=We,phase=p.x.add(p.z.mul(windSlope)).mul(.65).sub(e.time.mul(2.35));
    const gust=ee(phase).add(ee(phase.mul(2.15).sub(e.time)).mul(.34));
    const sway=gust.mul(Ft().y).mul(e.wind.x.add(.4)).mul(.135);
    return p.add(_(sway,sway.abs().mul(-.16),sway.mul(windSlope)));
  })();
  verge.emissiveNode=xe.mul(.117);
  let f = a.timber = Xo(), u = bt(t.timber, Ft()).rgb;
  f.colorNode = u.mul(xe).mul(1.17), f.roughnessNode = os(u.r.mul(0.46).add(0.53), 0.53, 0.92), f.outputNode = wt(() => {
    let c = e.cloudLight(Gt).toVarying("vTimberCloud");
    return Pt(e.aerial(ae.rgb.mul(c), Gt), 1);
  })();
  let h = a.arch = Xo();
  h.fragmentNode = wt(() => {
    let c = Gt, i = co, m = ye(Ht(i), _(4)), g = m.div(xt(1e-4, m.x.add(m.y).add(m.z))), d = c.mul(0.222), y = bt(t.gneiss, d.zy).rgb.mul(g.x).add(bt(t.gneiss, d.xz).rgb.mul(g.y)).add(bt(t.gneiss, d.xy).rgb.mul(g.z)), l = bt(t.rock, ft(c.x.mul(1.12).add(c.z.mul(0.82)), c.y.mul(1.12).sub(c.x.mul(0.16)))).rgb, b = y.mul(l.mul(1.79).add(0.54)).mul(_(0.81, 0.92, 1.08)), p = bt(t.floor, c.xz.mul(0.46)).rgb, x = q(0.57, 0.89, i.y).mul(q(0.061, 0.18, p.g.sub(y.r.mul(0.11)))), w = e.cloudLight(c).toVarying("vArchShade").mul(directShade(e,.61)), T = lt(b, p, x.mul(0.84)).mul(xe).mul(w);
    return Pt(e.aerial(T, c), 1);
  })();
  for (let c of ["masonry", "iron"]) {
    let i = a[c] = Xo(), m = c === "masonry" ? t.gneiss : t.iron;
    i.fragmentNode = wt(() => {
      let g = e.cloudLight(Gt).toVarying("vStructureCloud"), d = bt(m, Ft()).rgb, l = d.mul(xe).mul(g.mul(0.66).add(0.34)).mul(c === "masonry" ? 1.32 : 1.19).toVar();
      if (c === "iron") {
        let b = _t(Gt.sub(e.eye)), p = zn(b, co), x = ye(Ht(zt(co, b)).oneMinus().clamp(), 4), w = q(0.35, 0.91, d.r), T = q(-0.25, 0.48, p.y), v = Gt.y.greaterThan(-185), S = ye(It(zt(p, e.sun)), 54).mul(0.81), M = _(0.11, 0.18, 0.27).mul(T.mul(x.add(0.047))).add(_(1, 0.66, 0.41).mul(S));
        l.addAssign(M.mul(w).mul(qe(v, Mt(1), Mt(0.19))));
      }
      return Pt(e.aerial(l.mul(directShade(e,.54)), Gt), 1);
    })();
  }
  const steel=a.steel=Xo({roughness:.48,metalness:.48});
  const brushed=bt(t.iron,Ft().mul(ft(.63,1.71))).rgb;
  steel.colorNode=xe.mul(brushed.mul(.41).add(.71));
  steel.roughnessNode=brushed.r.mul(-.28).add(.64);
  steel.outputNode=wt(()=>Pt(e.aerial(ae.rgb.mul(e.cloudLight(Gt)),Gt),1))();
  // Preserve the actual projected area of each hanger at subpixel sizes.
  // Allow fragments on either side of the silhouette for coverage filtering.
  // Shadow maps still see just the original closed profile of the steel.
  const hanger=a.hangers=Xo({side:0,transparent:true,depthWrite:false,roughness:.79,metalness:.18});
  const axis=Kt("cableAxis","vec4");
  hanger.colorNode=xe;
  hanger.positionNode=wt(()=>{
    const extra=Ge(axis.xyz.sub(e.eye)).mul(1.7).div(oi.y);
    return We.add(We.sub(axis.xyz).mul(extra.div(axis.w)));
  })();
  hanger.castShadowPositionNode=We;
  hanger.outputNode=wt(()=>{
    const ray=Gt.sub(e.eye);
    const across=_t(_(ray.z,0,ray.x.negate()));
    const distance=zt(Gt.sub(axis.xyz),across);
    const pixel=xt(Mt(.00001),Ge(ft(distance.dFdx(),distance.dFdy())).mul(1.18));
    const diameter=axis.w.mul(2);
    const overlap=wo(diameter,axis.w.add(pixel.mul(.5)).sub(distance.abs()));
    const coverage=overlap.div(pixel).clamp();
    return Pt(e.aerial(ae.rgb.mul(e.cloudLight(Gt)),Gt),coverage);
  })();
  // The actual sun pass already includes both tyres and the rider.
  // Avoid darkening the deck a second time with a chassis footprint.
  const deck=a.deck=Xo();
  const surface=bt(t["bridge-wood"],Ft()),grain=bt(t["bridge-grain"],Ft());
  deck.colorNode=surface.rgb.mul(xe);
  deck.roughnessNode=grain.b.clamp(.29,.93);
  deck.normalNode=normalMap(_(grain.rg,1),ft(1.3));
  deck.outputNode=wt(()=>Pt(e.aerial(ae.rgb.mul(e.cloudLight(Gt)),Gt),1))();
  for (const c in a) a[c].name=c;
  a.fasteners=steel;
  a.lakeWood=a.deck; a.lakeMetal=a.iron;
  // Closed terrain casts from its back face to suppress grazing sun acne.
  a.road.shadowSide=1;
  a.slope.shadowSide=1;
  return a;
}
function Ra(t, e, o, light) {
  let n = new vo({ depthWrite: false, depthTest: false, transparent: true }), s = Ft(), r = s.x.sub(0.503).abs(), a = s.y, f = bt(o, s), u = f.rgb, h = io(1), c = xt(xt(u.r, u.g), u.b), i = wo(wo(u.r, u.g), u.b), m = q(0.03, 0.24, i).mul(q(0.02, 0.18, c.sub(i)).oneMinus()), g = q(0.125, 0.226, r).mul(0.052).add(0.548), d = a.sub(g), y = q(0.021, 0.048, Ht(d)).oneMinus().mul(q(0.128, 0.151, r)).mul(q(0.25, 0.283, r).oneMinus()), l = q(0.22, 0.31, r).mul(q(0.61, 0.72, a)).mul(q(0.78, 0.81, a).oneMinus()), b = xt(y.mul(0.72), l).mul(m.mul(0.8).add(0.2)), p = d.mul(30.2).clamp(-1.48, 1.48);
  n.normalNode = _t(_(s.x.sub(0.5).mul(0.69), ee(p), po(p))), n.metalnessNode = b, n.roughnessNode = lt(Mt(0.73), Mt(0.112), b), n.colorNode = u, n.opacityNode = f.a, n.outputNode = wt(() => Pt(lt(u, ae.rgb, b.mul(0.79)).mul(h).mul(directShade(light,.40)), f.a))();
  let x = new ro(new Ds(1, 1), n);
  // Let the visor occlude the light volume only at opaque cockpit pixels.
  n.depthTest=true;n.depthFunc=1;n.depthWrite=true;n.alphaTest=.04;
  x.receiveShadow=true; x.frustumCulled = false, x.renderOrder = 5e3, e.add(x), t.add(e);
  function w(T, v, S) {
    let frame = yi(e.aspect, v), R = 0.34, N = 2 * Math.tan(e.fov * Math.PI / 360) * R, A = N * frame.width, I = N * frame.height, V = frame.bottom, [E, B, Q] = v ? [0, 0, 0] : T;
    x.visible = Math.abs(E) < 1 + .5*e.aspect;
    let j = -Q * Math.PI / 180;
    x.position.set(E * A - 0.25 * I * Math.sin(j), N * (-0.5 + V) + (0.5 - B) * I - 0.25 * I * (1 - Math.cos(j)), -R), x.scale.set(A, I, 1), x.rotation.z = j, h.value = S;
  }
  return { panel: x, pose: w };
}
var { abs: wl, sin: vl, cos: i4, max: Tl, min: c4 } = Math;
function Ia(t, e) {
  t.computeBoundingSphere();
  let o = new ro(t, e);
  return o.layers.enable(1), o.renderOrder = e.name === "massif" ? 500 : 450, o;
}
function Da(t, e) {
  let o = new ce(), n = t.xyz.length / 3, s = new Float32Array(n * 2);
  o.userData.columns = 161;
  for (let r = 0; r < n; r++) s[2 * r] = (t.xyz[3 * r] - -18) / 16e3 + 0.5, s[2 * r + 1] = (t.xyz[3 * r + 2] - -1090) / 16e3 + 0.5;
  return o.setAttribute("position", new de(t.xyz, 3)), o.setAttribute("normal", new de(t.normals, 3)), o.setAttribute("color", new de(t.info, 3)), o.setAttribute("uv", new de(s, 2)), o.setIndex(new de(t.indices, 1)), Ia(o, e);
}
function Va(t, e = false) {
  let o = e ? [0, 4, 8, 11, 16, 23, 28, 34, 41, 49, 60, 74, 96, 132, 215, 356, 568] : [0, 4, 7, 10, 13, 16, 19, 23, 26, 29, 32, 35, 39, 44, 50, 58, 68, 82, 104, 133, 164, 217, 310, 434, 568], n = o.slice(1).reverse().map((l) => -l).concat(o), s = [77, 87, 98, 110, 125, 144, 157, 169, 181, 193, 204, 217, 232, 248, 261, 283, 311, 346, 430], r = new Set(n.concat(s.map((l) => -l)));
  for (let l = 20; l < 98; l += e ? 2 : 1) r.add(-l);
  for (let l = 12; l < 55; l += e ? 3 : 2) r.add(l);
  let a = [...r].sort((l, b) => l - b), f = new Set(n);
  for (let l = 15; l <= 66; l += e ? 2 : 1) f.add(-l), f.add(l);
  let u = [...f].sort((l, b) => l - b), h = [];
  for (let l = -680; l < -35; l += 40) h.push(l);
  for (let l = -35; l <= 2575; ) {
    h.push(l);
    let b = l >= 1370 && l <= 1426 || l >= 545 && l <= 673, p = l >= 1100 && l <= 1495 || l >= 1810 && l <= 2300;
    l += b ? e ? 1.5 : 1 : p ? e ? 4 : 2 : e ? 8 : 4;
  }
  for (let l = 2577; l <= 3180; l += 35) h.push(l);
  let c = h.findIndex((l) => l >= 1080), i = h.findIndex((l) => l >= 1510), m = (l, b, p = false) => Ml(t, n, l, b, p, e), g = (l) => h.findIndex((b) => b >= l), d = g(474), y = g(708);
  return [m(n, h.slice(0, d + 1)), m(u, h.slice(d, y + 1), true), m(n, h.slice(y, c + 1)), m(a, h.slice(c, i + 1), true), m(n, h.slice(i))];
}
function Ml(t, e, o, n, s, r) {
  let a = o.length, f = new ce(), u = a * n.length;
  f.userData.columns = a;
  let h = new Float32Array(u * 3), c = new Float32Array(u * 2), i = new Float32Array(u * 3), m = [];
  for (let d = 0; d < n.length; d++) {
    let y = n[d], l = G(y), b = y - l.s;
    for (let p = 0; p < a; p++) {
      let x = o[p], w = a * d + p, T = (k) => {
        let [R, N, A] = Dt(l, k, b), I = wl(k), V = N - ys(l, k, (2.1 + 1.4 * P(8, 19, I)) * (1 - P(25, 38, I)), true);
        return [R, V, A];
      }, [v, S, M] = T(x);
      if (s && (d === 0 || d === n.length - 1) && !e.includes(x)) {
        let k = e.findIndex((E) => E > x), R = e[k - 1], N = e[k], A = (x - R) / (N - R), I = T(R), V = T(N);
        [v, S, M] = I.map((E, B) => E + (V[B] - E) * A);
      }
      h.set([v, S, M], w * 3), c.set([v * 0.183, M * 0.183], w * 2), i[w * 3 + 2] = $s(l, x, S), p && d && m.push(w - a - 1, w - a, w, w - a - 1, w, w - 1);
    }
  }
  f.setAttribute("position", new de(h, 3)), f.setIndex(m), f.computeVertexNormals();
  for (let d = 0; d < u; d++) {
    let y = 3 * d, l = d % a, b = l && l < a - 1 ? K((h[y - 2] + h[y + 4] - 2 * h[y + 1]) * 0.16, -1, 1) : 0;
    i[y] = 0.8 + 0.08 * vl(h[y] * 0.32 + h[y + 2] * 0.73), i[y + 1] = b;
  }
  f.setAttribute("color", new de(i, 3)), f.setAttribute("uv", new de(c, 2));
  let g = Ia(f, t);
  if (!r) {
    g.castShadow=g.receiveShadow=true;g.layers.enable(2);
    let d = [], y = o.map((b, p) => p).filter((b) => !s || e.includes(o[b]) || b % 3 === 0), l = [0];
    for (let b = 1; b < n.length - 1; b++) n[b] - n[l.at(-1)] >= (s ? 4 : 9) && l.push(b);
    l.push(n.length - 1);
    for (let b = 1; b < l.length; b++) for (let p = 1; p < y.length; p++) {
      let x = l[b - 1] * a, w = l[b] * a, T = y[p - 1], v = y[p];
      d.push(x + T, w + T, w + v, x + T, w + v, x + v);
    }
    f.setIndex(m.concat(d)), f.setDrawRange(0, m.length), g.userData.range = { start: n[0], end: n.at(-1), full: m.length, far: d.length, farColumns: y.length };
  }
  return g;
}
function Ea(t, e, o) {
  for (let n of t) {
    let s = n.userData.range;
    if (!s) continue;
    let f = Tl(s.start - e, e - s.end) > (o === "Ultra" ? 860 : o === "High" ? 580 : o === "Speed" ? 265 : 354) + (s.distant ? 0 : 45);
    s.distant = f, n.geometry.setDrawRange(f ? s.full : 0, f ? s.far : s.full);
  }
}
function kl(t, e, surfaces) {
  let o = t.geometry, n = o.attributes.position, s = o.userData.columns - 1, r = t.userData.range, a = o.index.array, f = new a.constructor(a.length), u = new yt();
  // Narrow water patches are much less likely to cross the reflected
  // eye when following the nearby bank. Keep the coarser terrain grid.
  const tile=t.userData.watercourse ? 4 : 8;
  function h(m, g, d) {
    let y = g / (d * 6), l = [], b = m;
    for (let p = 0; p < y; p += tile) for (let x = 0; x < d; x += tile) {
      let w = new O1(), T = 0;
      if (e) {
        let v = Math.min(y, p + tile/2) * (d + 1) + Math.min(d, x + tile/2);
        T = Math.atan2(n.getX(v), 600 - n.getZ(v));
      }
      l.push({ box: w, x, y: p, angle: T, start: 0 });
    }
    e && l.sort((p, x) => p.angle - x.angle);
    for (let p of l) {
      let { x, y: w, box: T } = p;
      p.start = b;
      let v = Math.min(d, x + tile), S = Math.min(y, w + tile);
      for (let M = w; M < S; M++) {
        let k = m + 6 * (M * d + x), R = k + 6 * (v - x);
        if (f.set(a.subarray(k, R), b), b += R - k, m) for (let N = k; N < R; N++) T.expandByPoint(u.fromBufferAttribute(n, a[N]));
      }
      if (!m) for (let M = w; M <= S; M++) for (let k = x; k <= v; k++) T.expandByPoint(u.fromBufferAttribute(n, M * (d + 1) + k));
      T.expandByScalar(0.25);
    }
    if (b !== m + g) throw Error("Incomplete terrain draw range");
    return { blocks: l, end: b };
  }
  let c = h(0, r?.full ?? a.length, s), i = r && h(r.full, r.far, r.farColumns - 1);
  if(t.userData.watercourse)surfaces.push({mesh:t,blocks:c.blocks});
  return o.index.array = f, (m) => {
    let { blocks: g, end: d } = r?.distant ? i : c, y = 0, l = g.length;
    for (; y < l && !m.intersectsBox(g[y].box); ) y++;
    for (; l > y && !m.intersectsBox(g[l - 1].box); ) l--;
    let b = g[y]?.start ?? d;
    o.setDrawRange(b, (g[l]?.start ?? d) - b), t.visible = y < l;
  };
}
function Pa(t, surfaces) {
  let e = new xo(), o = new Bt(), n = [];
  return t.traverse((s) => {
    s.isMesh && !s.castShadow && s.geometry.userData.columns && n.push({ mesh: s, trim: kl(s, s.material.name === "massif", surfaces) });
  }), (s, r, a) => {
    o.multiplyMatrices(a.projectionMatrix, a.matrixWorldInverse), e.setFromProjectionMatrix(o, a.coordinateSystem, a.reversedDepth);
    for (let { mesh: f, trim: u } of n) f.userData.watercourse && !f.visible || f.parent.visible && f.layers.test(a.layers) && u(e);
  };
}
var { cos: zl, sin: w1, min: Sl } = Math;
function v1(t, e, o) {
  let n = Jn(t, e);
  o(n.getContext("2d"), t, e);
  let s = new Y1(n);
  return s.colorSpace = es, s.anisotropy = 16, s;
}
function Al() {
  let t = (s, r, a, f) => {
    s.save(), s.translate(r, a), s.scale(f, f), s.fillStyle = "#ff6418", s.transform(1, 0, -0.52, 1, 0, 0);
    for (let u = 0; u < 3; u++) s.fillRect(u * 24, 0, 16, 56);
    s.restore();
  }, e = v1(512, 2048, racePrint);
  function o(s) {
    return v1(2048, 360, (r) => {
      const a=1024, f=180; r.scale(2,2);
      if (r.fillStyle = "#12161b", r.fillRect(0, 0, a, f), r.fillStyle = "#ff6216", r.fillRect(0, f - 14, a, 14), r.fillStyle = "#fff", s === "FINISH") {
        for (let u = 0; u < 7; u++) for (let h = 0; h < 5; h++) if ((u + h) % 2 === 0) for (let c of [0, 793]) r.fillRect(c + u * 33, h * 33, 33, 33);
      } else t(r, 81, 44, 1.42), t(r, 888, 44, 1.42);
      r.font = "italic 800 144px Charge, sans-serif", r.textAlign = "center", r.fillText(s, a / 2, 135, 585);
    });
  }
  let n = v1(1024, 752, (s) => {
    const r=256, a=188; s.scale(4,4);
    s.fillStyle = "#131416", s.fillRect(0, 0, r, a), s.fillStyle = "#ff6a0a";
    for (let f = 28; f < 236; f += 100) s.beginPath(), s.moveTo(f, 18), s.lineTo(f + 55, 18), s.lineTo(f + 115, 94), s.lineTo(f + 55, 170), s.lineTo(f, 170), s.lineTo(f + 60, 94), s.fill();
  });
  return { flag: e, board: n, finish: o("FINISH"), gate: o("RIDGELINE MX") };
}
function Rl(t) {
  let e = {};
  for (let o of ["road", "rock", "bough", "bark", "flag", "board", "post", "gate", "finish", "massif", "slope", "timber", "iron", "masonry", "arch"]) {
    let n = { road: "dirt", slope: "floor", rock: "gneiss", masonry: "gneiss", arch: "gneiss" }[o] || o;
    e[o] = { name: o, map: t[n], alphaTest: ["bough", "grass", "flag"].includes(o), userData: {} };
  }
  e.strands=e.hangers=e.fasteners=e.steel=e.iron;
  e.lakeWood=e.deck={name:"timber",map:t["bridge-wood"],userData:{}};
  e.lakeMetal=e.iron;
  return e.road.userData = { shadow: t.shadows, ground: t.floor, rock: t.rock, trail: t.trail }, e;
}
async function Il(t, e) {
  if (e.software) return p1(t, e.wasm);
  try {
    if (navigator.gpu || document.createElement("canvas").getContext("webgl2")) {
      let o = Ac(e.forceWebGL) && !!navigator.gpu, n = new ri({ canvas: t, antialias: false, alpha: false, powerPreference: "high-performance", outputType: o ? on : void 0, outputBufferType: on, forceWebGL: !!e.forceWebGL });
      return await n.init(), Rc(n, o), n;
    }
  } catch (o) {
    if (e.requireGPU) throw o;
    console.warn("Graphics initialization", o.message);
  }
  return p1(t, e.wasm);
}
async function Dl(t, e) {
  if (e === "trail") {
    let a = await t.loadAsync("./assets/" + Nc), f = a.image || a, u = Jn(f.width, f.height), h = u.getContext("2d");
    h.drawImage(f, 0, 0);
    let c = h.getImageData(0, 0, u.width, u.height).data, i = new Uint8Array(u.width * u.height * 3);
    for (let g = 0, d = 0; g < c.length; g += 4) i[d++] = c[g], i[d++] = c[g + 1], i[d++] = c[g + 2];
    let m = new Rs(i, u.width * 3, u.height, G1);
    return m.minFilter = m.magFilter = No, m.name = e, m.needsUpdate = true, u.width = u.height = 1, m;
  }
  let o = e === "shadows" ? Ec : e === "river" ? Pc : e === "shore" ? Lc : e === "cascade" ? Fc : ["dirt","blocks","timber","gneiss","gneiss-xy"].includes(e) ? e+"-ultra.webp" : e + (e === "massif" ? ".png" : ".webp"), n = await t.loadAsync("./assets/" + o), s = n.isTexture ? n : new W1(n);
  n.isTexture || (s.needsUpdate = true), s.name = e;
  if(e==="bridge-wood"||e==="bridge-grain")s.anisotropy=16;
  let r = e === "river" || e === "shore";
  return s.colorSpace = r || ["massif", "blocks", "shadows", "bark-xy", "gneiss-xy", "bridge-grain"].includes(e) ? Tr : es, (e === "massif" || r) && (s.flipY = false), r && (s.generateMipmaps = false, s.minFilter = No), ["cascade","ripples"].includes(e) && (s.colorSpace = Tr, s.flipY = false, s.wrapS = s.wrapT = ts), ["dirt", "blocks", "rock", "floor", "timber", "iron", "bark", "gneiss", "bark-xy", "gneiss-xy"].includes(e) && (s.wrapT = s.wrapS = ts, s.anisotropy = 16), ["bough","cascade","massif","ripples"].includes(e) && (s.anisotropy = 8), s;
}
async function _4(t, e, o = {}) {
  let n = Il(t, o), s = track.load ? track.load() : n.then((z) => uc(!!z.software, o.workerURL, o.sync)), r = {}, a = o.loader || new J1(), f = route ? track.textures : ["bough", "bark", "gneiss", "rock", "dirt", "floor", "shadows", "massif", "timber", "iron", "river", "shore", "trail", "cascade", "bridge-wood"], u = async (z) => {
    r[z] = await Dl(a, z);
  }, h = route ? null : o.field || fetch("./assets/eagle.bin").then((z) => z.arrayBuffer()), c = gi(), [i, m, g] = await Promise.all([n, h, s, o.font || document.fonts.load("italic 800 32px Charge"), n.then((z) => z.software ? z.weather(c) : Promise.all((route?["blocks","cockpit",...track.gpuTextures]:["blocks", "cockpit", "bark-xy", "gneiss-xy","ripples","bridge-grain"]).map(u))), ...f.map(u)]), d = route ? null : P1(m), y = i.software ? "WebAssembly" : i.backend.isWebGPUBackend ? "WebGPU" : "WebGL 2";
  e(y + (i.hdr ? " \xB7 HDR" : ""));
  let b = Jn(Pn, as).getContext("2d");
  if(!route)b.drawImage(r.shadows.image, 0, 0, Pn, as);
  let p = b.getImageData(0, 0, Pn, as).data, x = route ? groundLight : (z, U) => Gi(p, z, U), w = Ic(x), T = new U1(), v = new $1(88, 0.48, 0.12, 23e3);
  v.rotation.order = "YXZ";
  let S = route ? localWeather() : mi(d);
  Object.assign(r, Al());
  let M, k, R, N, A, mirrorUpdated;
  if (i.software) N = Rl(r);
  else {
    // Advance the graphics clock with the game. A mirror, the main view
    // and postprocessing all belong to one frame and one live shadow map.
    i.frameAutoUpdate = false;
    M = bi(i, T, c, await o.clouds, o.quality);
    for (let z of T.children) z.layers.enable(1);
    k = waterMirrors(i, T, v, M, r.massif);
    k.rider = riderMirror(i,T,v,r.trail);
    k.wake = tyreWake(ms,!!route);
    if(!route){
    const image=r.shadows.image, map=Jn(image.width,image.height).getContext("2d");
    map.drawImage(image,0,0);
    const mask=moistureAtlas(map.getImageData(0,0,image.width,image.height),r.trail.image);
    const tile=jn.tile,side=tile+4,cols=jn.width*jn.ppm-side
    map.drawImage(r.river.image,side,jn.length*jn.ppm+1,cols,tile,0,0,cols,tile)
    const region=storeRiverHeights(mask,map.getImageData(0,0,cols,tile))
    r.riverRegion={start:ft(region.x,region.y),other:ft(region.x+cols,region.y),scale:ft(1/mask.width,1/mask.height)}
    map.canvas.width=map.canvas.height=1;
    r.wetAtlas=new Rs(mask.data,mask.width,mask.height,G1);
    r.wetAtlas.minFilter=r.wetAtlas.magFilter=No;
    r.wetAtlas.needsUpdate=true;
    r.wetScale=ft(mask.left,mask.top);
    N = Aa(r, M, k);
    }else{
      N={};
      for(const name of ["flag","post","board","gate","finish"])N[name]=bl(name,r[name],M);
    }
    R = Ra(T, v, r.cockpit, M);
  }
  let V=[],j=[],H,J,environment,B=()=>false,Q=()=>false;
  if(track.load){
    // Track packs are lazy. No alpine section workers, survey downloads,
    // instance buffers or model allocations are needed for another route.
    environment=await g.assemble({Batch:o1,pole:Cn,beam:oe,scene:T,assets:r,materials:N,light:M,mirrors:k,portable:!!i.software,quality:o.quality});
    H={visible:0,triangles:0,update(){}};
    J={update(){}};
  }else{
  let I = Da(d, N.massif); V = Va(N.slope, i.software); let E = i.software ? { lake: { name: "lake", map: r.shore }, river: { name: "lake", map: r.river }, spill: { name: "spill", map: r.cascade } } : waterMaterials(M, k, r.river, r.shore, r.cascade, r.ripples); B = zc(T, E, i.software); Q = Sc(T, E, i.software);
  i.software && i.prepare({ children: T.children.filter((z) => z.isMesh && z.userData.watercourse) });
  j = g.map((z) => cc(z, N, i.software));
  for (let z of j) {
    z.visible = false;
    z.userData.alpine = alpineDetail(z,o1,ro,N.verge || N.post,G,Bi);
    delete z.userData.archTufts;
    i.prepare?.(z);
    T.add(z);
  }
  T.add(...V, I);
  H = oc(T, N, i.software);
  J = wc(T, M, i.software, r.timber);
  }
  let L = dc(M, i.software, k, r), rt = ma(T, L, i.software), ut = va(T, L, null, i.software);
  const reflected=i.software || route ? null : mirrorInstances(H.group);
  const budget=ultraBudget();
  rt.group.userData.cockpitWheel=true;
  const drone=filmingDrone(T,i.software && !route ? J.group.children[0].material : L,i.software);
  i.software && (i.prepare(drone.group), J.group && i.prepare(J.group), H.group && i.prepare(H.group), i.prepare(rt.group), i.prepare(ut.group));
  let X = Uc(x, route ? [] : g), $ = i.software ? null : Oc(T, M, X), Z = 206, it = 1.5, D = -1, F = o.quality || "Auto", W = 0, tt = Dc(i), et = i.software ? null : Vc(i, T, v, tt, M,F);
  function ct(z = it, U = F) {
    let O = o.viewport?.width || t.clientWidth, nt = o.viewport?.height || t.clientHeight, at = tt.request(O, nt, z, U);
    if(at && et && et.samples!==(U==="Ultra"?4:0)){
      et.dispose(); et=Vc(i,T,v,tt,M,U);
    }
    at && (it = z, F = U, v.aspect = O / nt, D = at, W = U !== "Auto" ? 0 : i.software ? 1 - P(0.46, 0.61, at) : 1 - P(0.78, 1.16, at), Z = F === "Ultra" ? i.software ? 184 : 410 : i.software ? 152 : F === "Speed" ? 166 : 214);
  }
  let Y = performance.now(), C = o.clock || (() => (performance.now() - Y) * 1e-3);
  function ot(z, U, O, nt, at) {
    let dt = G(z.s), ht = z.v, gt = K((ht - 9) / 29), pt = U ? 0 : 1, Nt = (w1(z.s * 1.6) + 0.61 * w1(z.s * 2.7)) * 0.014 * gt * (1 + 2 * z.rough) * pt * (z.grounded ? 1 : 0), vt = z.y + (O ? 1.66 : 1.52) + (0.65 * z.travel + Nt) * pt, Tt = z.u + z.roll * 0.3;
    const flight = z.departure || z.flight, launch = flight?.station ?? z.s;
    const airborne = flightBlend(z, flight);
    if(flight){
      const offset = z.departure ? 0 : z.roll * .3;
      v.position.set(flight.x + offset * Fe(z.heading), vt, flight.z + offset * Ke(z.heading));
    }else v.position.set(dt.x + Tt * dt.c, vt, dt.z + Tt * dt.n);
    v.rotation.set(O ? -0.036 : -0.111 + z.pitch * 0.46 + 0.23 * mt(Math.atan(G(launch + 5 + ht * 0.28).gr), K(z.pitch, -.39, .18), airborne) - Sl(0.21, z.jump * 0.065) + Nt * 0.21, -z.heading, -z.roll * (U ? 0.1 : 0.34), "YXZ"), v.fov = O ? 83 : 86 + 6 * gt + K(z.jump * 0.55, 0, 4) * pt, v.near = 0.18, !U && !z.manual && (v.rotation.y -= Ms(launch) * (1 - airborne));
    const lens=z.replay;
    v.userData.filming=!!lens;
    let Wt = lens || z.tour ? true : wa(v, z, U);
    if(lens){
      v.position.fromArray(lens.eye);
      v.lookAt(yr.fromArray(lens.target));
      v.rotateZ(lens.bank);
      v.userData.subject=Ne.set(flight?.x ?? dt.x + dt.c*z.u,z.y+.99,flight?.z ?? dt.z + dt.n*z.u);
      v.near=.19;
      v.fov=lens.fov;
      if(v.aspect<.94)v.fov=Math.atan(Math.tan(v.fov*Math.PI/360)*.94/v.aspect)*360/Math.PI;
    }
    // Keep the entire craft out of its own shot and prevent the player
    // orbit camera from intersecting a propeller during a manual look.
    drone.draw(z);
    if(lens || z.drone && v.position.distanceToSquared(yr.fromArray(z.drone.eye))<.87)drone.group.visible=false;
    if (z.tour && (v.position.fromArray(z.tour.eye), v.rotation.set(z.pitch, -z.heading, 0, "YXZ"), v.fov = z.tour.fov, v.userData.subject = null), fitCamera(v, Wt), v.updateProjectionMatrix(), z.coast && !Wt) {
      let Te = P(0.15, 1, z.coast.progress);
      v.rotation.x = mt(v.rotation.x, 0.065, Te);
    }
    const yaw = z.viewYaw || 0, pitch = z.viewPitch || 0;
    if(!Wt && !O && (yaw || pitch)){
      v.rotation.y -= yaw;
      v.rotation.x = K(v.rotation.x + pitch, -1.42, 1.42);
      nt = helmetPose(nt, v, yaw, pitch);
    }
    // Finalize the actual view before culling particles and placing the
    // cockpit. A course pack need not run the Alpine instance update.
    v.updateMatrixWorld();
    const panoramic = lens || z.coast || z.tour || Math.abs(yaw) > .27;
    for (let Te of j) {
      let Qe = Te.userData.station - z.s;
      const plants=Te.userData.alpine, reach=F==="Ultra" ? i.software ? 84 : 172 : F==="Speed" ? 48 : 86;
      if(plants)plants.visible = Qe < reach && Qe+St > -(panoramic ? reach : 67);
      Te.visible = Qe > -(panoramic ? Z : F === "Ultra" ? 113 : 42) - St && Qe < Z + St * 0.3;
    }
    v.userData.belowTrail = !!(panoramic || z.departure), i.software || route || Ea(V, z.s, F);
    const viewHeading=lens ? Math.atan2(lens.target[0]-lens.eye[0],lens.eye[2]-lens.target[2]) : z.heading+yaw;
    const qt = z.tour ? z.time : z.filmTime ?? C(), At = Wt && !z.tour;
    const helmetCaster=!Wt && !O, cast=At || helmetCaster;
    const Vt = M?.shadowPass(v.position, viewHeading, qt, F, cast, lens && v.userData.subject);
    if(!i.software){
      const cover=route?route.cover(z.s):P(1605,1617,z.s)*(1-P(1744,1755,z.s));
      L.userData.horizon.value.set(dt.h+dt.bank*z.u,Number(je(z.s)),cover);
    }
    H.update(j, v, F, z.s, dt.f, W, Vt), rt.pose(v, z, nt, O, Wt), ut.draw(z, cast, qt, U, helmetCaster), A = S(z, v.position, qt, F), A.helmetCaster=helmetCaster, A.pressure = W, A.basinVisible = B(z.s, v), A.whitewater = Q(z.s, v, !!panoramic), A.exposure = w(z.s, qt, dt.f), A.displayHDR = i.hdr === true, A.cockpit = O ? [0, 0, 0] : nt, A.externalCamera = Wt, A.cameraView = lens ? "drone" : z.tour ? "tour" : z.chase ? "chase" : Wt ? "ridge" : "helmet", z.tour && (A.vista = z.tour.index), At && (A.riderPose = { ...z.body, ...ut.motion }), A.bikeContact = [flight?.x ?? dt.x + dt.c * z.u, flight?.z ?? dt.z + dt.n * z.u, w1(z.heading), zl(z.heading)], A.bikeHeight = z.y, A.tyreTrail = Wc(z, dt, At), A.bootContact = cast ? [ut.motion.bootX, ut.motion.bootZ, P(0.58, 1, ut.motion.support)] : [0, 0, 0], A.contactWeight = 0, A.machineLight = At ? mt(x(z.s, z.u), 1, P(0.05, 3, z.jump)) : at, A.visibleProps = H.visible, A.propTriangles = H.triangles, J.update(v, A), X.update(z, v, A, U, O), i.software || (i.toneMappingExposure = A.exposure, M.update(A, O || z.coast?.progress === 1, W), $(), R.pose(nt, O, at), Wt && (R.panel.visible = false));
    if(!i.software)k.wake.update(z,U);
    environment?.update(qt,z,v,F,A);
    A.station = z.s; A.forest = dt.f;
    A.viewYaw = yaw;
    A.viewPitch = pitch;
    if(!i.software){
      // Every camera sees the same pose. Refresh the scene graph once
      // before the first capture instead of rewalking it for every pass.
      T.updateMatrixWorld();
      mirrorUpdated=k.update(A,tt.width,tt.height,reflected);
      k.rider.update(A);
    }
  }
  function st(z, U = false, O = false, nt = Ar(z), at = 1) {
    const adaptive=!i.software && F==="Ultra" && !O;
    const start=adaptive ? performance.now() : 0;
    if (!i.software) i.updateFrame();
    ot(z, U, O, nt, at);
    tt.commit();
    if(i.software)return i.render(T, v, A, X);
    et.draw(F,W,A,adaptive ? budget.scale(D,globalThis.devicePixelRatio || 1) : 1);
    if(adaptive)budget.sample(performance.now()-start);
  }
  if (ct(!i.software && F === "Ultra" ? o.initialScale : undefined), !i.software) {
    let z = Pa(T, k.surfaces), U = Vr();
    if(route)Object.assign(U,{y:G(0).h,heading:G(0).a,pitch:Math.atan(G(0).gr)});
    ot(U, false, false, Ar(U), 1), ut.draw(U, true, 0, true), $(true);
    try {
      await ac(j, Z, () => lc(T, async () => {
        await et.compile();
        await k.warm(tt.width,tt.height,F);
      }));
    } catch (O) {
      console.warn("Shader warmup unavailable", O.message);
    } finally {
      ut.draw(U, false), $();
    }
    T.onBeforeRender = z;
    T.matrixWorldAutoUpdate=false;
  }
  return { backend: y, draw: st, resize: ct, renderer: i, groundLight: x, lightMap: p, get snapshot() {
    return A;
  }, get scale() {
    return D;
  }, get samples(){return et?.samples},
  setAdaptive:budget.configure,sampleGPU:budget.sampleGPU,
  get sceneWidth(){return et?.viewport.width},
  get sceneHeight(){return et?.viewport.height},
  get nearShadowWidth(){return M?.sunMask.shadow.intensity ? M.sunMask.shadow.mapSize.x : 0},
  get farShadowWidth(){return M?.distantMask.shadow.intensity ? M.distantMask.shadow.mapSize.x : 0},
  get mirrorUpdated(){return mirrorUpdated},
  get mirrorPass(){return mirrorUpdated ? k.pass : null},
  get mirror() {
    return k?.target;
  } };
}
export {
  Sc as directWaterMeshes, zc as lakeMeshes,
  o1 as Batch, Cn as pole, oe as beam,
  Ar as a,
  ql as b,
  Vr as c,
  Wl as d,
  Ul as e,
  Ol as f,
  _l as g,
  Rn as h,
  wi as i,
  ve as j,
  Et as k,
  hc as l,
  Ur as m,
  is as n,
  _e as o,
  Gi as p,
  h2 as q,
  ms as r,
  _4 as s
};
