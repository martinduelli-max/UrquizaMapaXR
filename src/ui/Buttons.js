import * as THREE from 'three';
import { SANS, roundRect, canvasTexture } from '../util/canvas.js';

/**
 * Botones del guía en la esquina de la bandeja: Completar, Reiniciar, Recentrar.
 * Se pulsan con el rayo (mando o mano) o con el mouse.
 */
export class Buttons {
  constructor(board, sfx, actions) {
    this.sfx = sfx;
    this.items = [];
    this.hovered = new Set();
    const defs = [['Completar', actions.complete], ['Reiniciar', actions.reset], ['Recentrar', actions.recenter]];
    const z0 = board.trayZ - 0.056;
    defs.forEach(([text, fn], i) => {
      const g = new THREE.Group();
      g.position.set(0.415, 0.001, z0 + i * 0.056);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.012, 0.044),
        new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.5 }));
      body.position.y = 0.006;
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.142, 0.038).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ map: labelTexture(text), transparent: true }));
      face.position.y = 0.0125;
      g.add(body, face);
      board.top.add(g);
      const item = { text, fn, group: g, body, face, hover: 0, press: 0 };
      body.userData.button = item;
      this.items.push(item);
    });
  }

  pickables() { return this.items.map((b) => b.body); }

  hover(item) { if (item) this.hovered.add(item); }

  press(item) {
    item.press = 1;
    this.sfx?.click();
    item.fn?.();
  }

  setVisible(name, visible) {
    const it = this.items.find((b) => b.text === name);
    if (it) it.group.visible = visible;
  }

  update(dt) {
    for (const b of this.items) {
      const h = this.hovered.has(b) ? 1 : 0;
      b.hover += (h - b.hover) * Math.min(1, dt * 12);
      b.press = Math.max(0, b.press - dt * 5);
      b.group.position.y = 0.001 - b.press * 0.005;
      b.body.material.color.setRGB(0.23 + b.hover * 0.35, 0.15 + b.hover * 0.22, 0.09 + b.hover * 0.05);
    }
    this.hovered.clear();
  }
}

function labelTexture(text) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 136;
  const g = c.getContext('2d');
  g.fillStyle = '#e9dcb8'; roundRect(g, 4, 4, 504, 128, 22); g.fill();
  g.lineWidth = 5; g.strokeStyle = '#c8a050'; g.stroke();
  g.fillStyle = '#2e2116'; g.font = `bold 62px ${SANS}`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 72);
  return canvasTexture(c);
}
