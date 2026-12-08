// Export image par image de presentation.html en MP4 (1080×1920, 30 i/s, avec son).
// Usage : node communication/motion/export.mjs [fps de rendu=60] [début] [fin] [dossier-images]
// Pilote Chrome en mode invisible (protocole DevTools), appelle render(t) puis capture chaque image.
// ffmpeg fusionne les images par paires (flou de mouvement), ajoute du grain et la musique (musique.mjs).
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const FPS = Number(process.argv[2] || 60);
const START = Number(process.argv[3] || 0);
const END = process.argv[4] ? Number(process.argv[4]) : null;
const FRAMES = process.argv[5] || path.join(here, '.frames');
const OUT = path.join(here, 'kitclub-presentation.mp4');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9337;

rmSync(FRAMES, { recursive: true, force: true });
mkdirSync(FRAMES, { recursive: true });

const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, '--hide-scrollbars', '--disable-gpu',
  '--force-device-scale-factor=1', '--window-size=1080,1920', '--allow-file-access-from-files',
  `--user-data-dir=${path.join(FRAMES, '..', '.chrome-profile')}`, 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 50 && !target; i++) {
  await sleep(200);
  try { target = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((x) => x.type === 'page'); } catch { /* Chrome démarre */ }
}
if (!target) throw new Error('Chrome ne répond pas');

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
const waiting = new Map();
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m); waiting.delete(m.id); }
});
const send = (method, params = {}) => new Promise((resolve, reject) => {
  const n = ++id;
  waiting.set(n, (m) => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result)));
  ws.send(JSON.stringify({ id: n, method, params }));
});
const evaluate = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || 'erreur JS');
  return r.result.value;
};

await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1080, height: 1920, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: pathToFileURL(path.join(here, 'presentation.html')).href + '?export' });
for (let i = 0; i < 100; i++) { await sleep(100); if (await evaluate('!!window.ready').catch(() => false)) break; }
await evaluate('window.ready');
const duration = END ?? await evaluate('window.DURATION');

const total = Math.round((duration - START) * FPS);
for (let f = 0; f < total; f++) {
  const t = START + f / FPS;
  await evaluate(`render(${t}); new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))`);
  const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 94, clip: { x: 0, y: 0, width: 1080, height: 1920, scale: 1 } });
  writeFileSync(path.join(FRAMES, `f${String(f).padStart(5, '0')}.jpg`), Buffer.from(data, 'base64'));
  if (f % 30 === 0) process.stdout.write(`${t.toFixed(1)}s `);
}
ws.close();
chrome.kill();
console.log(`\n${total} images`);

if (!process.argv[5]) {
  const wav = path.join(here, '.audio', 'musique.wav');
  execFileSync('node', [path.join(here, 'musique.mjs')], { stdio: 'inherit' });
  const blur = Math.max(1, Math.round(FPS / 30));
  const vf = `${blur > 1 ? `tmix=frames=${blur},` : ''}fps=30,noise=c0s=7:c0f=t+u:c1s=3:c1f=t+u:c2s=3:c2f=t+u,format=yuv420p`;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-start_number', '0', '-i', path.join(FRAMES, 'f%05d.jpg'),
    '-ss', String(START), '-i', wav, '-map', '0:v', '-map', '1:a', '-vf', vf,
    '-af', 'loudnorm=I=-14:TP=-1.5:LRA=9,alimiter=limit=0.84:level=false', '-ar', '48000',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-maxrate', '14M', '-bufsize', '28M', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', OUT], { stdio: 'inherit' });
  console.log('Vidéo :', OUT);
}
