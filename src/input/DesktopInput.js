import * as THREE from 'three';
import { CONFIG } from '../config.js';

/**
 * Mouse / táctil en la vista de escritorio: arrastrar piezas y pulsar botones.
 * Los eventos se escuchan en fase de captura para ganarle a OrbitControls.
 */
export class DesktopInput {
  constructor(camera, dom, { board, placement, buttons, sfx, getControls }) {
    this.camera = camera;
    this.dom = dom;
    this.board = board;
    this.placement = placement;
    this.buttons = buttons;
    this.sfx = sfx;
    this.getControls = getControls;
    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2(2, 2);
    this.held = null;
    this.enabled = true;

    dom.addEventListener('pointerdown', (e) => this._down(e), { capture: true });
    dom.addEventListener('pointermove', (e) => this._move(e), { capture: true });
    dom.addEventListener('pointerup', (e) => this._up(e), { capture: true });
    dom.addEventListener('pointercancel', (e) => this._up(e), { capture: true });
    dom.addEventListener('pointerleave', () => this.ndc.set(2, 2));
  }

  _setNdc(e) {
    const r = this.dom.getBoundingClientRect();
    this.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
  }

  _down(e) {
    if (!this.enabled || e.button > 0) return;
    this.sfx?.unlock();
    this._setNdc(e);
    const hit = this.raycaster.intersectObjects([...this.placement.pickables(), ...this.buttons.pickables()], false)[0];
    if (!hit) return;
    const btn = hit.object.userData.button, piece = hit.object.userData.piece;
    const controls = this.getControls();
    if (btn) { this.buttons.press(btn); e.stopImmediatePropagation(); return; }
    if (piece && this.placement.grab(piece)) {
      this.held = piece;
      if (controls) controls.enabled = false;
      this.dom.setPointerCapture?.(e.pointerId);
      e.stopImmediatePropagation();
      this._drag();
    }
  }

  _move(e) {
    if (!this.enabled) return;
    this._setNdc(e);
    if (this.held) this._drag();
  }

  _drag() {
    const topY = this.board.top.getWorldPosition(_p).y;
    _plane.set(_up, -(topY + CONFIG.HOLD_LIFT));
    if (!this.raycaster.ray.intersectPlane(_plane, _w)) return;
    this.placement.moveHeld(this.held, this.board.top.worldToLocal(_w.clone()));
  }

  _up(e) {
    if (!this.held) return;
    this.placement.release(this.held);
    this.held = null;
    const controls = this.getControls();
    if (controls) controls.enabled = true;
    this.dom.releasePointerCapture?.(e.pointerId);
  }

  update() {
    if (!this.enabled || this.held) { this.dom.style.cursor = this.held ? 'grabbing' : ''; return; }
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hit = this.raycaster.intersectObjects([...this.placement.pickables(), ...this.buttons.pickables()], false)[0];
    const piece = hit?.object.userData.piece, btn = hit?.object.userData.button;
    if (piece) this.placement.hover(piece);
    if (btn) this.buttons.hover(btn);
    this.dom.style.cursor = piece ? 'grab' : btn ? 'pointer' : '';
  }
}

const _p = new THREE.Vector3(), _w = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
const _plane = new THREE.Plane();
