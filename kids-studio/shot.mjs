// node shot.mjs PAGE OUT.png [js to run first]   one picture of a page
import puppeteer from 'puppeteer-core'; import { serve } from './serve.mjs'; const [, , page, out, js] = process.argv; const { url, close } = await serve();
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=gl-egl', '--ignore-gpu-blocklist', '--no-sandbox'], protocolTimeout: 90000 }); const p = await b.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type() !== 'info' && console.log(m.text().slice(0, 400)));
await p.goto(url + page); await p.waitForFunction('window.ready', { timeout: 60000 }).catch(() => console.log('not ready')); console.log(await p.evaluate('window.ready')); if (js) console.log(await p.evaluate(js));
const d = await p.evaluate(() => document.querySelector('canvas').toDataURL('image/jpeg', .92)); (await import('fs')).writeFileSync(out, Buffer.from(d.split(',')[1], 'base64')); await b.close(); close();
