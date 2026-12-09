import * as THREE from 'three';
import { SERIF, SANS, wrapLines, spacedText, roundRect, canvasTexture } from '../util/canvas.js';

const CW = 1024, CH = 560;

/**
 * Cartel de narración: flota detrás del mapa y gira para mirar a quien lo lee.
 */
export class Panel {
  constructor(renderer) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = CW; this.canvas.height = CH;
    this.g = this.canvas.getContext('2d');
    this.texture = canvasTexture(this.canvas, renderer);
    const w = 0.95;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, w * CH / CW),
      new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, opacity: 0, depthWrite: false }));
    this.mesh.rotation.order = 'YXZ';
    this.mesh.renderOrder = 20;
    this.opacity = 0;
    this.pending = null;
    this.current = null;
    this.fadingOut = false;
    this._yaw = 0;
  }

  /** Cambia el contenido con un fundido corto. */
  set(content) {
    if (this.current && JSON.stringify(this.current) === JSON.stringify(content)) return;
    this.pending = content;
    this.fadingOut = this.opacity > 0.01;
    if (!this.fadingOut) this._apply();
  }

  _apply() {
    this.current = this.pending;
    this.pending = null;
    this._draw(this.current);
    this.texture.needsUpdate = true;
  }

  update(dt, camera) {
    if (this.fadingOut) {
      this.opacity = Math.max(0, this.opacity - dt * 6);
      if (this.opacity === 0) { this.fadingOut = false; this._apply(); }
    } else if (this.current) {
      this.opacity = Math.min(1, this.opacity + dt * 4);
    }
    this.mesh.material.opacity = this.opacity;
    this.mesh.visible = this.opacity > 0.005;

    // mira hacia la cámara girando sólo alrededor del eje vertical
    const parent = this.mesh.parent;
    if (!parent) return;
    const cam = _v.setFromMatrixPosition(camera.matrixWorld);
    parent.worldToLocal(cam);
    const yaw = Math.atan2(cam.x - this.mesh.position.x, cam.z - this.mesh.position.z);
    let d = yaw - this._yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this._yaw += d * Math.min(1, dt * 3);
    this.mesh.rotation.set(-0.12, this._yaw, 0);
  }

  _draw(c) {
    const g = this.g;
    g.clearRect(0, 0, CW, CH);
    // pergamino
    g.fillStyle = 'rgba(246,236,210,0.97)';
    roundRect(g, 6, 6, CW - 12, CH - 12, 26); g.fill();
    g.lineWidth = 6; g.strokeStyle = '#4a3626'; g.stroke();
    g.lineWidth = 2; g.strokeStyle = 'rgba(74,54,38,0.6)';
    roundRect(g, 22, 22, CW - 44, CH - 44, 16); g.stroke();
    // adornos en las esquinas
    g.fillStyle = '#c8a050';
    [[34, 34], [CW - 34, 34], [34, CH - 34], [CW - 34, CH - 34]].forEach(([x, y]) => {
      g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-7, -7, 14, 14); g.restore();
    });

    let y = 74;
    const x0 = 72, maxW = CW - 144;
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    if (c.kicker) {
      g.font = `bold 28px ${SANS}`; g.fillStyle = '#9b3b26';
      spacedText(g, c.kicker, x0, y, 4);
      y += 30;
    }
    g.fillStyle = '#2e2116';
    g.font = `bold 60px ${SERIF}`;
    const tl = wrapLines(g, c.title || '', maxW).slice(0, 2);
    tl.forEach((l) => { y += 64; g.fillText(l, x0, y); });
    y += 16;
    g.fillStyle = '#c8a050'; g.fillRect(x0, y, 120, 4);
    y += 14;
    g.fillStyle = '#3b2a1c';
    g.font = `36px ${SERIF}`;
    const bl = wrapLines(g, c.body || '', maxW).slice(0, tl.length > 1 ? 4 : 5);
    bl.forEach((l) => { y += 48; g.fillText(l, x0, y); });

    if (c.progress) {
      const [n, total] = c.progress;
      const r = 11, gap = 34, px = CW - 72 - (total - 1) * gap, py = CH - 58;
      for (let i = 0; i < total; i++) {
        g.beginPath(); g.arc(px + i * gap, py, r, 0, Math.PI * 2);
        g.fillStyle = i < n ? '#b8780f' : 'rgba(74,54,38,0.18)'; g.fill();
      }
    }
    if (c.footer) {
      g.font = `italic 28px ${SERIF}`; g.fillStyle = 'rgba(59,42,28,0.75)';
      g.fillText(c.footer, x0, CH - 50);
    }
  }
}

const _v = new THREE.Vector3();
