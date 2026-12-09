import * as THREE from 'three';
import { CONFIG } from '../config.js';

/**
 * Entrada en el visor, igual para mandos y manos:
 *  - gatillo / pellizco cerca de una pieza → la agarra directo y sigue a la mano;
 *  - gatillo / pellizco apuntando a una pieza lejos → la arrastra sobre el mapa
 *    siguiendo el rayo;
 *  - gatillo / pellizco apuntando a un botón → lo pulsa.
 * El navegador del Quest manda `selectstart`/`selectend` también para el
 * pellizco de las manos, así que no hace falta detectar gestos a mano.
 */
export class XRInput {
  constructor(renderer, scene, { board, placement, buttons, sfx }) {
    this.renderer = renderer;
    this.board = board;
    this.placement = placement;
    this.buttons = buttons;
    this.sfx = sfx;
    this.raycaster = new THREE.Raycaster();
    this.sources = [0, 1].map((i) => this._setup(i, scene));
  }

  _setup(i, scene) {
    const r = this.renderer;
    const ctrl = r.xr.getController(i);
    const grip = r.xr.getControllerGrip(i);
    const hand = r.xr.getHand(i);
    scene.add(ctrl, grip, hand);

    const lineGeom = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1)]);
    const line = new THREE.Line(lineGeom, new THREE.LineBasicMaterial({ color: 0xfff1c8, transparent: true, opacity: 0.75 }));
    line.scale.z = 0.4;
    line.visible = false;
    ctrl.add(line);

    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.006, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffe9a8 }));
    dot.visible = false;
    scene.add(dot);

    const st = { i, ctrl, grip, hand, line, dot, source: null, held: null, mode: null, offset: new THREE.Vector3(), target: null };
    ctrl.addEventListener('connected', (e) => { st.source = e.data; line.visible = true; });
    ctrl.addEventListener('disconnected', () => {
      this._release(st);
      st.source = null; line.visible = false; dot.visible = false;
    });
    ctrl.addEventListener('selectstart', () => this._press(st));
    ctrl.addEventListener('selectend', () => this._release(st));
    ctrl.addEventListener('squeezestart', () => { if (!st.source?.hand) this._press(st); });
    ctrl.addEventListener('squeezeend', () => { if (!st.source?.hand) this._release(st); });
    return st;
  }

  /** Punto de agarre: entre pulgar e índice si hay manos, si no el mando. */
  _grabPoint(st, out) {
    const j = st.hand.joints;
    if (st.source?.hand && j && j['index-finger-tip'] && j['thumb-tip'] && j['index-finger-tip'].visible) {
      j['index-finger-tip'].getWorldPosition(out);
      return out.add(j['thumb-tip'].getWorldPosition(_t)).multiplyScalar(0.5);
    }
    if (st.grip.visible) return st.grip.getWorldPosition(out);
    return st.ctrl.getWorldPosition(out);
  }

  _ray(st) {
    st.ctrl.updateMatrixWorld();
    _o.setFromMatrixPosition(st.ctrl.matrixWorld);
    _d.set(0, 0, -1).transformDirection(st.ctrl.matrixWorld);
    this.raycaster.set(_o, _d);
    this.raycaster.far = 6;
  }

  _nearPiece(point) {
    let best = null, bd = CONFIG.NEAR_GRAB;
    for (const proxy of this.placement.pickables()) {
      const p = proxy.getWorldPosition(_p);
      const d = p.distanceTo(point);
      if (d < bd) { bd = d; best = proxy.userData.piece; }
    }
    return best;
  }

  update() {
    const topY = this.board.top.getWorldPosition(_p).y;
    for (const st of this.sources) {
      if (!st.source) continue;
      this._ray(st);
      const gp = this._grabPoint(st, _g);

      if (st.held) {
        if (st.mode === 'direct') {
          _w.copy(gp).add(st.offset);
        } else {
          // el rayo arrastra la pieza sobre un plano a la altura de la mano
          _plane.set(_up, -(topY + CONFIG.HOLD_LIFT));
          if (!this.raycaster.ray.intersectPlane(_plane, _w)) continue;
          if (_w.distanceTo(_o) > 4) continue;
        }
        const local = this.board.top.worldToLocal(_w.clone());
        this.placement.moveHeld(st.held, local);
        st.line.scale.z = Math.max(0.02, _o.distanceTo(st.held.group.getWorldPosition(_p)));
        st.dot.visible = false;
        continue;
      }

      // apuntar
      const near = this._nearPiece(gp);
      if (near) this.placement.hover(near);
      const hits = this.raycaster.intersectObjects([...this.placement.pickables(), ...this.buttons.pickables(), ...this.board.rayTargets], false);
      const hit = hits[0];
      st.target = null;
      if (hit) {
        const piece = hit.object.userData.piece, btn = hit.object.userData.button;
        if (piece) { this.placement.hover(piece); st.target = { piece }; }
        if (btn) { this.buttons.hover(btn); st.target = { btn }; }
        st.line.scale.z = hit.distance;
        st.dot.position.copy(hit.point);
        st.dot.visible = true;
        st.line.material.opacity = st.target ? 0.95 : 0.5;
      } else {
        st.line.scale.z = 0.4;
        st.dot.visible = false;
        st.line.material.opacity = 0.35;
      }
    }
  }

  _press(st) {
    this.sfx?.unlock();
    if (st.held || !st.source) return;
    this._ray(st);
    const gp = this._grabPoint(st, _g);
    // 1 · botón apuntado
    const bh = this.raycaster.intersectObjects(this.buttons.pickables(), false)[0];
    if (bh) { this.buttons.press(bh.object.userData.button); this._pulse(st, 0.4, 40); return; }
    // 2 · pieza al alcance de la mano
    let piece = this._nearPiece(gp), mode = 'direct';
    // 3 · pieza apuntada
    if (!piece) {
      const ph = this.raycaster.intersectObjects(this.placement.pickables(), false)[0];
      if (ph) { piece = ph.object.userData.piece; mode = 'ray'; }
    }
    if (!piece || !this.placement.grab(piece)) return;
    st.held = piece;
    st.mode = mode;
    if (mode === 'direct') {
      st.offset.copy(piece.group.getWorldPosition(_p)).sub(gp);
      st.offset.clampLength(0, 0.05);
    }
    this._pulse(st, 0.3, 30);
  }

  _release(st) {
    if (!st.held) return;
    this.placement.release(st.held);
    st.held = null;
    this._pulse(st, 0.6, 50);
  }

  _pulse(st, intensity, ms) {
    try { st.source?.gamepad?.hapticActuators?.[0]?.pulse?.(intensity, ms); } catch { /* sin háptica */ }
  }

  releaseAll() { this.sources.forEach((s) => this._release(s)); }
}

const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _p = new THREE.Vector3(), _g = new THREE.Vector3();
const _t = new THREE.Vector3(), _w = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
const _plane = new THREE.Plane();
