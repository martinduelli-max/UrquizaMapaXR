import * as THREE from 'three';
import { TYPES } from '../data/content.js';

/**
 * Modelos de las piezas, hechos con primitivas (sin archivos externos).
 * Cada pieza es una ficha redonda de 3 cm de radio con su maqueta encima.
 */
const M = {};
function mat(key, color, opts = {}) {
  if (!M[key]) M[key] = new THREE.MeshStandardMaterial({ color, roughness: 0.75, flatShading: true, ...opts });
  return M[key];
}

/** Prisma triangular (techo a dos aguas) de largo `len` sobre el eje X. */
function roof(w, h, len, material) {
  const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false });
  g.translate(0, 0, -len / 2);
  g.rotateY(Math.PI / 2);
  return new THREE.Mesh(g, material);
}

function box(w, h, d, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y + h / 2, z);
  return m;
}

function cyl(rt, rb, h, material, x = 0, y = 0, z = 0, seg = 10) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material);
  m.position.set(x, y + h / 2, z);
  return m;
}

export const BASE_H = 0.008;
export const BASE_R = 0.03;

function base(type) {
  const g = new THREE.Group();
  const rim = cyl(BASE_R, BASE_R + 0.002, BASE_H, mat('rim-' + type, TYPES[type].color, { flatShading: false, roughness: 0.5 }), 0, 0, 0, 40);
  const cap = cyl(BASE_R - 0.004, BASE_R - 0.004, 0.0015, mat('cap', 0xeadcbc, { flatShading: false }), 0, BASE_H - 0.0005, 0, 40);
  g.add(rim, cap);
  return g;
}

function estancia() {
  const g = new THREE.Group();
  const y = BASE_H;
  const walls = mat('cal', 0xf1ebdd), tile = mat('teja', 0xa5442f), wood = mat('madera', 0x6b4a33);
  g.add(box(0.03, 0.014, 0.016, walls, -0.004, y, 0.002));
  const r = roof(0.021, 0.009, 0.033, tile); r.position.set(-0.004, y + 0.014, 0.002); g.add(r);
  g.add(box(0.004, 0.008, 0.001, wood, -0.004, y, 0.0105));                 // puerta
  // ombú
  g.add(cyl(0.0025, 0.0035, 0.016, wood, 0.017, y, -0.012, 6));
  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.0115, 0), mat('hoja', 0x4f7d32));
  crown.position.set(0.017, y + 0.022, -0.012); g.add(crown);
  // vacas
  const cow = mat('vaca', 0x3a2a20), cowW = mat('vacaB', 0xe8e0d0);
  [[0.014, 0.016, 0.4, cow], [0.003, 0.02, -0.6, cowW]].forEach(([x, z, rot, m]) => {
    const c = new THREE.Group();
    c.add(box(0.011, 0.006, 0.006, m, 0, 0.003, 0));
    c.add(box(0.004, 0.004, 0.004, m, 0.0065, 0.006, 0));
    [[-0.004, -0.002], [-0.004, 0.002], [0.004, -0.002], [0.004, 0.002]].forEach(([lx, lz]) => c.add(box(0.0015, 0.003, 0.0015, m, lx, 0, lz)));
    c.position.set(x, y, z); c.rotation.y = rot; g.add(c);
  });
  // alambrado
  for (let i = 0; i < 5; i++) {
    const a = -0.6 + i * 0.35;
    g.add(box(0.0015, 0.007, 0.0015, wood, Math.cos(a) * 0.024 - 0.006, y, Math.sin(a) * 0.024 - 0.006));
  }
  return g;
}

function saladero() {
  const g = new THREE.Group();
  const y = BASE_H;
  const adobe = mat('adobe', 0xcdb896), dark = mat('techoOsc', 0x5e4130), brick = mat('ladrillo', 0x8a3b2a), barrel = mat('barril', 0x7a5232);
  g.add(box(0.036, 0.013, 0.019, adobe, -0.002, y, 0.002));
  const r = roof(0.024, 0.008, 0.039, dark); r.position.set(-0.002, y + 0.013, 0.002); g.add(r);
  g.add(cyl(0.0035, 0.0042, 0.038, brick, 0.012, y, -0.01, 8));             // chimenea
  [[-0.015, 0.018], [-0.006, 0.02], [0.004, 0.019]].forEach(([x, z]) => {
    g.add(cyl(0.0042, 0.0042, 0.008, barrel, x, y, z, 8));
  });
  // humo (se anima en Placement)
  const smoke = new THREE.Group();
  smoke.name = 'smoke';
  const sm = new THREE.MeshStandardMaterial({ color: 0xd8d2c8, transparent: true, opacity: 0.6, roughness: 1, depthWrite: false });
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.004 + i * 0.0015, 0), sm.clone());
    p.userData.phase = i / 3;
    smoke.add(p);
  }
  smoke.position.set(0.012, y + 0.038, -0.01);
  g.add(smoke);
  return g;
}

/** Barco de vela (también lo usan las rutas). Mide ~3,6 cm de eslora con escala 1. */
export function makeBoat(scale = 1) {
  const g = new THREE.Group();
  const hullMat = mat('casco', 0x5b3a22), sail = mat('vela', 0xf4efe2, { side: THREE.DoubleSide, flatShading: false });
  const profile = new THREE.Shape([
    new THREE.Vector2(-0.016, 0.004), new THREE.Vector2(0.014, 0.004), new THREE.Vector2(0.02, 0.009),
    new THREE.Vector2(-0.018, 0.009)
  ]);
  const hg = new THREE.ExtrudeGeometry(profile, { depth: 0.01, bevelEnabled: false });
  hg.translate(0, -0.004, -0.005);
  const hull = new THREE.Mesh(hg, hullMat);
  g.add(hull);
  g.add(cyl(0.0008, 0.001, 0.03, mat('mastil', 0x3a2618), 0, 0.005, 0, 5));
  const s1 = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([
    new THREE.Vector2(0.001, 0.008), new THREE.Vector2(0.001, 0.033), new THREE.Vector2(0.016, 0.009)])), sail);
  const s2 = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([
    new THREE.Vector2(-0.001, 0.011), new THREE.Vector2(-0.001, 0.03), new THREE.Vector2(-0.012, 0.011)])), sail);
  g.add(s1, s2);
  g.scale.setScalar(scale);
  return g;
}

function puerto() {
  const g = new THREE.Group();
  const y = BASE_H;
  const water = new THREE.Mesh(new THREE.CircleGeometry(BASE_R - 0.004, 32, Math.PI * 0.05, Math.PI * 0.9).rotateX(-Math.PI / 2),
    mat('agua', 0x6f9bab, { flatShading: false, roughness: 0.3 }));
  water.position.y = y + 0.0012;
  g.add(water);
  const plank = mat('tabla', 0x8a6340);
  g.add(box(0.05, 0.003, 0.011, plank, 0, y + 0.004, -0.004));               // muelle
  [-0.02, -0.007, 0.007, 0.02].forEach((x) => g.add(cyl(0.0012, 0.0012, 0.006, plank, x, y, 0.001, 5)));
  g.add(box(0.006, 0.006, 0.006, mat('caja', 0xb08850), -0.014, y + 0.007, -0.007));
  g.add(box(0.005, 0.005, 0.005, mat('caja2', 0x9c7444), -0.007, y + 0.007, -0.006));
  const b = makeBoat(0.95); b.position.set(0.002, y + 0.0045, 0.014); b.rotation.y = 0.15; g.add(b);
  return g;
}

const BUILDERS = { estancia, saladero, puerto };

/** Pieza completa: ficha + maqueta. */
export function makePiece(type) {
  const g = new THREE.Group();
  g.add(base(type));
  const model = BUILDERS[type]();
  g.add(model);
  g.userData.smoke = model.getObjectByName('smoke') || null;
  return g;
}

/** Aduana de Buenos Aires (edificio con columnas). */
export function makeAduana() {
  const g = new THREE.Group();
  const stone = mat('piedra', 0xdcd2bf), dark = mat('piedraOsc', 0x9c8f78);
  g.add(box(0.05, 0.004, 0.032, dark, 0, 0, 0));
  g.add(box(0.044, 0.016, 0.022, stone, 0, 0.004, -0.003));
  for (let i = 0; i < 6; i++) g.add(cyl(0.0016, 0.0016, 0.016, stone, -0.019 + i * 0.0076, 0.004, 0.011, 6));
  g.add(box(0.048, 0.003, 0.03, stone, 0, 0.02, 0));
  const r = roof(0.032, 0.008, 0.048, mat('frontis', 0xcfc3aa)); r.position.set(0, 0.023, 0); r.rotation.y = Math.PI / 2;
  g.add(r);
  g.add(cyl(0.0006, 0.0006, 0.02, mat('asta', 0x333333), 0, 0.031, 0, 4));
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.012, 0.007), mat('bandera', 0xb3261e, { side: THREE.DoubleSide }));
  flag.position.set(0.0062, 0.0475, 0); g.add(flag);
  return g;
}

export function makeCoin() {
  return new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.0024, 18),
    mat('oro', 0xf0c24a, { metalness: 0.25, roughness: 0.35, emissive: 0x6a4a08, flatShading: false }));
}

/** Ícono plano del tipo de pieza, para las marcas del mapa. */
export function iconCanvas(type) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#fffaf0'; g.strokeStyle = '#fffaf0'; g.lineWidth = 8; g.lineJoin = 'round'; g.lineCap = 'round';
  if (type === 'estancia') {
    g.beginPath(); g.moveTo(24, 64); g.lineTo(64, 30); g.lineTo(104, 64); g.closePath(); g.fill();
    g.fillRect(34, 62, 60, 38);
  } else if (type === 'saladero') {
    g.fillRect(20, 62, 70, 36);
    g.beginPath(); g.moveTo(16, 64); g.lineTo(55, 40); g.lineTo(94, 64); g.closePath(); g.fill();
    g.fillRect(84, 24, 14, 74);
  } else {
    g.beginPath(); g.arc(64, 34, 10, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(64, 44); g.lineTo(64, 104); g.stroke();
    g.beginPath(); g.moveTo(44, 62); g.lineTo(84, 62); g.stroke();
    g.beginPath(); g.arc(64, 74, 32, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
  }
  return c;
}
