import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { SLOTS, TRAY, TYPES } from '../data/content.js';
import { geoToLocal } from '../geo/projection.js';
import { makePiece, iconCanvas, BASE_R } from './models.js';
import { makeLabel, radialTexture, canvasTexture } from '../util/canvas.js';

/** Posiciones x de la bandeja (m), agrupadas por tipo. Coinciden con los rótulos de Board. */
const TRAY_X = [-0.44, -0.33, -0.17, -0.06, 0.10, 0.21];
const SLOT_Y = CONFIG.ER_HEIGHT + 0.0008;

export const ease = {
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outBack: (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
};
const clamp01 = (x) => Math.min(1, Math.max(0, x));

/**
 * Piezas, marcas y la lógica de colocación. No sabe nada de mandos ni mouse:
 * la entrada llama a grab / moveHeld / release con posiciones del tablero.
 */
export class Placement {
  constructor(board, sfx) {
    this.board = board;
    this.top = board.top;
    this.sfx = sfx;
    this.pieces = [];
    this.slots = [];
    this.hovered = new Set();
    this.time = 0;
    this.appearSlots = 1;
    this.appearPieces = 1;
    this.locked = false;           // durante el recorrido no se mueven piezas

    /** Callbacks que completa la experiencia. */
    this.onGrab = null;
    this.onPlaced = null;
    this.onWrong = null;

    this._erPoly = this._erPolygon();
    this._shadowTex = radialTexture('rgba(20,10,0,0.6)', 'rgba(20,10,0,0)');
    this._icons = {};
    this._buildSlots();
    this._buildPieces();
    this._buildDropIndicator();
  }

  get total() { return this.slots.length; }
  get placedCount() { return this.slots.filter((s) => s.piece && s.piece.state === 'placed').length; }

  /** Proxies de las piezas que se pueden agarrar (para el raycast). */
  pickables() {
    if (this.locked) return [];
    return this.pieces.filter((p) => p.state === 'tray' || p.state === 'returning').map((p) => p.proxy);
  }

  hover(piece) { if (piece) this.hovered.add(piece); }

  grab(piece) {
    if (this.locked || !(piece.state === 'tray' || piece.state === 'returning')) return false;
    piece.tween = null;
    piece.state = 'held';
    piece.target.copy(piece.group.position);
    this.sfx?.pick();
    this.onGrab?.(piece);
    return true;
  }

  /** Posición deseada de una pieza agarrada, en coordenadas del tablero. */
  moveHeld(piece, local) {
    if (piece.state !== 'held') return;
    const floor = this._surfaceY(local.x, local.z) + 0.004;
    piece.target.set(local.x, Math.max(local.y, floor), local.z);
  }

  release(piece) {
    if (piece.state !== 'held') return;
    // se usa el punto donde está la mano: la pieza visible la sigue con un leve retraso
    piece.group.position.copy(piece.target);
    const p = piece.target;
    const { match, matchD, other, otherD } = this._nearestSlots(piece.type, p);
    if (match && matchD < CONFIG.SNAP_RADIUS) {
      this._snap(piece, match);
    } else {
      if (other && otherD < CONFIG.SNAP_RADIUS * 0.85) {
        other.flash = 1;
        this.sfx?.wrong();
        this.onWrong?.(piece, other);
      }
      this._return(piece);
    }
  }

  /** Coloca solas las piezas que falten (botón del guía). */
  autoComplete(stagger = 0.3) {
    let delay = 0;
    for (const piece of this.pieces) {
      if (piece.state === 'held') this._return(piece);
      if (!(piece.state === 'tray' || piece.state === 'returning')) continue;
      const slot = this.slots.find((s) => !s.piece && s.def.type === piece.type);
      if (!slot) continue;
      this._snap(piece, slot, delay, 0.55);
      delay += stagger;
    }
  }

  reset() {
    for (const piece of this.pieces) {
      piece.state = 'tray';
      piece.tween = null;
      piece.slot = null;
      piece.group.position.copy(piece.home);
      piece.group.rotation.set(0, 0, 0);
      piece.target.copy(piece.home);
    }
    for (const s of this.slots) {
      s.piece = null;
      s.flash = 0; s.burst = 0;
      s.labelTarget = 0; s.label.material.opacity = 0; s.label.visible = false;
    }
    this.locked = false;
  }

  update(dt, camera) {
    this.time += dt;
    const t = this.time;
    const heldTypes = new Set(this.pieces.filter((p) => p.state === 'held').map((p) => p.type));

    // --- Piezas ---------------------------------------------------------------
    this.pieces.forEach((piece, i) => {
      const g = piece.group;
      if (piece.tween) this._stepTween(piece, dt);
      else if (piece.state === 'held') {
        const before = _v.copy(g.position);
        g.position.lerp(piece.target, 1 - Math.exp(-dt * 28));
        piece.vel.subVectors(g.position, before).divideScalar(Math.max(dt, 1e-3));
      }
      // inclinación con la velocidad mientras se lleva
      const tiltX = piece.state === 'held' ? THREE.MathUtils.clamp(piece.vel.z * 0.6, -0.35, 0.35) : 0;
      const tiltZ = piece.state === 'held' ? THREE.MathUtils.clamp(-piece.vel.x * 0.6, -0.35, 0.35) : 0;
      g.rotation.x += (tiltX - g.rotation.x) * Math.min(1, dt * 10);
      g.rotation.z += (tiltZ - g.rotation.z) * Math.min(1, dt * 10);

      // aparición en la bandeja
      const k = ease.outBack(clamp01(this.appearPieces * 1.6 - i * 0.1));
      g.scale.setScalar(Math.max(0.0001, k));
      g.visible = k > 0.001;

      // anillo de "se puede agarrar"
      const hov = this.hovered.has(piece) && (piece.state === 'tray' || piece.state === 'returning');
      piece.hover += ((hov ? 1 : 0) - piece.hover) * Math.min(1, dt * 14);
      piece.hoverRing.visible = piece.hover > 0.02 || piece.state === 'held';
      piece.hoverRing.material.opacity = piece.state === 'held' ? 0.95 : piece.hover * 0.95;
      piece.hoverRing.scale.setScalar(1 + 0.08 * Math.sin(t * 8) * piece.hover);

      // sombra de contacto
      const sy = this._surfaceY(g.position.x, g.position.z);
      const h = Math.max(0, g.position.y - sy);
      piece.shadow.position.set(g.position.x, sy + 0.0009, g.position.z);
      piece.shadow.material.opacity = 0.55 * clamp01(1 - h / 0.35) * (g.visible ? k : 0);
      piece.shadow.scale.setScalar(1 + h * 2.5);

      // humo de los saladeros
      const smoke = g.userData.smoke;
      if (smoke) smoke.children.forEach((s) => {
        const ph = (t * 0.33 + s.userData.phase) % 1;
        s.position.set(Math.sin(ph * 4 + s.userData.phase * 6) * 0.003, ph * 0.03, 0);
        s.scale.setScalar(0.6 + ph * 1.4);
        s.material.opacity = 0.55 * (1 - ph);
      });
    });
    this.hovered.clear();

    // --- Marcas ---------------------------------------------------------------
    for (const s of this.slots) {
      const type = s.def.type;
      const free = !s.piece;
      const hinted = free && heldTypes.has(type);
      const dimmed = free && heldTypes.size > 0 && !heldTypes.has(type);
      s.glow += ((hinted ? 1 : 0) - s.glow) * Math.min(1, dt * 8);
      s.flash = Math.max(0, s.flash - dt * 1.6);
      const ap = clamp01(this.appearSlots);
      s.group.visible = ap > 0.001;
      s.group.scale.setScalar(0.2 + 0.8 * ease.outBack(ap));
      const pulse = 0.5 + 0.5 * Math.sin(t * 6);
      s.fill.material.opacity = free ? (dimmed ? 0.1 : 0.28 + s.glow * 0.3 * pulse) * ap : 0;
      s.icon.material.opacity = free ? (dimmed ? 0.35 : 0.9) * ap : 0;
      s.ring.material.opacity = (free ? (dimmed ? 0.35 : 0.95) : 0.85) * ap;
      s.ring.material.color.copy(s.flash > 0 ? _red.clone().lerp(s.color, 1 - s.flash) : free ? s.color : _gold);
      s.ring.scale.setScalar(free ? 1 + s.glow * 0.12 * pulse : 1.05);
      // halo que se expande: invita (pista) o festeja (encastre)
      if (s.burst > 0) {
        s.burst = Math.max(0, s.burst - dt * 1.4);
        const b = 1 - s.burst;
        s.halo.scale.setScalar(1 + b * 2.2);
        s.halo.material.opacity = s.burst * 0.9;
        s.halo.material.color.copy(_gold);
      } else if (hinted) {
        const b = (t * 1.2) % 1;
        s.halo.scale.setScalar(1 + b * 0.9);
        s.halo.material.opacity = (1 - b) * 0.8 * s.glow;
        s.halo.material.color.copy(s.color);
      } else s.halo.material.opacity = 0;

      // rótulo: fijo si hay pieza, tenue si es pista
      const target = s.piece && s.piece.state === 'placed' ? 1 : hinted ? 0.85 : 0;
      s.label.material.opacity += (target - s.label.material.opacity) * Math.min(1, dt * 6);
      s.label.visible = s.label.material.opacity > 0.02;
      s.label.position.y = s.piece ? 0.075 : 0.035;
      // durante el recorrido los rótulos se achican para dejar ver las flechas
      const ls = this.locked ? 0.72 : 1;
      s.labelScale += (ls - s.labelScale) * Math.min(1, dt * 3);
      s.label.scale.set(s.labelBase.x * s.labelScale, s.labelBase.y * s.labelScale, 1);
    }

    // --- Indicador de caída ---------------------------------------------------
    const held = this.pieces.find((p) => p.state === 'held');
    if (held) {
      const p = held.target;
      const { match, matchD } = this._nearestSlots(held.type, p);
      const snap = match && matchD < CONFIG.SNAP_RADIUS;
      const tx = snap ? match.pos.x : p.x, tz = snap ? match.pos.z : p.z;
      const ty = snap ? SLOT_Y : this._surfaceY(p.x, p.z);
      this.dropRing.visible = true;
      this.dropRing.position.set(tx, ty + 0.0016, tz);
      this.dropRing.material.color.set(snap ? TYPES[held.type].color : '#fff6dc');
      this.dropRing.scale.setScalar(snap ? 1.15 + 0.08 * Math.sin(t * 10) : 0.8);
      const arr = this.dropLine.geometry.attributes.position.array;
      arr[0] = p.x; arr[1] = p.y; arr[2] = p.z; arr[3] = tx; arr[4] = ty + 0.002; arr[5] = tz;
      this.dropLine.geometry.attributes.position.needsUpdate = true;
      this.dropLine.visible = true;
    } else {
      this.dropRing.visible = false;
      this.dropLine.visible = false;
    }
  }

  // ---------------------------------------------------------------------------

  _buildSlots() {
    for (const def of SLOTS) {
      const color = new THREE.Color(TYPES[def.type].color);
      const pos = geoToLocal(def.lon, def.lat, SLOT_Y);
      const group = new THREE.Group();
      group.position.copy(pos);
      this.top.add(group);
      const basic = (opts) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, ...opts });
      const fill = new THREE.Mesh(new THREE.CircleGeometry(BASE_R + 0.002, 40).rotateX(-Math.PI / 2), basic({ color }));
      const ring = new THREE.Mesh(new THREE.RingGeometry(BASE_R + 0.0015, BASE_R + 0.0065, 48).rotateX(-Math.PI / 2), basic({ color }));
      ring.position.y = 0.0003;
      if (!this._icons[def.type]) this._icons[def.type] = canvasTexture(iconCanvas(def.type));
      const icon = new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.034).rotateX(-Math.PI / 2), basic({ map: this._icons[def.type] }));
      icon.position.y = 0.0006;
      const halo = new THREE.Mesh(new THREE.RingGeometry(BASE_R + 0.004, BASE_R + 0.0085, 48).rotateX(-Math.PI / 2), basic({ color, opacity: 0 }));
      halo.position.y = 0.0004;
      const label = makeLabel(def.name, { height: 0.028, accent: TYPES[def.type].color });
      label.material.opacity = 0; label.visible = false;
      const labelBase = label.scale.clone();
      group.add(fill, ring, icon, halo, label);
      [fill, ring, icon, halo].forEach((m) => { m.renderOrder = 2; });
      this.slots.push({ def, pos, color, group, fill, ring, icon, halo, label, labelBase, labelScale: 1, piece: null, glow: 0, flash: 0, burst: 0 });
    }
  }

  _buildPieces() {
    TRAY.forEach((type, i) => {
      const group = makePiece(type);
      const home = new THREE.Vector3(TRAY_X[i], 0.0012, this.board.trayZ - 0.012);
      group.position.copy(home);
      const proxy = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.08, 12), new THREE.MeshBasicMaterial({ visible: false }));
      proxy.position.y = 0.04;
      group.add(proxy);
      const hoverRing = new THREE.Mesh(new THREE.RingGeometry(BASE_R + 0.004, BASE_R + 0.0095, 48).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0, depthWrite: false }));
      hoverRing.position.y = 0.0008;
      hoverRing.visible = false;
      group.add(hoverRing);
      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ map: this._shadowTex, transparent: true, depthWrite: false }));
      shadow.renderOrder = 1;
      this.top.add(group, shadow);
      const piece = {
        id: i, type, group, proxy, hoverRing, shadow, home, state: 'tray', slot: null, tween: null,
        hover: 0, vel: new THREE.Vector3(), target: home.clone()
      };
      proxy.userData.piece = piece;
      this.pieces.push(piece);
    });
  }

  _buildDropIndicator() {
    this.dropRing = new THREE.Mesh(new THREE.RingGeometry(BASE_R - 0.004, BASE_R + 0.002, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false }));
    this.dropRing.renderOrder = 3;
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(6), 3));
    this.dropLine = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xfff1c8, transparent: true, opacity: 0.8 }));
    this.dropLine.frustumCulled = false;
    this.top.add(this.dropRing, this.dropLine);
  }

  _nearestSlots(type, p) {
    let match = null, matchD = Infinity, other = null, otherD = Infinity;
    for (const s of this.slots) {
      if (s.piece) continue;
      const d = Math.hypot(p.x - s.pos.x, p.z - s.pos.z);
      if (s.def.type === type) { if (d < matchD) { matchD = d; match = s; } } else if (d < otherD) { otherD = d; other = s; }
    }
    return { match, matchD, other, otherD };
  }

  _snap(piece, slot, delay = 0, dur = 0.32) {
    slot.piece = piece;
    piece.slot = slot;
    piece.state = 'snapping';
    piece.tween = {
      from: piece.group.position.clone(), to: new THREE.Vector3(slot.pos.x, SLOT_Y, slot.pos.z),
      t: -delay, dur, arc: delay > 0 ? 0.12 : 0.02,
      done: () => {
        piece.state = 'placed';
        slot.burst = 1;
        this.sfx?.snap();
        this.onPlaced?.(slot, this.placedCount, this.total);
      }
    };
  }

  _return(piece) {
    piece.state = 'returning';
    piece.tween = {
      from: piece.group.position.clone(), to: piece.home.clone(), t: 0, dur: 0.5, arc: 0.06,
      done: () => { piece.state = 'tray'; }
    };
  }

  _stepTween(piece, dt) {
    const tw = piece.tween;
    tw.t += dt;
    if (tw.t < 0) return;
    const k = clamp01(tw.t / tw.dur);
    const e = ease.inOut(k);
    piece.group.position.lerpVectors(tw.from, tw.to, e);
    piece.group.position.y += Math.sin(Math.PI * k) * tw.arc;
    if (k >= 1) { piece.tween = null; tw.done?.(); }
  }

  /** Altura de la superficie (mapa, Entre Ríos en relieve o bandeja) en x,z. */
  _surfaceY(x, z) {
    return this._insideER(x, z) ? CONFIG.ER_HEIGHT * this.board.er.scale.y + 0.0006 : 0.001;
  }

  _erPolygon() {
    // contorno de Entre Ríos en el plano del tablero (x, z), guardado por Board
    return this.board.er.userData.outline;
  }

  _insideER(x, z) {
    const poly = this._erPoly;
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, zi] = poly[i], [xj, zj] = poly[j];
      if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
  }
}

const _v = new THREE.Vector3();
const _red = new THREE.Color('#d33a2c');
const _gold = new THREE.Color('#e2b33c');
