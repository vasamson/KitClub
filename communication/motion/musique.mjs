// Musique et bruitages de la vidéo KitClub, entièrement synthétisés (aucun échantillon externe).
// 120 BPM (1 temps = 0,5 s), la mineur, progression Am – F – C – G. Les bruitages suivent le minutage de presentation.html.
// Usage : node communication/motion/musique.mjs  → communication/motion/.audio/musique.wav
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const SR = 48000, DUR = 42, N = SR * DUR;
const L = new Float32Array(N), R = new Float32Array(N);     // direct
const DL = new Float32Array(N), DR = new Float32Array(N);   // musique « pompée » par la grosse caisse
const VL = new Float32Array(N), VR = new Float32Array(N);   // envoi réverbération
const EL = new Float32Array(N), ER = new Float32Array(N);   // envoi écho
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const noise = () => rnd() * 2 - 1;
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const TAU = Math.PI * 2;

/* ---------- Filtres ---------- */
function coefs(type, f, q = 0.707) {
  f = Math.min(f, SR * 0.45);
  const w = TAU * f / SR, c = Math.cos(w), s = Math.sin(w), a = s / (2 * q);
  let b0, b1, b2;
  if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; }
  else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
  else { b0 = a; b1 = 0; b2 = -a; }
  const a0 = 1 + a;
  return [b0 / a0, b1 / a0, b2 / a0, (-2 * c) / a0, (1 - a) / a0];
}
class Filt {
  constructor() { this.x1 = this.x2 = this.y1 = this.y2 = 0; }
  run(x, k) { const y = k[0] * x + k[1] * this.x1 + k[2] * this.x2 - k[3] * this.y1 - k[4] * this.y2; this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y; }
}
// Génère un son : fn(t, u, i) → échantillon, avec t en s et u = t/len
const gen = (len, fn) => { const n = Math.round(len * SR), b = new Float32Array(n); for (let i = 0; i < n; i++) b[i] = fn(i / SR, i / n, i); return b; };
// Bruit filtré avec fréquence variable : fq(u) → [type, freq, q]
function fnoise(len, fq, env) {
  const f = new Filt(); let k;
  return gen(len, (t, u, i) => { if (i % 32 === 0) { const [ty, fr, q] = fq(u); k = coefs(ty, fr, q); } return f.run(noise(), k) * env(t, u); });
}

/* ---------- Placement ---------- */
function put(buf, t, { g = 1, pan = 0, rev = 0, dly = 0, duck = false, panTo = null } = {}) {
  const s0 = Math.round(t * SR), A = duck ? DL : L, B = duck ? DR : R;
  for (let i = 0; i < buf.length; i++) {
    const j = s0 + i; if (j < 0) continue; if (j >= N) break;
    const p = panTo === null ? pan : pan + (panTo - pan) * (i / buf.length);
    const gl = g * Math.cos((p + 1) * Math.PI / 4) * Math.SQRT2, gr = g * Math.sin((p + 1) * Math.PI / 4) * Math.SQRT2;
    const v = buf[i];
    A[j] += v * gl; B[j] += v * gr;
    if (rev) { VL[j] += v * gl * rev; VR[j] += v * gr * rev; }
    if (dly) { EL[j] += v * gl * dly; ER[j] += v * gr * dly; }
  }
}

/* ---------- Sons ---------- */
const KICK = (() => { let ph = 0; return gen(0.5, (t) => { ph += TAU * (42 + 125 * Math.exp(-t * 30)) / SR; return Math.tanh((Math.sin(ph) * Math.exp(-t * 6.5) + noise() * Math.exp(-t * 400) * 0.25) * 1.7); }); })();
const CLAP = (() => { const f = new Filt(), k = coefs('bp', 1500, 1.1); return gen(0.35, (t) => {
  let e = 0; for (const o of [0, 0.011, 0.022]) if (t >= o) e += Math.exp(-(t - o) * 180);
  if (t >= 0.022) e += 0.55 * Math.exp(-(t - 0.022) * 16);
  return f.run(noise(), k) * e * 2.2; }); })();
const HAT = fnoise(0.08, () => ['hp', 8000, 0.8], (t) => Math.exp(-t * 70));
const OHAT = fnoise(0.4, () => ['hp', 7000, 0.8], (t) => Math.exp(-t * 11));
const CRASH = fnoise(2.6, (u) => ['hp', 4200 - 1500 * u, 0.6], (t) => Math.exp(-t * 1.7));
const THUD = (() => { let ph = 0; const f = new Filt(), k = coefs('lp', 400); return gen(0.4, (t) => { ph += TAU * (45 + 80 * Math.exp(-t * 18)) / SR; return Math.sin(ph) * Math.exp(-t * 11) + f.run(noise(), k) * Math.exp(-t * 30) * 0.6; }); })();
const IMPACT = (() => {
  let ph = 0; const f = new Filt(), k = coefs('lp', 1400);
  return gen(3.2, (t) => { ph += TAU * (32 + 40 * Math.exp(-t * 2.2)) / SR;
    return Math.tanh(1.4 * (Math.sin(ph) * Math.exp(-t * 1.3) + f.run(noise(), k) * Math.exp(-t * 5) * 0.9)) + (t < 0.5 ? KICK[Math.round(t * SR)] * 0.8 : 0); });
})();
const tick = (fr = 2400, d = 70) => gen(0.06, (t) => Math.sin(TAU * fr * t) * Math.exp(-t * d) + noise() * Math.exp(-t * 900) * 0.15);
const KEY = (() => { const f = new Filt(), k = coefs('hp', 2200); return gen(0.05, (t) => f.run(noise(), k) * Math.exp(-t * 260) + Math.sin(TAU * 850 * t) * Math.exp(-t * 300) * 0.4); })();
const MOUSE = (() => { const f = new Filt(), k = coefs('hp', 3000); return gen(0.1, (t) => f.run(noise(), k) * (Math.exp(-t * 500) + (t > 0.065 ? 0.6 * Math.exp(-(t - 0.065) * 500) : 0))); })();
const pop = (f0 = 500, f1 = 1150) => { let ph = 0; return gen(0.14, (t) => { ph += TAU * (f0 + (f1 - f0) * Math.min(1, t / 0.04)) / SR; return Math.sin(ph) * Math.exp(-t * 26); }); };
const sparkle = (len = 0.7, n = 9) => {
  const b = new Float32Array(Math.round(len * SR));
  for (let j = 0; j < n; j++) {
    const at = Math.round(rnd() * (len - 0.15) * SR), fr = 3000 + rnd() * 4500, a = 0.3 + rnd() * 0.5;
    for (let i = 0; i < 0.15 * SR && at + i < b.length; i++) b[at + i] += Math.sin(TAU * fr * i / SR) * Math.exp(-i / SR * 35) * a;
  }
  return b;
};
const bell = (fr = 1320, len = 1.6) => gen(len, (t) => [[1, 1, 2.2], [2.0, 0.5, 3], [3.01, 0.3, 4.5], [4.2, 0.18, 6]].reduce((s, [m, a, d]) => s + Math.sin(TAU * fr * m * t) * a * Math.exp(-t * d), 0) * 0.5);
const whoosh = (len = 0.5, lo = 350, hi = 4200) => fnoise(len, (u) => ['bp', lo + (hi - lo) * Math.sin(Math.PI * u) ** 2, 0.9], (t, u) => Math.sin(Math.PI * u) ** 2 * 1.6);
const riser = (len) => { let ph = 0; const r = fnoise(len, (u) => ['bp', 200 * 32 ** (u * u), 1.6], (t, u) => u * u * 1.5);
  return r.map((v, i) => { const u = i / r.length; ph += TAU * 110 * 8 ** u / SR; return v + ((ph / TAU) % 1 * 2 - 1) * u ** 3 * 0.18; }); };
const swell = (len) => fnoise(len, () => ['hp', 3200, 0.7], (t, u) => Math.exp((u - 1) * 5) * 1.2);
const downer = (len) => fnoise(len, (u) => ['bp', 5000 * 0.04 ** u, 1.2], (t, u) => (1 - u) ** 1.5 * 1.4);
const SCAN = fnoise(0.7, (u) => ['bp', 800 + 2600 * u, 4], (t, u) => Math.sin(Math.PI * u) * 1.2);

/* ---------- Musique ---------- */
const PROG = [[57, 60, 64], [53, 57, 60], [55, 60, 64], [55, 59, 62]];   // Am F C G
const ROOT = [33, 29, 36, 31];
const chordAt = (t) => Math.floor(t / 2) % 4;
const cutAt = (t) => t < 4 ? 300 + 400 * t / 4 : t < 8 ? 900 + 200 * (t - 4) : t < 16 ? 1800 : t < 34 ? 2700 : t < 36 ? 2700 - 2200 * (t - 34) / 2 : 1500;
const padVol = (t) => t < 4 ? 0.55 * Math.min(1, t / 1.5) : t < 16 ? 0.8 : t < 34 ? 0.65 : t < 36 ? 0.5 : 1;

// Nappe : 3 dents de scie désaccordées par note + sinus grave, filtre passe-bas qui suit l'arrangement
for (let bar = 0; bar < 21; bar++) {
  const t0 = bar * 2, ch = PROG[bar % 4];
  const last = bar === 18;            // 36 s : accord final tenu jusqu'à la fin
  if (bar > 18) continue;
  const len = last ? 6 : 2.6, notes = last ? [57, 60, 64, 71, 45] : ch;
  notes.forEach((m, ni) => {
    [-9, 0, 9].forEach((cents, vi) => {
      const f = mtof(m) * 2 ** (cents / 1200), flt = new Filt(), flt2 = new Filt(); let k, ph = rnd();
      const b = gen(len, (t, u, i) => {
        if (i % 64 === 0) k = coefs('lp', cutAt(t0 + t), 0.8);
        ph = (ph + f / SR) % 1;
        const env = Math.min(1, t / 0.35) * (last ? Math.max(0, 1 - Math.max(0, t - 3.6) / 2.4) : Math.min(1, Math.max(0, (len - t) / 0.6)));
        return flt2.run(flt.run(ph * 2 - 1, k), k) * env * padVol(t0 + t) * 0.05;
      });
      put(b, t0, { pan: (vi - 1) * 0.6, rev: 0.45, duck: !last });
    });
  });
  // Sinus grave sous l'accord
  const sb = gen(len, (t) => Math.sin(TAU * mtof(ch[0] - 12) * t) * Math.min(1, t / 0.4) * Math.min(1, (len - t) / 0.6) * padVol(t0 + t) * 0.08);
  put(sb, t0, { duck: !last });
}

// Basse
function bassNote(m, len, g) {
  const f = mtof(m), fl = new Filt(), k = coefs('lp', 420, 1.2); let ph = 0;
  return gen(len, (t) => { ph = (ph + f / SR) % 1; const env = Math.min(1, t / 0.005) * Math.exp(-t * 2.5) * Math.min(1, (len - t) / 0.03);
    return (Math.sin(TAU * ph) + 0.45 * fl.run(ph * 2 - 1, k)) * env * g; });
}
for (let t = 8; t < 15.5; t += 0.5) put(bassNote(ROOT[chordAt(t)] + 12, 0.45, 0.32), t, { duck: true });
const OCT = [0, 0, 12, 0, 0, 0, 12, 0];
for (let t = 16, i = 0; t < 33; t += 0.25, i++) put(bassNote(ROOT[chordAt(t)] + 12 + OCT[i % 8], 0.23, 0.3), t, { duck: true });
put(bassNote(33, 4.5, 0.42), 36, {});

// Arpège pincé (doubles croches) avec écho
const ARP = [0, 1, 2, 3, 2, 1, 0, 2];
function pluck(m, g) {
  const f = mtof(m), fl = new Filt(); let ph = 0, k;
  return gen(0.28, (t, u, i) => { if (i % 32 === 0) k = coefs('lp', 700 + 4200 * Math.exp(-t * 22), 1.4); ph = (ph + f / SR) % 1;
    return fl.run((ph * 2 - 1) * 0.6 + (ph < 0.5 ? 0.4 : -0.4), k) * Math.exp(-t * 13) * g; });
}
for (let t = 4, i = 0; t < 33; t += 0.125, i++) {
  if (t >= 15.5 && t < 16) continue;
  const ch = PROG[chordAt(t)], notes = [ch[0] + 12, ch[1] + 12, ch[2] + 12, ch[0] + 24];
  const g = t < 8 ? 0.05 * (t - 4) / 4 + 0.02 : t < 16 ? 0.07 : 0.06;
  put(pluck(notes[ARP[i % 8]], g), t, { pan: i % 2 ? 0.35 : -0.35, dly: 0.4, rev: 0.2, duck: true });
}

/* ---------- Batterie ---------- */
const kicks = [];
const K = (t, g = 1) => { put(KICK, t, { g: 0.95 * g }); kicks.push(t); };
// Intro : battement de cœur
[0, 1, 2, 3].forEach((t) => { put(KICK, t, { g: 0.32 }); put(KICK, t + 0.22, { g: 0.2 }); });
// 8 → 15,5 s : demi-temps
for (let b = 8; b < 16; b += 2) { K(b); if (b + 1.25 < 15.5) K(b + 1.25, 0.8); put(CLAP, b + 1, { g: 0.5, rev: 0.25 }); }
for (let t = 8; t < 15.5; t += 0.25) put(HAT, t, { g: (t * 4) % 2 === 1 ? 0.28 : 0.14, pan: 0.25 });
// 16 → 33 s : plein régime
for (let t = 16; t < 33; t += 0.5) K(t);
for (let t = 16; t < 33; t += 2) { put(CLAP, t + 0.5, { g: 0.55, rev: 0.25 }); put(CLAP, t + 1.5, { g: 0.55, rev: 0.25 }); }
for (let t = 16; t < 34; t += 0.125) put(HAT, t, { g: (Math.round(t * 8) % 2 ? 0.1 : 0.17), pan: 0.3 });
for (let t = 16.25; t < 33; t += 0.5) put(OHAT, t, { g: 0.13, pan: -0.2 });
// 34 → 35,5 s : roulement qui accélère
for (let t = 34, s = 0.25; t < 35.5; t += s) { put(CLAP, t, { g: 0.2 + 0.5 * (t - 34) / 1.5, rev: 0.2 }); if (t >= 34.5) s = 0.125; if (t >= 35) s = 0.0625; }

/* ---------- Bruitages (calés sur presentation.html) ---------- */
// Intro
put(whoosh(0.7, 300, 2500), 0.15, { g: 0.22, pan: -0.5, panTo: 0.5, rev: 0.3 });
put(whoosh(0.6, 300, 2500), 1.4, { g: 0.22, pan: 0.5, panTo: -0.5, rev: 0.3 });
[2, 2.5, 3, 3.5].forEach((t, i) => { put(THUD, t, { g: 0.55, rev: 0.35 }); put(OHAT, t, { g: 0.22 }); put(tick(1800 + i * 300), t, { g: 0.12 }); });
put(whoosh(0.45, 400, 3000), 2.95, { g: 0.2, rev: 0.3 });
put(riser(2.0), 2.0, { g: 0.5, rev: 0.3 });
put(swell(1.0), 3.0, { g: 0.4 });
put(whoosh(0.4, 1500, 7000), 3.6, { g: 0.25, pan: -0.6, panTo: 0.6 });
// Logo
put(IMPACT, 4, { g: 1, rev: 0.6 }); put(CRASH, 4, { g: 0.45, rev: 0.3 });
put(whoosh(0.6, 600, 5000), 5.0, { g: 0.22, pan: -0.6, panTo: 0.6 }); put(sparkle(0.7), 5.05, { g: 0.28, rev: 0.5 });
for (let j = 0; j < 5; j++) put(tick(2200 + j * 180), 6.0 + j * 0.12, { g: 0.1, rev: 0.3 });
put(riser(1.0), 7.0, { g: 0.3 }); put(whoosh(0.55, 300, 6000), 7.5, { g: 0.5, rev: 0.3 });
// Étape 1
put(pop(600, 1300), 8.0, { g: 0.3 });
[8.05, 8.15, 8.25].forEach((t) => put(tick(2600), t, { g: 0.1 }));
put(whoosh(0.5, 300, 2500), 8.2, { g: 0.35, pan: 0.2 });
[8.85, 8.95].forEach((t) => put(KEY, t, { g: 0.7, rev: 0.15 }));
for (let i = 0; i < 5; i++) put(tick(1700 + i * 220, 90), 9.1 + i * 0.1, { g: 0.2, pan: -0.3 + i * 0.15 });
put(SCAN, 9.9, { g: 0.3, rev: 0.2 });
[9.97, 10.25, 10.53].forEach((t) => put(tick(2900, 50), t, { g: 0.3, rev: 0.3 }));
[10.8, 11.0, 11.2].forEach((t, i) => put(pop(520 + i * 120, 1200 + i * 200), t, { g: 0.4, rev: 0.2 }));
put(tick(2000), 11.4, { g: 0.15 });
put(whoosh(0.45, 300, 3500), 11.65, { g: 0.45, pan: 0.6, panTo: -0.7 });
// Étape 2
put(pop(600, 1300), 12.0, { g: 0.3 });
[12.05, 12.15, 12.25].forEach((t) => put(tick(2600), t, { g: 0.1 }));
[12.3, 12.45, 12.6].forEach((t, i) => { put(whoosh(0.35, 400, 3000), t, { g: 0.25, pan: i - 1 }); put(THUD, t + 0.35, { g: 0.25 }); });
put(MOUSE, 13.0, { g: 0.6 });
put(whoosh(0.5, 300, 3500), 13.0, { g: 0.35, pan: -0.6, panTo: 0.6 });
put(whoosh(0.45, 500, 5000), 13.6, { g: 0.3 }); put(tick(2400), 13.65, { g: 0.2 });
put(pop(450, 1000), 14.0, { g: 0.45, rev: 0.2 }); put(tick(2400), 14.05, { g: 0.2 });
[14.5, 14.58, 14.66, 14.74].forEach((t, i) => put(pop(600 + i * 150, 1400 + i * 200), t, { g: 0.28, pan: -0.4 + i * 0.25 }));
put(tick(2400), 14.55, { g: 0.2 });
put(riser(2.0), 14.0, { g: 0.55, rev: 0.3 }); put(swell(1.0), 15.0, { g: 0.45 });
put(THUD, 15.0, { g: 0.7, rev: 0.4 }); put(CLAP, 15.0, { g: 0.4, rev: 0.4 }); put(sparkle(0.5, 6), 15.1, { g: 0.2 });
// Le visuel prêt
put(IMPACT, 16, { g: 1, rev: 0.6 }); put(CRASH, 16, { g: 0.55, rev: 0.3 });
put(sparkle(0.8), 16.4, { g: 0.2, rev: 0.5 }); put(sparkle(0.8), 18.4, { g: 0.2, rev: 0.5 });
put(whoosh(0.55, 400, 6000), 19.45, { g: 0.5, rev: 0.25 });
// Étape 3
put(pop(600, 1300), 20.0, { g: 0.3 }); put(tick(2600), 20.05, { g: 0.1 });
put(whoosh(0.7, 250, 2500), 20.1, { g: 0.45 });
put(THUD, 20.8, { g: 0.5 }); put(tick(2200), 20.8, { g: 0.15 });
put(pop(500, 1400), 21.5, { g: 0.6, rev: 0.3 }); put(sparkle(0.6), 21.5, { g: 0.35, rev: 0.4 });
[22.0, 22.5].forEach((t, i) => { put(pop(700, 1500), t, { g: 0.3, pan: i ? 0.4 : -0.4 }); put(bell(i ? 1760 : 1568, 0.8), t + 0.03, { g: 0.22, rev: 0.35, pan: i ? 0.4 : -0.4 }); });
put(riser(1.0), 23.0, { g: 0.35 }); put(whoosh(0.55, 300, 6000), 23.45, { g: 0.55, rev: 0.3 });
// Montage
put(CRASH, 24, { g: 0.45, rev: 0.3 });
for (let i = 0; i < 12; i++) put(whoosh(0.28, 600, 5500), 24 + i * 0.5 - 0.06, { g: 0.32, pan: i % 2 ? 0.6 : -0.6, panTo: i % 2 ? -0.6 : 0.6 });
for (let i = 0; i < 6; i++) put(THUD, 24 + i, { g: 0.5, rev: 0.3 });
// Mur
put(THUD, 30, { g: 0.6, rev: 0.5 }); put(CRASH, 30, { g: 0.35, rev: 0.3 });
put(THUD, 31, { g: 0.5, rev: 0.4 }); put(sparkle(0.6, 6), 31, { g: 0.2 });
put(downer(1.0), 33, { g: 0.4, rev: 0.4 }); put(whoosh(0.5, 300, 4000), 33.5, { g: 0.35 });
// Chrono
put(pop(600, 1300), 34.0, { g: 0.3 });
for (let j = 1; j <= 11; j++) put(tick(2000 + j * 60, 60), 34.1 + 1.4 * Math.sqrt(j / 12), { g: 0.35, pan: j % 2 ? 0.2 : -0.2 });
put(riser(1.9), 34.05, { g: 0.5, rev: 0.3 });
put(bell(1320, 1.6), 35.5, { g: 0.5, rev: 0.5 }); put(THUD, 35.5, { g: 0.7 }); put(CLAP, 35.5, { g: 0.5, rev: 0.4 });
put(whoosh(0.3, 600, 6000), 35.75, { g: 0.4 });
// Fin
put(IMPACT, 36, { g: 1.05, rev: 0.7 }); put(CRASH, 36, { g: 0.6, rev: 0.4 }); kicks.push(36);
put(sparkle(0.8), 36.5, { g: 0.3, rev: 0.6 });
put(tick(2200), 37.0, { g: 0.12, rev: 0.3 }); put(pop(500, 1200), 37.5, { g: 0.45, rev: 0.3 }); put(tick(2200), 37.9, { g: 0.12, rev: 0.3 });
put(sparkle(0.8), 38.5, { g: 0.25, rev: 0.6 }); put(sparkle(0.8), 40.4, { g: 0.2, rev: 0.6 });
put(bell(880, 3), 37.5, { g: 0.18, rev: 0.7 });

/* ---------- Pompage (sidechain) ---------- */
const sc = new Float32Array(N).fill(1);
for (const k of kicks) { const s0 = Math.round(k * SR); for (let i = 0; i < 0.45 * SR && s0 + i < N; i++) sc[s0 + i] = Math.min(sc[s0 + i], 1 - 0.65 * Math.exp(-(i / SR) * 9)); }

/* ---------- Réverbération (type Freeverb) ---------- */
function reverb(inp, spread) {
  const out = new Float32Array(N);
  const combs = [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116].map((d) => ({ b: new Float32Array(Math.round((d + spread) * SR / 44100)), i: 0, s: 0 }));
  const aps = [556, 441, 341, 225].map((d) => ({ b: new Float32Array(Math.round((d + spread) * SR / 44100)), i: 0 }));
  for (let n = 0; n < N; n++) {
    const x = inp[n] * 0.015; let y = 0;
    for (const c of combs) { const o = c.b[c.i]; c.s = o * 0.75 + c.s * 0.25; c.b[c.i] = x + c.s * 0.88; c.i = (c.i + 1) % c.b.length; y += o; }
    for (const a of aps) { const o = a.b[a.i]; a.b[a.i] = y + o * 0.5; a.i = (a.i + 1) % a.b.length; y = o - y; }
    out[n] = y;
  }
  return out;
}
const RVL = reverb(VL, 0), RVR = reverb(VR, 23);
// Écho ping-pong (croche pointée)
const D = Math.round(0.375 * SR), EOL = new Float32Array(N), EOR = new Float32Array(N);
for (let n = 0; n < N; n++) { const a = n >= D ? EOR[n - D] : 0, b = n >= D ? EOL[n - D] : 0; EOL[n] = EL[n] + a * 0.42; EOR[n] = ER[n] + b * 0.42; }

/* ---------- Mixage ---------- */
const hpL = new Filt(), hpR = new Filt(), hk = coefs('hp', 28);
const ML = new Float32Array(N), MR = new Float32Array(N);
let peak = 0;
for (let n = 0; n < N; n++) {
  ML[n] = hpL.run(L[n] + DL[n] * sc[n] + RVL[n] * 0.9 + EOL[n] * 0.35 * sc[n], hk);
  MR[n] = hpR.run(R[n] + DR[n] * sc[n] + RVR[n] * 0.9 + EOR[n] * 0.35 * sc[n], hk);
  peak = Math.max(peak, Math.abs(ML[n]), Math.abs(MR[n]));
}
const pre = 1.25 / peak, drive = Math.tanh(1.25);
const buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
for (let n = 0; n < N; n++) {
  const t = n / SR, fade = Math.min(1, t / 0.02) * (t > 40.2 ? Math.max(0, 1 - (t - 40.2) / 1.8) ** 1.5 : 1);
  const l = Math.tanh(ML[n] * pre) / drive * 0.94 * fade, r = Math.tanh(MR[n] * pre) / drive * 0.94 * fade;
  buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, l)) * 32767), 44 + n * 4);
  buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, r)) * 32767), 46 + n * 4);
}
mkdirSync(path.join(here, '.audio'), { recursive: true });
const out = path.join(here, '.audio', 'musique.wav');
writeFileSync(out, buf);
console.log('Son :', out);
