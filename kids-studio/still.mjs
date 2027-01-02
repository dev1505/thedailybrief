// node still.mjs LIST.json   thumbnails, icon and banner straight from the scene: [{run, t (beat), w, h, cam: [x y z, looking at x y z, view], words: [[text, x, y, size, colour]], out, q}]
import puppeteer from 'puppeteer-core'; import { serve } from './serve.mjs'; import fs from 'fs'; const L = JSON.parse(fs.readFileSync(process.argv[2])), { url, close } = await serve();
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=gl-egl', '--ignore-gpu-blocklist', '--no-sandbox'], protocolTimeout: 110000 });
for (const s of L) { const p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); await p.goto(`${url}scene/film.html?run=${s.run || 'ep1'}&w=${s.w}&h=${s.h}`); await p.waitForFunction('window.ready', { timeout: 60000 });
  const d = await p.evaluate(s => { window.CAM = s.cam; seek(s.t * 60 / 108); for (const [txt, x, y, z, c, wob] of s.words || []) puffy(txt, x * s.w, y * s.h, z * s.h, c, .9, 99, wob || 0); return document.getElementById('out').toDataURL('image/jpeg', s.q || .95); }, s); fs.writeFileSync(s.out, Buffer.from(d.split(',')[1], 'base64')); console.log(s.out); await p.close(); }
await b.close(); close();
