import * as THREE from 'three';

type Painter = (ctx: CanvasRenderingContext2D, s: number) => void;

function canvasTexture(size: number, paint: Painter, repeat = true): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  paint(ctx, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

function noise(ctx: CanvasRenderingContext2D, s: number, amount: number, alpha: number): void {
  for (let i = 0; i < amount; i++) {
    const v = Math.floor(Math.random() * 255);
    ctx.fillStyle = `rgba(${v},${v},${v},${alpha})`;
    ctx.fillRect(Math.random() * s, Math.random() * s, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
}

/** One 3 m × 3 m façade bay: wall pattern plus a sash window with white frame. */
function window(ctx: CanvasRenderingContext2D, s: number, frame: string): void {
  const x = s * 0.3, y = s * 0.22, w = s * 0.4, h = s * 0.52;
  ctx.fillStyle = frame;
  ctx.fillRect(x - 5, y - 5, w + 10, h + 10);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#5d7390');
  g.addColorStop(1, '#25303f');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = frame;
  ctx.fillRect(x, y + h / 2 - 3, w, 6); // sash rail
  ctx.fillRect(x + w / 2 - 2, y, 4, h);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(x - 8, y + h + 5, w + 16, 8); // sill shadow
  ctx.fillStyle = '#d8d4c8';
  ctx.fillRect(x - 8, y + h + 5, w + 16, 5); // stone sill
}

export function createTextures() {
  const tarmac = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#3c3d40';
    ctx.fillRect(0, 0, s, s);
    noise(ctx, s, 9000, 0.18);
  });
  tarmac.repeat.set(1, 1);

  const pavement = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#8f8d88';
    ctx.fillRect(0, 0, s, s);
    noise(ctx, s, 4000, 0.12);
    ctx.strokeStyle = 'rgba(60,60,60,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= s; i += s / 4) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(s, i); ctx.stroke();
    }
  });

  const grass = canvasTexture(128, (ctx, s) => {
    ctx.fillStyle = '#4c7a37';
    ctx.fillRect(0, 0, s, s);
    noise(ctx, s, 3000, 0.15);
  });

  const brick = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#d9d2c5'; // mortar
    ctx.fillRect(0, 0, s, s);
    const bh = s / 40, bw = s / 12;
    for (let r = 0; r < 40; r++) {
      for (let c = -1; c < 13; c++) {
        const tone = 120 + Math.random() * 40;
        ctx.fillStyle = `rgb(${tone + 40},${tone * 0.45},${tone * 0.35})`;
        ctx.fillRect(c * bw + (r % 2) * bw * 0.5 + 1, r * bh + 1, bw - 2, bh - 1.5);
      }
    }
    window(ctx, s, '#f4f1ea');
  });

  // Render is white so vertex colours can tint it pastel (Bristol's painted terraces).
  const render = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, s, s);
    noise(ctx, s, 3000, 0.06);
    window(ctx, s, '#fbfbf7');
  });

  const stone = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#cbbf9f'; // Bath stone
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = 'rgba(90,80,60,0.35)';
    for (let r = 0; r < 8; r++) {
      ctx.beginPath(); ctx.moveTo(0, (r * s) / 8); ctx.lineTo(s, (r * s) / 8); ctx.stroke();
      for (let c = 0; c < 4; c++) {
        const x = c * (s / 4) + (r % 2) * (s / 8);
        ctx.beginPath(); ctx.moveTo(x, (r * s) / 8); ctx.lineTo(x, ((r + 1) * s) / 8); ctx.stroke();
      }
    }
    noise(ctx, s, 3000, 0.08);
    window(ctx, s, '#efeadf');
  });

  const slate = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#3a3f47';
    ctx.fillRect(0, 0, s, s);
    const rows = 16, cols = 8;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const v = 50 + Math.random() * 25;
        ctx.fillStyle = `rgb(${v},${v + 4},${v + 12})`;
        ctx.fillRect(c * (s / cols) + (r % 2) * (s / cols / 2) + 1, r * (s / rows) + 1, s / cols - 2, s / rows - 2);
      }
    }
  });

  const flatRoof = canvasTexture(128, (ctx, s) => {
    ctx.fillStyle = '#5b5c5e';
    ctx.fillRect(0, 0, s, s);
    noise(ctx, s, 2500, 0.15);
  });

  return { tarmac, pavement, grass, brick, render, stone, slate, flatRoof };
}

export type WorldTextures = ReturnType<typeof createTextures>;
