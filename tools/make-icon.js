// Генератор иконки приложения: node tools/make-icon.js (нужен Playwright), затем PNG копируются в assets/.
const { chromium } = require('playwright');
const fs = require('fs');
const BG = `
  <radialGradient id="bg" cx="50%" cy="42%" r="75%">
    <stop offset="0" stop-color="#5a0f14"/><stop offset="0.55" stop-color="#2a0a0e"/><stop offset="1" stop-color="#0d0d10"/>
  </radialGradient>`;
const DEFS = `
  <linearGradient id="dia" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#2b1a22"/><stop offset="1" stop-color="#120b10"/>
  </linearGradient>
  <linearGradient id="bone" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d9cfc2"/>
  </linearGradient>
  <filter id="glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="18"/></filter>`;
// содержимое в квадрате 1024, масштабируемое вокруг центра
function art(mono) {
  const red = mono ? '#fff' : '#ff3b30', bone = mono ? '#fff' : 'url(#bone)';
  return `
  ${mono ? '' : `<polygon points="512,170 854,512 512,854 170,512" fill="none" stroke="#ff3b30" stroke-width="40" opacity="0.55" filter="url(#glow)"/>`}
  <polygon points="512,170 854,512 512,854 170,512" fill="${mono ? 'none' : 'url(#dia)'}" stroke="${red}" stroke-width="30" stroke-linejoin="round"/>
  <g transform="translate(512 522) scale(1.12) translate(-497 -512)">
    <ellipse cx="582" cy="318" rx="30" ry="46" fill="none" stroke="${bone}" stroke-width="20"/>
    <path d="M582 364 L582 590 C582 712 412 724 412 612" fill="none" stroke="${bone}" stroke-width="46" stroke-linecap="round"/>
    <polygon points="380,628 446,628 404,528" fill="${bone}" stroke="${bone}" stroke-width="10" stroke-linejoin="round"/>
  </g>`;
}
const svg = ({ bg = true, mono = false, scale = 1 }) => `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>${BG}${DEFS}</defs>
  ${bg ? '<rect width="1024" height="1024" fill="url(#bg)"/>' : ''}
  <g transform="translate(512 512) scale(${scale}) translate(-512 -512)">${art(mono)}</g></svg>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
  async function shot(name, s, size = 1024, transparent = false) {
    await p.setContent(`<html><body style="margin:0;background:transparent">${s}</body></html>`);
    await p.screenshot({ path: name, omitBackground: transparent, clip: { x: 0, y: 0, width: 1024, height: 1024 } });
  }
  await shot('icon.png', svg({}));
  await shot('android-icon-background.png', svg({ scale: 0 }).replace(/<g transform[\s\S]*<\/g><\/svg>/, '</svg>'));
  await shot('android-icon-foreground.png', svg({ bg: false, scale: 0.72 }), 1024, true);
  await shot('android-icon-monochrome.png', svg({ bg: false, mono: true, scale: 0.72 }), 1024, true);
  await shot('splash-icon.png', svg({ bg: false, scale: 0.9 }), 1024, true);
  await b.close();
})();
