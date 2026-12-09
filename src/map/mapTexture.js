import { CONFIG } from '../config.js';
import { geoToCanvas, MAP_WIDTH, MAP_DEPTH } from '../geo/projection.js';
import { MAP_LABELS, CITIES, RIVER_TAILS } from '../data/content.js';
import { SERIF, spacedText, rng } from '../util/canvas.js';

/**
 * Pinta el mapa "de época" en un lienzo: agua con rayado de grabado, costas
 * con ondas, tierra de pergamino, Entre Ríos resaltada, ríos, ciudades,
 * rótulos, rosa de los vientos, escala y marco con graduación.
 */
const INK = '#4a3626';
const WATER = '#a7c1bd';
const LAND = '#eadfc4';
const FOREIGN = '#e0d6bd';
const ER_FILL = '#f0d79c';

export function drawMapCanvas(geo, W = CONFIG.TEX_WIDTH) {
  const H = Math.round(W * MAP_DEPTH / MAP_WIDTH);
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const S = W / 2048;
  const P = (lon, lat) => geoToCanvas(lon, lat, W, H);
  const rand = rng(1851);

  const ringPath = (ring) => {
    g.beginPath();
    ring.forEach(([lon, lat], i) => { const [x, y] = P(lon, lat); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
    g.closePath();
  };
  const linePath = (pts) => {
    g.beginPath();
    pts.forEach(([lon, lat], i) => { const [x, y] = P(lon, lat); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
  };

  const er = geo.regions.find((r) => r.id === 'AR-E');
  const others = geo.regions.filter((r) => r.id !== 'AR-E');
  const all = geo.regions;

  // 1 · Agua con rayado horizontal de grabado
  const wg = g.createLinearGradient(0, 0, W, H);
  wg.addColorStop(0, '#b3cbc6'); wg.addColorStop(1, '#98b5b3');
  g.fillStyle = wg; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(55,90,100,0.10)'; g.lineWidth = 1.3 * S;
  for (let y = 0; y < H; y += 9 * S) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }

  // 2 · Ondas de costa (se pintan antes de la tierra: quedan sólo del lado del agua)
  g.lineJoin = 'round';
  [[44, 0.07], [30, 0.10], [18, 0.14], [8, 0.22]].forEach(([w, a]) => {
    g.strokeStyle = `rgba(52,88,98,${a})`; g.lineWidth = w * S;
    all.forEach((r) => r.rings.forEach((ring) => { ringPath(ring); g.stroke(); }));
  });

  // 3 · Tierra
  others.forEach((r) => {
    const fill = r.country === 'Argentina' ? LAND : FOREIGN;
    g.fillStyle = fill; g.strokeStyle = fill; g.lineWidth = 2.5 * S;
    r.rings.forEach((ring) => { ringPath(ring); g.fill(); g.stroke(); });
  });

  // 5 · Límites provinciales punteados (Argentina) y frontera con Uruguay/Brasil
  g.setLineDash([12 * S, 7 * S]); g.lineWidth = 2.2 * S; g.strokeStyle = 'rgba(74,54,38,0.55)';
  others.filter((r) => r.country === 'Argentina' && r.id !== 'AR-C')
    .forEach((r) => r.rings.forEach((ring) => { ringPath(ring); g.stroke(); }));
  g.setLineDash([]);

  // 6 · Entre Ríos: relleno cálido, sombreado interior y borde
  er.rings.forEach((ring) => {
    g.save();
    ringPath(ring); g.fillStyle = ER_FILL; g.fill();
    g.clip();
    g.strokeStyle = 'rgba(150,80,30,0.20)'; g.lineWidth = 60 * S; ringPath(ring); g.stroke();
    g.strokeStyle = 'rgba(150,80,30,0.18)'; g.lineWidth = 22 * S; ringPath(ring); g.stroke();
    g.restore();
    g.strokeStyle = '#7c2f1f'; g.lineWidth = 4.5 * S; ringPath(ring); g.stroke();
  });

  // 6b · Ríos (encima de Entre Ríos: el cauce del Paraná y el delta caen dentro de la provincia)
  const rivers = geo.rivers.map((rv) => rv.line);
  rivers.push(RIVER_TAILS.uruguay.slice());
  rivers.push([[-58.4469, -34.007], ...RIVER_TAILS.parana]);
  const strokeRivers = (w, col) => {
    g.strokeStyle = col; g.lineWidth = w * S; g.lineCap = 'round';
    rivers.forEach((ln) => { linePath(ln); g.stroke(); });
  };
  strokeRivers(13, 'rgba(70,112,128,0.55)');
  strokeRivers(7, '#8db4bf');
  strokeRivers(2.5, '#b9d3da');

  // 7 · Textura de papel (motas claras y oscuras)
  for (let i = 0; i < 26000; i++) {
    const x = rand() * W, y = rand() * H, r = (0.6 + rand() * 1.8) * S;
    g.fillStyle = rand() < 0.5 ? `rgba(90,60,30,${0.025 + rand() * 0.05})` : `rgba(255,250,235,${0.03 + rand() * 0.06})`;
    g.fillRect(x, y, r, r);
  }

  // 8 · Ciudades
  const halo = (draw) => { g.save(); g.strokeStyle = 'rgba(244,236,214,0.9)'; g.lineWidth = 7 * S; g.lineJoin = 'round'; draw(true); g.restore(); draw(false); };
  CITIES.forEach((ci) => {
    const [x, y] = P(ci.lon, ci.lat);
    const r = (ci.big ? 11 : 6) * S;
    g.fillStyle = ci.foreign ? 'rgba(74,54,38,0.7)' : INK;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(244,236,214,0.95)'; g.lineWidth = 2.2 * S; g.stroke();
    if (ci.big) { g.strokeStyle = INK; g.lineWidth = 2.5 * S; g.beginPath(); g.arc(x, y, r + 7 * S, 0, Math.PI * 2); g.stroke(); }
    if (ci.label === false) return;
    const fs = (ci.big ? 40 : ci.foreign ? 24 : 28) * S;
    g.font = `${ci.big ? 'bold ' : ''}${fs}px ${SERIF}`;
    g.textBaseline = 'middle';
    const right = ci.align === 'right';
    g.textAlign = right ? 'right' : 'left';
    const tx = x + (right ? -1 : 1) * (r + 9 * S);
    const ty = y + (ci.dy || 0) * S;
    g.fillStyle = ci.foreign ? 'rgba(74,54,38,0.75)' : INK;
    halo((st) => st ? g.strokeText(ci.n, tx, ty) : g.fillText(ci.n, tx, ty));
  });

  // 9 · Rótulos de regiones y ríos
  MAP_LABELS.forEach((L) => {
    const [x, y] = P(L.lon, L.lat);
    g.save();
    g.translate(x, y);
    if (L.rot) g.rotate(L.rot * Math.PI / 180);
    g.font = `${L.italic ? 'italic ' : ''}${L.bold ? 'bold ' : ''}${L.size * S}px ${SERIF}`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (!L.water) {
      g.strokeStyle = 'rgba(244,236,214,0.85)'; g.lineWidth = 8 * S; g.lineJoin = 'round';
      spacedText(g, L.t, 0, 0, (L.spacing || 0) * S, true);
    }
    g.fillStyle = L.color || (L.water ? '#2d5a6c' : 'rgba(74,54,38,0.82)');
    spacedText(g, L.t, 0, 0, (L.spacing || 0) * S);
    g.restore();
  });

  // 10 · Rosa de los vientos (en el Río de la Plata)
  drawCompass(g, ...P(-57.05, -34.30), 70 * S, S);

  // 11 · Cartela y escala (abajo a la izquierda, sobre Buenos Aires)
  drawCartouche(g, ...P(-60.70, -34.62), S, P);

  // 12 · Marco con graduación cada medio grado
  drawNeatline(g, W, H, S, P);

  // 13 · Viñeta
  const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  vg.addColorStop(0, 'rgba(80,50,20,0)'); vg.addColorStop(1, 'rgba(80,50,20,0.22)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);

  return c;
}

function drawCompass(g, x, y, R, S) {
  g.save(); g.translate(x, y);
  g.strokeStyle = 'rgba(74,54,38,0.8)'; g.lineWidth = 2 * S;
  g.beginPath(); g.arc(0, 0, R * 0.78, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(0, 0, R * 0.70, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, long = i % 2 === 0, r = long ? R : R * 0.55;
    g.save(); g.rotate(a);
    g.beginPath(); g.moveTo(0, -r); g.lineTo(R * 0.11, 0); g.lineTo(0, 0); g.closePath();
    g.fillStyle = long ? '#4a3626' : '#8a6a4a'; g.fill();
    g.beginPath(); g.moveTo(0, -r); g.lineTo(-R * 0.11, 0); g.lineTo(0, 0); g.closePath();
    g.fillStyle = long ? '#c9a868' : '#e5d2a8'; g.fill();
    g.restore();
  }
  g.fillStyle = '#7c2f1f';
  g.font = `bold ${30 * S}px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'bottom';
  g.fillText('N', 0, -R - 4 * S);
  g.restore();
}

function drawCartouche(g, x, y, S, P) {
  const w = 330 * S, h = 150 * S;
  g.save(); g.translate(x, y);
  g.fillStyle = 'rgba(247,238,214,0.92)';
  g.fillRect(-w / 2, -h / 2, w, h);
  g.strokeStyle = '#4a3626'; g.lineWidth = 3 * S; g.strokeRect(-w / 2, -h / 2, w, h);
  g.lineWidth = 1.2 * S; g.strokeRect(-w / 2 + 8 * S, -h / 2 + 8 * S, w - 16 * S, h - 16 * S);
  g.fillStyle = '#7c2f1f'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `bold ${36 * S}px ${SERIF}`;
  spacedText(g, 'ENTRE RÍOS', 0, -32 * S, 6 * S);
  g.fillStyle = '#4a3626';
  g.font = `italic ${28 * S}px ${SERIF}`;
  g.fillText('y el Litoral · 1851', 0, 6 * S);
  // escala: 50 km ≈ 0,45° de latitud
  const [, y0] = P(0, -34); const [, y1] = P(0, -34.45);
  const len = Math.abs(y1 - y0);
  const sx = -len / 2, sy = 44 * S;
  for (let i = 0; i < 5; i++) {
    g.fillStyle = i % 2 ? '#f7eed6' : '#4a3626';
    g.fillRect(sx + i * len / 5, sy - 5 * S, len / 5, 10 * S);
  }
  g.strokeStyle = '#4a3626'; g.lineWidth = 1.5 * S; g.strokeRect(sx, sy - 5 * S, len, 10 * S);
  g.font = `${18 * S}px ${SERIF}`; g.textBaseline = 'top';
  g.fillText('0', sx, sy + 8 * S); g.fillText('50 km', sx + len, sy + 8 * S);
  g.restore();
}

function drawNeatline(g, W, H, S, P) {
  const o = 14 * S, i2 = 34 * S;
  g.strokeStyle = '#3b2a1c';
  g.lineWidth = 7 * S; g.strokeRect(o, o, W - 2 * o, H - 2 * o);
  g.lineWidth = 1.6 * S; g.strokeRect(i2, i2, W - 2 * i2, H - 2 * i2);
  // banda graduada entre los dos marcos
  g.fillStyle = 'rgba(247,238,214,0.9)';
  g.fillRect(o + 3.5 * S, o + 3.5 * S, W - 2 * o - 7 * S, i2 - o - 4 * S);
  g.fillRect(o + 3.5 * S, H - i2 + 0.5 * S, W - 2 * o - 7 * S, i2 - o - 4 * S);
  g.fillRect(o + 3.5 * S, o + 3.5 * S, i2 - o - 4 * S, H - 2 * o - 7 * S);
  g.fillRect(W - i2 + 0.5 * S, o + 3.5 * S, i2 - o - 4 * S, H - 2 * o - 7 * S);
  g.fillStyle = '#3b2a1c';
  g.font = `${17 * S}px ${SERIF}`; g.textBaseline = 'middle';
  for (let lon = -61; lon <= -57; lon += 0.5) {
    const [x] = P(lon, 0);
    g.fillRect(x - 1 * S, o, 2 * S, i2 - o);
    g.fillRect(x - 1 * S, H - i2, 2 * S, i2 - o);
    if (Number.isInteger(lon)) { g.textAlign = 'left'; g.fillText(`${-lon}° O`, x + 5 * S, (o + i2) / 2 + 1 * S); }
  }
  for (let lat = -34.5; lat <= -30; lat += 0.5) {
    const [, y] = P(0, lat);
    g.fillRect(o, y - 1 * S, i2 - o, 2 * S);
    g.fillRect(W - i2, y - 1 * S, i2 - o, 2 * S);
    if (Number.isInteger(lat)) {
      g.save(); g.translate((o + i2) / 2, y - 6 * S); g.rotate(-Math.PI / 2);
      g.textAlign = 'left'; g.fillText(`${-lat}° S`, 0, 1 * S); g.restore();
    }
  }
}
