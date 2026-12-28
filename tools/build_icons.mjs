// Draws the icons for the home screen from the brush lettering: public/icon-*.png.
// Usage: node tools/build_icons.mjs   (needs a `playwright` install on NODE_PATH)
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const at = (p) => new URL(p, import.meta.url), font = readFileSync(at('../src/assets/brush.woff2')).toString('base64');
const browser = await chromium.launch(), page = await browser.newPage();
// `safe`: phones cut the maskable one to their own shape, so its drawing keeps to the middle.
const draw = async (name, size, safe) => {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>@font-face{font-family:B;src:url(data:font/woff2;base64,${font})}
    body{margin:0;width:100vw;height:100vh;display:grid;place-items:center;background:radial-gradient(circle at 50% 38%,#333b5c,#141727 75%)}
    div{display:grid;place-items:center;width:${safe ? 58 : 76}vw;height:${safe ? 58 : 76}vw;border-radius:50%;background:radial-gradient(circle at 42% 34%,#ea6a48,#c93f28 45%,#8e2413);box-shadow:0 0 0 2.4vw #d8b160,0 3vw 7vw #000a}
    b{font:${safe ? 43 : 56}vw/1 B;color:#f8efdc;text-shadow:0 1vw 2vw #0007}</style><div><b>札</b></div>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: at(`../public/${name}.png`).pathname });
};
await draw('icon-180', 180); await draw('icon-192', 192); await draw('icon-512', 512); await draw('icon-maskable-512', 512, true);
await browser.close();
