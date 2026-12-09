import { TEXT, TYPES } from './data/content.js';
import { ease } from './pieces/Placement.js';

const clamp01 = (x) => Math.min(1, Math.max(0, x));

/**
 * Guion de la muestra:
 *   intro  → Entre Ríos sube del mapa, aparecen marcas y piezas
 *   place  → los visitantes colocan las 6 piezas
 *   trade  → se dibuja el comercio: campo → saladero → puerto → río → Buenos Aires
 *   end    → 1 de mayo de 1851, el Pronunciamiento
 */
export class Experience {
  constructor({ board, placement, routes, panel, sfx, isXR }) {
    Object.assign(this, { board, placement, routes, panel, sfx, isXR });
    this.state = 'intro';
    this.t = 0;
    this.tradeAt = -1;
    this.steps = new Set();

    placement.onGrab = (piece) => {
      if (this.state === 'intro') this._toPlace();
      if (this.placement.placedCount === 0) {
        const T = TYPES[piece.type];
        this.panel.set({
          kicker: 'TU TURNO', title: `${T.label}: ${T.hint}`,
          body: `Soltala sobre una marca ${colorName(piece.type)} en el mapa. Las que la esperan se iluminan.`,
          progress: [0, placement.total]
        });
      }
    };
    placement.onPlaced = (slot, n, total) => {
      this.panel.set({
        kicker: `${TYPES[slot.def.type].label.toUpperCase()} · ${n} DE ${total}`,
        title: slot.def.name, body: slot.def.info, progress: [n, total]
      });
      if (n === total) this.tradeAt = this.t + 2.6;
    };
    placement.onWrong = (piece, slot) => {
      this.panel.set({
        kicker: 'CASI', title: `Esa marca es de un ${TYPES[slot.def.type].label.toLowerCase()}`,
        body: `La pieza vuelve a la bandeja. Buscá una marca ${colorName(piece.type)}: es donde va ${articulo(piece.type)} ${TYPES[piece.type].label.toLowerCase()}.`,
        progress: [placement.placedCount, placement.total]
      });
    };
  }

  start() {
    this.state = 'intro';
    this.t = 0;
    this.tradeAt = -1;
    this.steps.clear();
    this.board.setRise(0);
    this.placement.appearSlots = 0;
    this.placement.appearPieces = 0;
    this.panel.set(TEXT.intro);
  }

  reset() {
    this.routes.reset();
    this.placement.reset();
    this.start();
  }

  complete() {
    if (this.state === 'intro') this._toPlace();
    if (this.state === 'place') this.placement.autoComplete();
  }

  _toPlace() {
    this.state = 'place';
    this.board.setRise(1);
    this.placement.appearSlots = 1;
    this.placement.appearPieces = 1;
    const T = TEXT.place;
    this.panel.set({ kicker: T.kicker, title: T.title, body: this.isXR() ? T.bodyXR : T.bodyDesk, progress: [this.placement.placedCount, this.placement.total] });
  }

  _once(key, fn) { if (!this.steps.has(key)) { this.steps.add(key); fn(); } }

  update(dt) {
    this.t += dt;
    const t = this.t;
    if (this.state === 'intro') {
      this.board.setRise(ease.outCubic(clamp01((t - 0.4) / 1.8)));
      this.placement.appearSlots = clamp01((t - 1.8) / 0.6);
      this.placement.appearPieces = clamp01((t - 2.2) / 1.0);
      if (t > 7) this._toPlace();
    }
    if (this.state === 'place' && this.tradeAt > 0 && t >= this.tradeAt) {
      this.state = 'trade';
      this.placement.locked = true;
      this.routes.start();
      this.panel.set(TEXT.trade1);
    }
    if (this.state === 'trade') {
      const rt = this.routes.t;
      if (rt > 2.8) this._once('t2', () => this.panel.set(TEXT.trade2));
      if (rt > 5.4) this._once('t3', () => this.panel.set(TEXT.trade3));
      if (rt > 10.2) this._once('cv', () => this.panel.set(TEXT.converge));
      if (rt > 10.2) this.routes.converge = Math.min(1, this.routes.converge + dt * 0.8);
      if (rt > 19) {
        this._once('end', () => {
          this.state = 'end';
          this.sfx?.drumroll();
          this.panel.set({ ...TEXT.end, footer: 'Reiniciar: botón de la bandeja · tecla R' });
        });
      }
    }
  }
}

function colorName(type) {
  return { estancia: 'verde', saladero: 'roja', puerto: 'azul' }[type];
}
function articulo(type) {
  return type === 'estancia' ? 'una' : 'un';
}
