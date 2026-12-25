import * as THREE from 'three';
import { injectReveal } from './reveal.js';

export const PALETTE = {
  ceramic: 0xd7eeee,
  ceramicBright: 0xeefafa,
  ceramicBlue: 0x9bcfd7,
  ceramicDeep: 0x5d8b95,
  armorGray: 0x9badb3,
  armorDark: 0x6d858c,
  truss: 0x2b3b44,
  trussLight: 0x49616b,
  steel: 0x5a6c74,
  steelDark: 0x1d2a30,
  amber: 0xd8892f,
  vermilion: 0xc94a2c,
  yellow: 0xe4b955,
  cyan: 0x35f4ff,
  cyanSoft: 0x63c9dd,
  warm: 0xffc17d,
  warmDeep: 0xff9a52,
  concrete: 0x5c747b,
  deck: 0x243b43,
};

const CACHE = new Map();

function canvasTex(w, h, draw, { srgb = true, repeat = false, clamp = true } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function finish(tex, aniso) {
  tex.anisotropy = aniso;
  return tex;
}

function speckle(ctx, w, h, n, color, a = 0.12, maxR = 2.2) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = a;
  for (let i = 0; i < n; i++) {
    const x = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1 * w;
    const y = ((Math.sin(i * 78.233) * 12543.21) % 1 + 1) % 1 * h;
    const r = ((Math.sin(i * 3.17) * 0.5 + 0.5) * maxR);
    ctx.fillRect(x, y, r, r);
  }
  ctx.restore();
}

// Per-face armor panel sheet (UVs run 0..1 across each chamfer-box face).
function makePanelTexture(aniso) {
  const tex = canvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#eff5f5';
    ctx.fillRect(0, 0, w, h);
    // edge seam frame
    ctx.strokeStyle = '#b2c3c6';
    ctx.lineWidth = 14;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.strokeStyle = '#fbfefe';
    ctx.lineWidth = 3;
    ctx.strokeRect(19, 19, w - 38, h - 38);
    // inner panel seams
    ctx.strokeStyle = '#bccbcd';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.5); ctx.lineTo(w, h * 0.5);
    ctx.moveTo(w * 0.58, 0); ctx.lineTo(w * 0.58, h * 0.5);
    ctx.moveTo(w * 0.26, h * 0.5); ctx.lineTo(w * 0.26, h);
    ctx.stroke();
    // subtle cyan-white sheen
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, 'rgba(213,255,255,0.28)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.05)');
    grad.addColorStop(1, 'rgba(122,203,214,0.20)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // rivets
    ctx.fillStyle = '#7d9297';
    for (const [x, y] of [[30, 30], [w - 30, 30], [30, h - 30], [w - 30, h - 30], [w * 0.58, 30], [w * 0.58, h * 0.5], [30, h * 0.5], [w - 30, h * 0.5]]) {
      ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
    }
    // stencil text
    ctx.fillStyle = 'rgba(90,116,122,0.55)';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('CSP // 04-Δ', 48, h * 0.5 - 14);
    speckle(ctx, w, h, 200, '#547078', 0.08, 3);
  });
  return finish(tex, aniso);
}

function makeDeckTexture(aniso) {
  const tex = canvasTex(1024, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#253c44';
    ctx.fillRect(0, 0, w, h);
    const cells = 4;
    const cs = w / cells;
    for (let i = 0; i < cells; i++) {
      for (let j = 0; j < cells; j++) {
        const tint = ((i * 7 + j * 13) % 5) / 5;
        ctx.fillStyle = tint < 0.25 ? '#2c464f' : tint < 0.5 ? '#263d46' : tint < 0.75 ? '#223942' : '#2a444d';
        ctx.fillRect(i * cs + 7, j * cs + 7, cs - 14, cs - 14);
        ctx.strokeStyle = '#16252b';
        ctx.lineWidth = 12;
        ctx.strokeRect(i * cs + 1, j * cs + 1, cs - 2, cs - 2);
        ctx.strokeStyle = 'rgba(160,205,210,0.24)';
        ctx.lineWidth = 2;
        ctx.strokeRect(i * cs + 8, j * cs + 8, cs - 16, cs - 16);
        // diagonal micro seam
        ctx.strokeStyle = 'rgba(20,34,40,0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        if ((i + j) % 2 === 0) {
          ctx.moveTo(i * cs + 12, j * cs + cs - 12);
          ctx.lineTo(i * cs + cs - 12, j * cs + 12);
        } else {
          ctx.moveTo(i * cs + cs * 0.5, j * cs + 12);
          ctx.lineTo(i * cs + cs * 0.5, j * cs + cs - 12);
        }
        ctx.stroke();
        // corner bolts
        ctx.fillStyle = '#7d9aa1';
        for (const [bx, by] of [[12, 12], [cs - 12, 12], [12, cs - 12], [cs - 12, cs - 12]]) {
          ctx.beginPath(); ctx.arc(i * cs + bx, j * cs + by, 4, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    // faint cyan service guides + amber warning dashes at panel joints
    ctx.strokeStyle = 'rgba(80,205,220,0.30)';
    ctx.lineWidth = 3;
    ctx.strokeRect(w * 0.0 + 3, h * 0.0 + 3, w - 6, h - 6);
    // stains and scuffs
    speckle(ctx, w, h, 520, '#132229', 0.18, 5);
    speckle(ctx, w, h, 300, '#7f9aa0', 0.08, 3);
    for (let k = 0; k < 10; k++) {
      const x = (k * 173) % w, y = (k * 311 + 90) % h;
      const grad = ctx.createLinearGradient(x, y, x + 140, y + 30);
      grad.addColorStop(0, 'rgba(10,20,25,0.28)');
      grad.addColorStop(1, 'rgba(10,20,25,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, 140, 30);
    }
  }, { repeat: true });
  tex.anisotropy = aniso;
  return tex;
}

function makeSolarTexture(aniso) {
  const tex = canvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#071d2a';
    ctx.fillRect(0, 0, w, h);
    const n = 8;
    const cw = w / n, ch = h / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const g = ctx.createLinearGradient(i * cw, j * ch, (i + 1) * cw, (j + 1) * ch);
        g.addColorStop(0, '#0d4a63');
        g.addColorStop(0.5, '#0a3248');
        g.addColorStop(1, '#12617f');
        ctx.fillStyle = g;
        ctx.fillRect(i * cw + 2, j * ch + 2, cw - 4, ch - 4);
        ctx.strokeStyle = 'rgba(110,225,245,0.5)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(i * cw + 2, j * ch + 2, cw - 4, ch - 4);
        ctx.strokeStyle = 'rgba(70,160,190,0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(i * cw + cw * 0.5, j * ch + 2); ctx.lineTo(i * cw + cw * 0.5, j * ch + ch - 2); ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(w * 0.03, 0, 3, h);
    ctx.fillRect(0, h * 0.03, w, 3);
  });
  return finish(tex, aniso);
}

function makeHazardTexture(aniso) {
  const tex = canvasTex(256, 64, (ctx, w, h) => {
    ctx.fillStyle = '#1a262b';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e0a035';
    for (let x = -h; x < w + h; x += 44) {
      ctx.beginPath();
      ctx.moveTo(x, h); ctx.lineTo(x + 22, h); ctx.lineTo(x + 22 + h, 0); ctx.lineTo(x + h, 0);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = '#0e171b'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, w - 4, h - 4);
  }, { repeat: true });
  return finish(tex, aniso);
}

function makeContainerTexture(base, dark, light, code, aniso) {
  const tex = canvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    // corrugated ribs
    for (let x = 0; x < w; x += 20) {
      const g = ctx.createLinearGradient(x, 0, x + 20, 0);
      g.addColorStop(0, dark);
      g.addColorStop(0.45, base);
      g.addColorStop(1, light);
      ctx.fillStyle = g;
      ctx.fillRect(x, 12, 20, h - 24);
    }
    ctx.strokeStyle = dark; ctx.lineWidth = 20; ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.strokeStyle = light; ctx.lineWidth = 3; ctx.strokeRect(26, 26, w - 52, h - 52);
    ctx.fillStyle = 'rgba(12,24,28,0.75)';
    ctx.fillRect(34, 34, w - 68, h - 68);
    ctx.fillStyle = base;
    ctx.fillRect(40, 44, w - 80, 78);
    ctx.fillStyle = 'rgba(245,250,250,0.92)';
    ctx.font = 'bold 42px monospace';
    ctx.fillText('ORBITAL FREIGHT', 52, 94);
    ctx.font = 'bold 34px monospace';
    ctx.fillStyle = 'rgba(250,250,235,0.9)';
    ctx.fillText(code, 52, 170);
    // hazard strip bottom
    for (let x = 44; x < w - 44; x += 34) {
      ctx.fillStyle = '#1b262b';
      ctx.fillRect(x, h - 92, 17, 28);
      ctx.fillStyle = '#e4ad3e';
      ctx.fillRect(x + 17, h - 92, 17, 28);
    }
    ctx.fillStyle = 'rgba(240,240,230,0.55)';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('▲ 24.6 t   ▲ CSP-LOT 07', 48, h - 120);
    speckle(ctx, w, h, 160, '#0b161a', 0.16, 3);
  });
  return finish(tex, aniso);
}

function makeBannerTexture(top, mid, glyph, aniso) {
  const tex = canvasTex(256, 1024, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, top);
    g.addColorStop(0.55, mid);
    g.addColorStop(1, top);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(10,22,26,0.45)';
    ctx.fillRect(0, h * 0.08, w, 18);
    ctx.fillRect(0, h * 0.9, w, 18);
    // emblem
    ctx.strokeStyle = '#fff3dd'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(w / 2, h * 0.2, 62, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(w / 2, h * 0.2, 34, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff3dd';
    ctx.beginPath(); ctx.arc(w / 2, h * 0.2, 12, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(w * 0.5, h * 0.68);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = 'rgba(255,246,232,0.95)';
    ctx.font = 'bold 96px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(glyph, 0, 34);
    ctx.restore();
    ctx.fillStyle = 'rgba(255,246,232,0.75)';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('CYAN ORBITAL', w * 0.5 - 82, h * 0.88);
    speckle(ctx, w, h, 300, '#3a1b10', 0.12, 3);
  });
  return finish(tex, aniso);
}

function makeHoloTexture(title, rows, accent, aniso) {
  const tex = canvasTex(1024, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    // frame grid
    ctx.strokeStyle = 'rgba(70,220,240,0.35)';
    ctx.lineWidth = 2;
    for (let x = 0; x <= w; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y <= h; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(95,240,255,0.9)'; ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    // header
    ctx.fillStyle = 'rgba(20,120,140,0.45)';
    ctx.fillRect(20, 20, w - 40, 96);
    ctx.fillStyle = '#b9f6ff';
    ctx.font = 'bold 66px "Trebuchet MS", sans-serif';
    ctx.fillText(title, 40, 92);
    ctx.fillStyle = accent;
    ctx.font = 'bold 28px monospace';
    ctx.fillText('CYAN ORBITAL SPACEPORT // LIVE', w - 470, 84);
    // rows
    ctx.font = 'bold 40px monospace';
    const cols = [44, 260, 580, 760, 920];
    rows.forEach((r, i) => {
      const y = 190 + i * 78;
      ctx.fillStyle = 'rgba(40,200,225,0.14)';
      ctx.fillRect(28, y - 46, w - 56, 64);
      ctx.fillStyle = i === 0 ? '#ffffff' : '#a5f2ff';
      ctx.fillText(r[0], cols[0], y);
      ctx.fillText(r[1], cols[1], y);
      ctx.fillText(r[2], cols[2], y);
      ctx.fillStyle = i === 0 ? accent : '#8fe0ef';
      ctx.fillText(r[3], cols[3], y);
      ctx.fillStyle = '#d7f8ff';
      ctx.fillText(r[4], cols[4] - 30, y);
    });
    // scan lines
    ctx.strokeStyle = 'rgba(70,210,230,0.12)'; ctx.lineWidth = 1;
    for (let y = 0; y < h; y += 5) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    // corner brackets
    ctx.strokeStyle = '#c6fbff'; ctx.lineWidth = 8;
    for (const [x, y, sx, sy] of [[8, 8, 1, 1], [w - 8, 8, -1, 1], [8, h - 8, 1, -1], [w - 8, h - 8, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(x + 40 * sx, y); ctx.lineTo(x, y); ctx.lineTo(x, y + 40 * sy); ctx.stroke();
    }
  });
  return finish(tex, aniso);
}

function makeSignTexture(text, { bg = '#0c1c22', fg = '#dffcff', accent = '#3ff1ff', border = true, sub = '', size = 72 } = {}, aniso) {
  const w = 1024, h = 256;
  const tex = canvasTex(w, h, (ctx) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, 'rgba(70,220,240,0.18)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    if (border) {
      ctx.strokeStyle = accent; ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = accent;
      ctx.fillRect(8, 8, 44, 14);
    }
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold ${size}px "Trebuchet MS", sans-serif`;
    ctx.fillText(text, w / 2, h * (sub ? 0.44 : 0.5));
    if (sub) {
      ctx.fillStyle = accent;
      ctx.font = 'bold 38px monospace';
      ctx.fillText(sub, w / 2, h * 0.76);
    }
  });
  tex.anisotropy = aniso;
  return tex;
}

function makeSailTexture(aniso) {
  const tex = canvasTex(512, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#ffdd90');
    g.addColorStop(0.4, '#eab65c');
    g.addColorStop(0.7, '#8fe4f0');
    g.addColorStop(1, '#c98b2d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(30,50,60,0.5)'; ctx.lineWidth = 4;
    for (let i = 0; i <= 8; i++) {
      ctx.beginPath(); ctx.moveTo(i * w / 8, 0); ctx.lineTo(i * w / 8, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * h / 8); ctx.lineTo(w, i * h / 8); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,250,220,0.8)'; ctx.lineWidth = 14; ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = 'rgba(255,255,240,0.65)'; ctx.font = 'bold 40px monospace'; ctx.fillText('SAIL // ΔV-09', 44, 72);
  });
  return finish(tex, aniso);
}

function makeAwningTexture(aniso) {
  const tex = canvasTex(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#c94a2c'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? '#e6bd59' : '#e8f3f3';
      ctx.fillRect(i * w / 8, 0, w / 8, h);
    }
    ctx.fillStyle = 'rgba(20,30,35,0.32)';
    ctx.fillRect(0, h - 34, w, 34);
    ctx.fillStyle = '#fff7e8'; ctx.font = 'bold 54px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('CAFÉ ORBITAL', w / 2, h * 0.42);
  }, { repeat: true });
  return finish(tex, aniso);
}

export function createMaterials(renderer) {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const panelTex = makePanelTexture(aniso);
  const deckTex = makeDeckTexture(aniso);
  const solarTex = makeSolarTexture(aniso);
  const hazardTex = makeHazardTexture(aniso);
  const sailTex = makeSailTexture(aniso);
  const awningTex = makeAwningTexture(aniso);

  const std = (name, params, revealOpts = {}) => {
    const m = new THREE.MeshStandardMaterial(params);
    m.name = name;
    injectReveal(m, revealOpts);
    return m;
  };

  const M = {};

  // ---- glacier cyan-white ceramic armor ----
  M.ceramic = std('ceramic', { color: PALETTE.ceramic, map: panelTex, roughness: 0.32, metalness: 0.16, envMapIntensity: 0.85 });
  M.ceramicBright = std('ceramicBright', { color: PALETTE.ceramicBright, map: panelTex, roughness: 0.22, metalness: 0.10, envMapIntensity: 1.0 });
  M.ceramicBlue = std('ceramicBlue', { color: PALETTE.ceramicBlue, map: panelTex, roughness: 0.40, metalness: 0.20, envMapIntensity: 0.8 });
  M.ceramicRoof = std('ceramicRoof', { color: 0xe2f2f2, map: panelTex, roughness: 0.60, metalness: 0.08, envMapIntensity: 0.55 });
  M.ceramicDeep = std('ceramicDeep', { color: PALETTE.ceramicDeep, map: panelTex, roughness: 0.45, metalness: 0.25 });
  M.interiorWhite = std('interiorWhite', { color: 0xe9f1ee, map: panelTex, roughness: 0.5, metalness: 0.05 });
  M.innerFloor = std('innerFloor', { color: 0x8fa1a6, roughness: 0.55, metalness: 0.25 });
  M.dishShell = std('dishShell', { color: 0xe4f2f3, map: panelTex, roughness: 0.32, metalness: 0.18, side: THREE.DoubleSide });
  M.coolingShell = std('coolingShell', { color: 0xaebec3, map: panelTex, roughness: 0.5, metalness: 0.22, side: THREE.DoubleSide });

  // ---- orbital cladding: micro-window light arrays + armor seams ----
  M.orbitalArmor = std('orbitalArmor', { color: 0xd4e5e8, map: panelTex, roughness: 0.34, metalness: 0.22, envMapIntensity: 0.8 }, { micro: true, key: 'orbA' });
  M.orbitalArmorDark = std('orbitalArmorDark', { color: 0x8fa2a9, map: panelTex, roughness: 0.42, metalness: 0.42 }, { micro: true, key: 'orbB' });
  M.orbitalWarm = std('orbitalWarm', { color: 0xc8a27a, map: panelTex, roughness: 0.5, metalness: 0.3 }, { micro: true, key: 'orbC' });

  // ---- dark teal-gray trusses & exposed steel ----
  M.truss = std('truss', { color: PALETTE.truss, roughness: 0.46, metalness: 0.78, envMapIntensity: 0.7 });
  M.trussLight = std('trussLight', { color: PALETTE.trussLight, roughness: 0.40, metalness: 0.80 });
  M.steel = std('steel', { color: PALETTE.steel, roughness: 0.36, metalness: 0.86 });
  M.steelDark = std('steelDark', { color: PALETTE.steelDark, roughness: 0.52, metalness: 0.80 });
  M.keelDark = std('keelDark', { color: 0x18252c, roughness: 0.6, metalness: 0.7 });
  M.goldTrim = std('goldTrim', { color: 0xdfa94b, roughness: 0.28, metalness: 0.82 });
  M.whiteTrim = std('whiteTrim', { color: 0xe7f4f4, roughness: 0.3, metalness: 0.25 });

  // ---- restrained warm accents ----
  M.amberPaint = std('amberPaint', { color: PALETTE.amber, roughness: 0.54, metalness: 0.22 });
  M.vermilionPaint = std('vermilionPaint', { color: PALETTE.vermilion, roughness: 0.54, metalness: 0.18 });
  M.yellowPaint = std('yellowPaint', { color: PALETTE.yellow, roughness: 0.55, metalness: 0.16 });
  M.hazard = std('hazard', { color: 0xffffff, map: hazardTex, roughness: 0.5, metalness: 0.2 });
  M.burntMetal = std('burntMetal', { color: 0x4e433d, roughness: 0.62, metalness: 0.62 });

  // ---- deck & masonry ----
  M.deck = std('deck', { color: 0xffffff, map: deckTex, roughness: 0.58, metalness: 0.20, envMapIntensity: 0.55 });
  M.deckDark = std('deckDark', { color: 0x9fb2b5, map: deckTex, roughness: 0.68, metalness: 0.15 });
  M.concrete = std('concrete', { color: PALETTE.concrete, roughness: 0.78, metalness: 0.06 });
  M.pavingCyan = std('pavingCyan', { color: 0x86bcc5, roughness: 0.5, metalness: 0.15 });
  M.pavingWarm = std('pavingWarm', { color: 0xa67a52, roughness: 0.62, metalness: 0.5 });

  // ---- glass ----
  M.glass = std('glass', {
    color: 0xaadde8, roughness: 0.06, metalness: 0.05, transparent: true, opacity: 0.17,
    side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.4,
  }, { baseAlpha: 0.17, key: 'gl' });
  M.glassFrost = std('glassFrost', {
    color: 0xc3eef2, roughness: 0.22, metalness: 0.05, transparent: true, opacity: 0.28,
    side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.0,
  }, { baseAlpha: 0.28, key: 'gf' });
  M.glassDark = std('glassDark', {
    color: 0x2f6f80, roughness: 0.08, metalness: 0.25, transparent: true, opacity: 0.34,
    side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.2,
  }, { baseAlpha: 0.34, key: 'gd' });
  M.glassCockpit = std('glassCockpit', {
    color: 0x0d3948, roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.72,
    side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.6,
  }, { baseAlpha: 0.72, key: 'gc' });
  M.wireGlass = std('wireGlass', {
    color: 0x9fe6ee, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.24,
    side: THREE.DoubleSide, depthWrite: false,
  }, { baseAlpha: 0.24, key: 'wg' });
  M.glass.userData.wire = false;
  M.glassFrost.userData.wire = false;
  M.glassDark.userData.wire = false;
  M.glassCockpit.userData.wire = false;
  M.wireGlass.userData.wire = false;
  M.glass.userData.noShadow = true; M.glassFrost.userData.noShadow = true;
  M.glassDark.userData.noShadow = true; M.glassCockpit.userData.noShadow = true;
  M.wireGlass.userData.noShadow = true;

  // ---- cyan neon light strips ----
  M.neonCyan = std('neonCyan', { color: 0x04181c, emissive: PALETTE.cyan, emissiveIntensity: 3.7, roughness: 0.25, metalness: 0.2 });
  M.neonCyanSoft = std('neonCyanSoft', { color: 0x0c2a30, emissive: 0x49c8de, emissiveIntensity: 1.95, roughness: 0.35 });
  M.neonWhite = std('neonWhite', { color: 0xdfeff0, emissive: 0xdff8ff, emissiveIntensity: 2.0, roughness: 0.3 });
  M.neonCyan.userData.wire = false;
  M.neonCyanSoft.userData.wire = false;
  M.neonWhite.userData.wire = false;

  // ---- warm interior / window light ----
  M.warmWindow = std('warmWindow', { color: 0x2c1a0d, emissive: 0xffc27a, emissiveIntensity: 2.1, roughness: 0.5, metalness: 0.1 });
  M.warmWindowDim = std('warmWindowDim', { color: 0x2a190d, emissive: 0xf0a65c, emissiveIntensity: 1.25, roughness: 0.6 });
  M.warmLight = std('warmLight', { color: 0x3a2410, emissive: 0xffd39a, emissiveIntensity: 3.2, roughness: 0.4 });
  M.warmCeiling = std('warmCeiling', { color: 0x6f5740, emissive: 0xffe2bd, emissiveIntensity: 1.35, roughness: 0.65, metalness: 0.05 });
  M.amberEmissive = std('amberEmissive', { color: 0x3c2008, emissive: 0xff9b2a, emissiveIntensity: 2.8, roughness: 0.4 });
  M.vermilionEmissive = std('vermilionEmissive', { color: 0x3a120a, emissive: 0xff5a33, emissiveIntensity: 2.8, roughness: 0.4 });
  M.cafeWarm = std('cafeWarm', { color: 0x9a6a44, emissive: 0xffb570, emissiveIntensity: 0.75, roughness: 0.6 });
  M.warmAccent = std('warmAccent', { color: 0xb98a5a, roughness: 0.5, metalness: 0.25, envMapIntensity: 0.6 });
  M.warmWindow.userData.wire = false;
  M.warmWindowDim.userData.wire = false;
  M.warmLight.userData.wire = false;
  M.warmCeiling.userData.wire = false;
  M.amberEmissive.userData.wire = false;
  M.vermilionEmissive.userData.wire = false;

  // ---- glowing nodes (animated intensity) ----
  M.nodeGlow = std('nodeGlow', { color: 0x052a2e, emissive: 0x54f7ff, emissiveIntensity: 3.4, roughness: 0.3 });
  M.nodeGlowWarm = std('nodeGlowWarm', { color: 0x2a1406, emissive: 0xffa63a, emissiveIntensity: 3.4, roughness: 0.35 });
  M.nodeGlow.userData.wire = false;
  M.nodeGlowWarm.userData.wire = false;

  // ---- environment / nature ----
  M.leaf = std('leaf', { color: 0xffffff, roughness: 0.9, metalness: 0.02 });
  M.leafLight = std('leafLight', { color: 0xffffff, roughness: 0.88 });
  M.trunk = std('trunk', { color: 0x685b45, roughness: 0.85, metalness: 0.05 });
  M.soil = std('soil', { color: 0x2d3b33, roughness: 0.95 });
  M.waterCyan = std('waterCyan', { color: 0x1c6e80, roughness: 0.12, metalness: 0.3, transparent: true, opacity: 0.65, depthWrite: false }, { baseAlpha: 0.65, key: 'wc' });

  // ---- people & vehicles base ----
  M.personBody = std('personBody', { color: 0xffffff, roughness: 0.82, metalness: 0.05 });
  M.personHead = std('personHead', { color: 0xffffff, roughness: 0.75, metalness: 0.0 });
  M.personBody.userData.wire = false;
  M.personHead.userData.wire = false;

  // ---- solar & sail ----
  M.solar = std('solar', { color: 0xffffff, map: solarTex, roughness: 0.32, metalness: 0.55, envMapIntensity: 1.1, emissive: 0x0c5c78, emissiveIntensity: 0.35 });
  M.sail = std('sail', { color: 0xffffff, map: sailTex, roughness: 0.22, metalness: 0.88, side: THREE.DoubleSide, envMapIntensity: 1.4, emissive: 0x6b3f12, emissiveIntensity: 0.25 });

  // ---- containers (warm industrial accents) ----
  const containerDefs = [
    ['containerAmber', '#c7822e', '#6a4418', '#f1c078', 'CSP 24-901'],
    ['containerVermilion', '#bd4a2b', '#5e2413', '#ea8b68', 'CSP 04-217'],
    ['containerYellow', '#d7b35d', '#806028', '#f1da98', 'CSP 11-043'],
    ['containerTeal', '#4d7b83', '#253c42', '#87afb5', 'CSP 09-512'],
    ['containerWhite', '#c7dadc', '#65797e', '#f5fbfb', 'CSP 01-330'],
  ];
  for (const [name, base, dark, light, code] of containerDefs) {
    const tex = makeContainerTexture(base, dark, light, code, aniso);
    M[name] = std(name, { color: 0xffffff, map: tex, roughness: 0.55, metalness: 0.25, envMapIntensity: 0.6 });
  }

  // ---- banners & awnings ----
  const bannerDefs = [
    ['bannerAmber', '#e09a3c', '#bd4a2c', 'VOYAGE 04'],
    ['bannerVermilion', '#d2583a', '#c98d38', 'ORBITAL'],
    ['bannerYellow', '#ddb45a', '#d26c3c', 'CYAN PORT'],
  ];
  for (const [name, top, mid, glyph] of bannerDefs) {
    M[name] = std(name, {
      color: 0xffffff, map: makeBannerTexture(top, mid, glyph, aniso),
      roughness: 0.62, metalness: 0.05, side: THREE.DoubleSide, emissive: 0x2c1408, emissiveIntensity: 0.35,
    });
  }
  M.awning = std('awning', { color: 0xffffff, map: awningTex, roughness: 0.7, metalness: 0.02, side: THREE.DoubleSide });
  M.awning.userData.wire = false;

  // ---- dynamic labels & holograms ----
  const labelCache = new Map();
  M.label = (text, opts = {}) => {
    const k = `${text}|${JSON.stringify(opts)}`;
    if (labelCache.has(k)) return labelCache.get(k);
    const tex = makeSignTexture(text, opts, aniso);
    const m = std(`label:${text}`, {
      color: 0x15181a, map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: opts.emissive ?? 1.35,
      roughness: 0.55, metalness: 0.1, transparent: opts.transparent ?? false, opacity: 1,
      side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide, depthWrite: !opts.transparent,
    });
    m.userData.aspect = 4;
    m.userData.wire = false;
    m.userData.noShadow = true;
    labelCache.set(k, m);
    return m;
  };
  const holoCache = new Map();
  M.holo = (title, rows, accent = '#ffc060') => {
    const k = `${title}|${JSON.stringify(rows)}`;
    if (holoCache.has(k)) return holoCache.get(k);
    const tex = makeHoloTexture(title, rows, accent, aniso);
    const m = std(`holo:${title}`, {
      color: 0x051418, map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 1.75,
      roughness: 0.8, metalness: 0.0, transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false,
    }, { baseAlpha: 0.95, key: 'holo' });
    m.userData.aspect = 2;
    m.userData.wire = false;
    m.userData.noShadow = true;
    m.userData.noAO = true;
    holoCache.set(k, m);
    return m;
  };

  // mark wire overlay policy on non-wireable materials
  for (const [k, m] of Object.entries(M)) {
    if (typeof m === 'object') {
      if (m.userData.wire === undefined) m.userData.wire = k !== 'sail' && !k.startsWith('banner') && k !== 'cafeWarm';
    }
  }
  M.neonCyan.userData.noShadow = true;
  M.neonCyanSoft.userData.noShadow = true;
  M.neonWhite.userData.noShadow = true;
  M.nodeGlow.userData.noShadow = true;

  return M;
}
