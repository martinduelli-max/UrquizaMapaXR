import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { MAP_WIDTH, MAP_DEPTH, geoToShape } from '../geo/projection.js';
import { drawMapCanvas } from './mapTexture.js';
import { canvasTexture, rng, SERIF, spacedText } from '../util/canvas.js';
import { TYPES } from '../data/content.js';

/**
 * Mesa con el mapa. `root` se apoya en el piso; `top` es el origen de todo el
 * contenido: el centro del mapa sobre la superficie de la mesa.
 */
export class Board {
  constructor(geo, renderer) {
    this.root = new THREE.Group();
    this.root.name = 'Board';
    this.top = new THREE.Group();
    this.root.add(this.top);

    const B = CONFIG.BORDER, T = CONFIG.TRAY_DEPTH;
    this.tableW = MAP_WIDTH + 2 * B + 0.06;
    this.tableD = MAP_DEPTH + 2 * B + T + 0.06;
    this.tableZ = T / 2;                           // la bandeja corre la mesa hacia el visitante
    this.trayZ = MAP_DEPTH / 2 + B + T / 2;        // centro de la bandeja

    const wood = woodMaterial(renderer);

    // Tablero
    const slab = new THREE.Mesh(new THREE.BoxGeometry(this.tableW, 0.045, this.tableD), wood);
    slab.position.set(0, -0.0225 - 0.004, this.tableZ);
    this.top.add(slab);
    this.slab = slab;

    // Marco elevado alrededor del mapa
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x3e2716, roughness: 0.55 });
    const fw = MAP_WIDTH + 2 * B, fd = MAP_DEPTH + 2 * B, fh = 0.014;
    [[0, -(MAP_DEPTH + B) / 2, fw, B], [0, (MAP_DEPTH + B) / 2, fw, B],
     [-(MAP_WIDTH + B) / 2, 0, B, MAP_DEPTH], [(MAP_WIDTH + B) / 2, 0, B, MAP_DEPTH]].forEach(([x, z, w, d]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, fh, d), frameMat);
      m.position.set(x, fh / 2 - 0.004, z);
      this.top.add(m);
    });
    // filete dorado
    const gold = new THREE.MeshStandardMaterial({ color: 0xc8a050, metalness: 0.6, roughness: 0.35 });
    const lip = 0.006;
    [[0, -MAP_DEPTH / 2 - lip / 2, MAP_WIDTH + 2 * lip, lip], [0, MAP_DEPTH / 2 + lip / 2, MAP_WIDTH + 2 * lip, lip],
     [-MAP_WIDTH / 2 - lip / 2, 0, lip, MAP_DEPTH], [MAP_WIDTH / 2 + lip / 2, 0, lip, MAP_DEPTH]].forEach(([x, z, w, d]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, fh + 0.002, d), gold);
      m.position.set(x, (fh + 0.002) / 2 - 0.004, z);
      this.top.add(m);
    });

    // Mapa
    const canvas = drawMapCanvas(geo);
    this.mapTexture = canvasTexture(canvas, renderer);
    const mapMat = new THREE.MeshStandardMaterial({ map: this.mapTexture, roughness: 0.92 });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(MAP_WIDTH, MAP_DEPTH).rotateX(-Math.PI / 2), mapMat);
    plane.position.y = 0.0005;
    this.top.add(plane);
    this.mapPlane = plane;

    // Entre Ríos en relieve, con la misma textura arriba
    this.er = buildERRelief(geo, mapMat);
    this.top.add(this.er);

    // Bandeja
    this.tray = buildTray(this.tableW - 0.1, T - 0.03, renderer);
    this.tray.position.set(0, 0.0008, this.trayZ);
    this.top.add(this.tray);

    // Patas
    this.legs = [];
    const legMat = new THREE.MeshStandardMaterial({ color: 0x2c1b10, roughness: 0.7 });
    const lx = this.tableW / 2 - 0.07, lz0 = this.tableZ - this.tableD / 2 + 0.07, lz1 = this.tableZ + this.tableD / 2 - 0.07;
    [[-lx, lz0], [lx, lz0], [-lx, lz1], [lx, lz1]].forEach(([x, z]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.016, 1, 10), legMat);
      leg.position.set(x, 0, z);
      this.root.add(leg);
      this.legs.push(leg);
    });

    /** Superficies donde termina el rayo de los mandos. */
    this.rayTargets = [plane, this.er, slab];

    this.setTableHeight(CONFIG.TABLE_HEIGHT);
  }

  setTableHeight(h) {
    this.tableHeight = h;
    this.top.position.y = h;
    const legH = h - 0.05;
    this.legs.forEach((l) => { l.scale.y = legH; l.position.y = legH / 2; });
  }

  /** 0 = Entre Ríos al ras del mapa, 1 = relieve completo. */
  setRise(k) {
    this.er.scale.y = Math.max(0.001, k);
  }
}

function buildERRelief(geo, topMat) {
  const er = geo.regions.find((r) => r.id === 'AR-E');
  const ring = er.rings.reduce((a, b) => (b.length > a.length ? b : a));
  const pts = ring.map(([lon, lat]) => geoToShape(lon, lat));
  if (pts.length > 1 && pts[0].equals(pts[pts.length - 1])) pts.pop();
  const shape = new THREE.Shape(pts);
  const geom = new THREE.ExtrudeGeometry(shape, { depth: CONFIG.ER_HEIGHT, bevelEnabled: false, curveSegments: 1 });
  // UV planos: la tapa muestra exactamente la misma porción de la textura del mapa
  const pos = geom.attributes.position, uv = geom.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) + MAP_WIDTH / 2) / MAP_WIDTH, (pos.getY(i) + MAP_DEPTH / 2) / MAP_DEPTH);
  }
  geom.rotateX(-Math.PI / 2);
  geom.computeVertexNormals();
  const side = new THREE.MeshStandardMaterial({ color: 0xb98a4a, roughness: 0.8 });
  const mesh = new THREE.Mesh(geom, [topMat, side]);
  mesh.position.y = 0.0006;
  mesh.name = 'EntreRios';
  // contorno en el plano del tablero (x, z), para saber si un punto cae sobre el relieve
  mesh.userData.outline = pts.map((p) => [p.x, -p.y]);
  return mesh;
}

function buildTray(w, d, renderer) {
  const c = document.createElement('canvas');
  c.width = 2048; c.height = Math.round(2048 * d / w);
  const g = c.getContext('2d');
  g.fillStyle = '#2d4436'; g.fillRect(0, 0, c.width, c.height);
  const r = rng(3);
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${0.03 + r() * 0.04})`;
    g.fillRect(r() * c.width, r() * c.height, 2, 2);
  }
  g.strokeStyle = '#c8a050'; g.lineWidth = 6; g.strokeRect(14, 14, c.width - 28, c.height - 28);
  // rótulos de cada grupo de la bandeja (posiciones en metros, ver Placement.trayX)
  const groups = [['estancia', -0.385], ['saladero', -0.115], ['puerto', 0.155]];
  g.textAlign = 'center'; g.textBaseline = 'bottom';
  groups.forEach(([type, xm]) => {
    const x = (xm / w + 0.5) * c.width;
    g.font = `bold 44px ${SERIF}`;
    g.fillStyle = TYPES[type].color === '#2c5f8f' ? '#8fb8e0' : TYPES[type].color === '#a4442b' ? '#e79a7f' : '#a9d27e';
    spacedText(g, TYPES[type].plural.toUpperCase(), x, c.height - 26, 8);
  });
  g.font = `italic 40px ${SERIF}`; g.fillStyle = '#e8d9b0';
  g.fillText('Guía', ((0.42) / w + 0.5) * c.width, c.height - 26);
  const tex = canvasTexture(c, renderer);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }));
  return m;
}

function woodMaterial(renderer) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#5a3920'; g.fillRect(0, 0, 512, 512);
  const r = rng(11);
  for (let i = 0; i < 160; i++) {
    const y = r() * 512, a = 0.05 + r() * 0.12;
    g.strokeStyle = r() < 0.5 ? `rgba(30,15,5,${a})` : `rgba(140,90,50,${a})`;
    g.lineWidth = 1 + r() * 4;
    g.beginPath(); g.moveTo(0, y);
    for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 4 * r());
    g.stroke();
  }
  const tex = canvasTexture(c, renderer);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, color: 0xffffff });
}
