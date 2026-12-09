import * as THREE from 'three';

export const SERIF = 'Georgia, "Noto Serif", "Droid Serif", "Times New Roman", serif';
export const SANS = '"Segoe UI", Roboto, "Noto Sans", Arial, sans-serif';

/** Texto con espaciado entre letras (sin depender de ctx.letterSpacing). */
export function spacedText(g, text, x, y, spacing = 0, stroke = false) {
  if (!spacing) {
    if (stroke) g.strokeText(text, x, y); else g.fillText(text, x, y);
    return;
  }
  const chars = [...text];
  const widths = chars.map((ch) => g.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (chars.length - 1);
  const align = g.textAlign;
  let cx = align === 'center' ? x - total / 2 : (align === 'right' || align === 'end') ? x - total : x;
  g.textAlign = 'left';
  chars.forEach((ch, i) => {
    if (stroke) g.strokeText(ch, cx, y); else g.fillText(ch, cx, y);
    cx += widths[i] + spacing;
  });
  g.textAlign = align;
}

/** Corta un texto en renglones que entren en `maxW`. */
export function wrapLines(g, text, maxW) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (g.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export function canvasTexture(canvas, renderer) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer ? renderer.capabilities.getMaxAnisotropy() : 4;
  return tex;
}

/**
 * Rótulo flotante (sprite) con fondo de pergamino. `height` = alto en metros.
 */
export function makeLabel(text, { height = 0.026, color = '#3b2a1c', accent = '#7c2f1f', sub = '' } = {}) {
  const fs = 56, subFs = 38, padX = 34, padY = 20;
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  g.font = `bold ${fs}px ${SERIF}`;
  let w = g.measureText(text).width;
  if (sub) { g.font = `italic ${subFs}px ${SERIF}`; w = Math.max(w, g.measureText(sub).width); }
  c.width = Math.ceil(w + padX * 2);
  c.height = Math.ceil(fs + padY * 2 + (sub ? subFs + 8 : 0));
  g.fillStyle = 'rgba(247,238,214,0.94)';
  roundRect(g, 3, 3, c.width - 6, c.height - 6, 22); g.fill();
  g.lineWidth = 5; g.strokeStyle = accent; g.stroke();
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'top';
  g.font = `bold ${fs}px ${SERIF}`;
  g.fillText(text, c.width / 2, padY + 2);
  if (sub) {
    g.font = `italic ${subFs}px ${SERIF}`; g.fillStyle = accent;
    g.fillText(sub, c.width / 2, padY + fs + 8);
  }
  const tex = canvasTexture(c);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const s = new THREE.Sprite(mat);
  s.scale.set(height * c.width / c.height, height, 1);
  s.center.set(0.5, 0);
  s.renderOrder = 10;
  return s;
}

/** Textura de gradiente radial para sombras de contacto y brillos. */
export function radialTexture(inner = 'rgba(0,0,0,0.55)', outer = 'rgba(0,0,0,0)') {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, inner); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function rng(seed = 7) {
  let s = seed % 2147483647; if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
