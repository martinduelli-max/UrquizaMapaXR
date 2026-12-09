import * as THREE from 'three';
import { CONFIG } from '../config.js';
import { ROUTES, FEEDERS, SLOTS, BUENOS_AIRES, RIVER_TAILS } from '../data/content.js';
import { geoToLocal, COS0 } from '../geo/projection.js';
import { makeBoat, makeAduana, makeCoin } from '../pieces/models.js';
import { makeLabel, radialTexture } from '../util/canvas.js';

const UP = new THREE.Vector3(0, 1, 0);
const Y0 = CONFIG.ER_HEIGHT + 0.005;          // altura de las flechas sobre el mapa
const MAX_COINS = 36;

/**
 * Flechas de comercio que se dibujan solas sobre el mapa, barcos que bajan por
 * los ríos y la aduana de Buenos Aires que junta las monedas.
 */
export class TradeRoutes {
  constructor(board, geo, sfx) {
    this.top = board.top;
    this.sfx = sfx;
    this.group = new THREE.Group();
    this.top.add(this.group);
    this.routes = [];
    this.boats = [];
    this.coins = [];
    this.t = 0;
    this.active = false;
    this.converge = 0;               // 0..1, brillo de Buenos Aires
    this._coinCooldown = 0;
    this._whooshCooldown = 0;

    this.rivers = { parana: chainParana(geo), uruguay: chainUruguay(geo) };
    this.ba = geoToLocal(BUENOS_AIRES.lon, BUENOS_AIRES.lat, 0);

    this._buildAduana();
    this._buildRoutes();
    this.reset();
  }

  start() { this.t = 0; this.active = true; }

  reset() {
    this.active = false;
    this.t = 0;
    this.converge = 0;
    for (const r of this.routes) {
      r.reveal = 0; r.mat.uniforms.uReveal.value = 0; r.mesh.visible = false;
      r.head.visible = false; r.head.scale.setScalar(0.001); r.started = false;
    }
    for (const b of this.boats) b.obj.visible = false;
    for (const c of this.coins) this.group.remove(c.mesh);
    this.coins = [];
  }

  update(dt) {
    this._coinCooldown -= dt;
    this._whooshCooldown -= dt;
    const time = performance.now() / 1000;
    if (this.active) this.t += dt;

    for (const r of this.routes) {
      r.mat.uniforms.uTime.value = time;
      if (!this.active) continue;
      const k = (this.t - r.at) / r.dur;
      if (k <= 0) continue;
      if (!r.started) {
        r.started = true; r.mesh.visible = true;
        if (r.main && this._whooshCooldown <= 0) { this.sfx?.whoosh(); this._whooshCooldown = 0.5; }
      }
      r.reveal = Math.min(1, k);
      r.mat.uniforms.uReveal.value = r.reveal;
      if (r.reveal >= 1) {
        r.head.visible = true;
        r.head.scale.setScalar(Math.min(1, r.head.scale.x + dt * 5));
      }
    }

    // barcos
    for (const b of this.boats) {
      const r = b.route;
      if (!this.active || r.reveal < 1) { b.obj.visible = false; continue; }
      if (!b.obj.visible) { b.obj.visible = true; b.s = b.offset * r.length; }
      b.s += b.speed * dt;
      if (b.s >= r.length) {
        b.s -= r.length;
        if (this.converge > 0.5) this._addCoin();
      }
      sampleAt(r, b.s, b.obj.position, _dir);
      b.obj.position.y = Y0 - 0.003;
      b.obj.rotation.y = Math.atan2(-_dir.z, _dir.x);
      // aparece y desaparece en las puntas
      const edge = Math.min(b.s, r.length - b.s) / 0.04;
      b.obj.scale.setScalar(b.scale * Math.min(1, edge));
    }

    // Buenos Aires
    const cv = this.converge;
    this.baGlow.material.opacity = 0.15 + cv * (0.55 + 0.25 * Math.sin(time * 5));
    this.baGlow.scale.setScalar(1 + cv * 0.6);
    const ph = (time * 0.8) % 1;
    this.baPulse.visible = cv > 0.01;
    this.baPulse.scale.setScalar(1 + ph * 3.2);
    this.baPulse.material.opacity = (1 - ph) * 0.85 * cv;
    const lh = 0.022 + cv * 0.012;
    this.baLabel.scale.set(lh * this.baLabelAspect, lh, 1);

    // monedas cayendo
    for (const c of this.coins) {
      if (c.t < 1) {
        c.t = Math.min(1, c.t + dt * 3.2);
        c.mesh.position.y = c.y + (1 - c.t * c.t) * 0.08;
      }
    }
  }

  // ---------------------------------------------------------------------------

  _buildAduana() {
    const a = makeAduana();
    a.position.copy(this.ba);
    a.position.y = 0.0006;
    a.rotation.y = 0.35;
    this.group.add(a);
    this.aduana = a;

    this.baGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: radialTexture('rgba(255,200,90,1)', 'rgba(255,200,90,0)'), transparent: true, depthWrite: false }));
    this.baGlow.position.set(this.ba.x, 0.0015, this.ba.z);
    this.baGlow.renderOrder = 1;
    this.group.add(this.baGlow);

    this.baPulse = new THREE.Mesh(new THREE.RingGeometry(0.028, 0.032, 56).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xe2b33c, transparent: true, depthWrite: false }));
    this.baPulse.position.set(this.ba.x, 0.002, this.ba.z);
    this.group.add(this.baPulse);

    this.baLabel = makeLabel('Buenos Aires', { sub: 'la Aduana', accent: '#7c2f1f', height: 0.028 });
    this.baLabelAspect = this.baLabel.scale.x / this.baLabel.scale.y;
    this.baLabel.position.set(this.ba.x, 0.075, this.ba.z);
    this.group.add(this.baLabel);
  }

  _addCoin() {
    if (this.coins.length >= MAX_COINS) return;
    const i = this.coins.length;
    const stack = Math.floor(i / 12), h = i % 12;
    const mesh = makeCoin();
    const ang = 0.35 + Math.PI * 0.5;
    const x = this.ba.x + Math.cos(ang) * 0.0 + 0.038 + stack * 0.017;
    const z = this.ba.z + 0.024 - stack * 0.006;
    const y = 0.0018 + h * 0.0025;
    mesh.position.set(x + (Math.random() - 0.5) * 0.0012, y + 0.08, z + (Math.random() - 0.5) * 0.0012);
    mesh.rotation.y = Math.random() * Math.PI;
    this.group.add(mesh);
    this.coins.push({ mesh, y, t: 0 });
    if (this._coinCooldown <= 0) { this.sfx?.coin(); this._coinCooldown = 0.12; }
  }

  _buildRoutes() {
    const slot = (id) => SLOTS.find((s) => s.id === id);
    let order = 0;
    for (const def of ROUTES) {
      const a = slot(def.from);
      let pts;
      if (def.kind === 'land') {
        const b = slot(def.to);
        pts = arcPoints(geoToLocal(a.lon, a.lat, Y0), geoToLocal(b.lon, b.lat, Y0));
      } else {
        pts = riverPoints([a.lon, a.lat], this.rivers[def.river], Y0 + 0.0004 * order);
      }
      this._addRoute(pts, { at: def.at, main: true, width: def.kind === 'land' ? 0.0085 : 0.011, boats: def.boats || 0, kind: def.kind });
      order++;
    }
    FEEDERS.forEach((f, i) => {
      const pts = riverPoints([f.lon, f.lat], this.rivers[f.river], Y0 + 0.0004 * (order + i));
      this._addRoute(pts, { at: 8.6 + i * 0.35, main: false, width: 0.0065, boats: 1, kind: 'river' });
    });
  }

  _addRoute(pts, { at, main, width, boats, kind }) {
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const n = Math.max(12, Math.ceil(curve.getLength() / 0.005));
    const samples = curve.getSpacedPoints(n);
    const { geometry, length, cum } = ribbonGeometry(samples, width);
    const mat = ribbonMaterial(main ? 0xd99a1e : 0xe9c46a, main ? 0x5a3410 : 0x6d4a1c);
    mat.uniforms.uLen.value = length;
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.renderOrder = 4;
    mesh.frustumCulled = false;
    this.group.add(mesh);

    // punta de flecha
    const hw = width * 1.25, hl = width * 2.2;
    const hg = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, hl), new THREE.Vector2(-hw, 0), new THREE.Vector2(hw, 0)]));
    hg.rotateX(Math.PI / 2);
    const head = new THREE.Mesh(hg, new THREE.MeshBasicMaterial({ color: main ? 0xb8780f : 0xd4a84a, side: THREE.DoubleSide, transparent: true, depthWrite: false }));
    const last = samples[samples.length - 1], prev = samples[samples.length - 3] || samples[0];
    _dir.subVectors(last, prev).setY(0).normalize();
    head.position.copy(last).addScaledVector(_dir, -hl * 0.6);
    head.position.y += 0.0004;
    head.rotation.y = Math.atan2(_dir.x, _dir.z);
    head.renderOrder = 5;
    this.group.add(head);

    const dur = THREE.MathUtils.clamp(length / 0.24, 0.8, 4.0);
    const route = { mesh, mat, head, samples, cum, length, at, dur, main, kind, reveal: 0, started: false };
    this.routes.push(route);

    for (let i = 0; i < boats; i++) {
      const obj = makeBoat(1);
      obj.visible = false;
      this.group.add(obj);
      this.boats.push({ obj, route, offset: i / Math.max(1, boats), s: 0, speed: main ? 0.085 : 0.07, scale: main ? 0.85 : 0.65 });
    }
  }
}

// -----------------------------------------------------------------------------

const _dir = new THREE.Vector3();

function chainParana(geo) {
  const segs = geo.rivers.filter((r) => r.name === 'Paraná').map((r) => r.line);
  let cur = segs.reduce((a, b) => (b[0][1] > a[0][1] ? b : a));
  const out = cur.slice();
  const used = new Set([cur]);
  for (;;) {
    const end = out[out.length - 1];
    const cands = segs.filter((s) => !used.has(s) && Math.hypot(s[0][0] - end[0], s[0][1] - end[1]) < 0.01);
    if (!cands.length) break;
    cur = cands.reduce((a, b) => (b.length < a.length ? b : a));
    used.add(cur);
    out.push(...cur.slice(1));
  }
  return out.concat(RIVER_TAILS.parana);
}

function chainUruguay(geo) {
  const seg = geo.rivers.filter((r) => r.name === 'Uruguay').map((r) => r.line).reduce((a, b) => (b.length > a.length ? b : a));
  return seg.concat(RIVER_TAILS.uruguay);
}

/** Desde un punto, al río más cercano y río abajo hasta Buenos Aires. */
function riverPoints([lon, lat], river, y) {
  const dist = (p, q) => Math.hypot((p[0] - q[0]) * COS0, p[1] - q[1]);
  let bi = 0, bd = Infinity;
  river.forEach((p, i) => { const d = dist(p, [lon, lat]); if (d < bd) { bd = d; bi = i; } });
  if (bi + 1 < river.length && dist([lon, lat], river[bi + 1]) < dist(river[bi], river[bi + 1])) bi++;
  const ll = [[lon, lat], ...river.slice(bi), [BUENOS_AIRES.lon, BUENOS_AIRES.lat]];
  // fuera de la ventana del mapa no se dibuja
  const inside = ll.filter(([x, yy]) => yy > CONFIG.GEO.latMin + 0.05 && yy < CONFIG.GEO.latMax - 0.02);
  // puntos muy juntos generan quiebres: se espacian a ~2 km
  const thin = [];
  for (const p of inside) {
    if (!thin.length || dist(p, thin[thin.length - 1]) > 0.02) thin.push(p);
  }
  return thin.map(([x, yy]) => geoToLocal(x, yy, y));
}

function arcPoints(a, b) {
  const pts = [];
  const d = a.distanceTo(b);
  const h = 0.015 + d * 0.12;
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const p = new THREE.Vector3().lerpVectors(a, b, t);
    p.y += Math.sin(Math.PI * t) * h;
    pts.push(p);
  }
  return pts;
}

function ribbonGeometry(pts, width) {
  const n = pts.length;
  const pos = new Float32Array(n * 6), aS = new Float32Array(n * 2), aV = new Float32Array(n * 2);
  const cum = new Float32Array(n);
  const idx = [];
  const t = new THREE.Vector3(), side = new THREE.Vector3();
  let s = 0;
  for (let i = 0; i < n; i++) {
    if (i > 0) s += pts[i].distanceTo(pts[i - 1]);
    cum[i] = s;
    t.subVectors(pts[Math.min(i + 1, n - 1)], pts[Math.max(i - 1, 0)]).normalize();
    side.crossVectors(t, UP).setY(0).normalize().multiplyScalar(width / 2);
    const p = pts[i];
    pos.set([p.x - side.x, p.y, p.z - side.z, p.x + side.x, p.y, p.z + side.z], i * 6);
    aS[i * 2] = aS[i * 2 + 1] = s;
    aV[i * 2] = 0; aV[i * 2 + 1] = 1;
    if (i < n - 1) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('aS', new THREE.BufferAttribute(aS, 1));
  geometry.setAttribute('aV', new THREE.BufferAttribute(aV, 1));
  geometry.setIndex(idx);
  return { geometry, length: s, cum };
}

function sampleAt(route, s, out, dir) {
  const { samples, cum } = route;
  let lo = 0, hi = cum.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] < s) lo = m; else hi = m; }
  const seg = Math.max(1e-6, cum[hi] - cum[lo]);
  const k = THREE.MathUtils.clamp((s - cum[lo]) / seg, 0, 1);
  out.lerpVectors(samples[lo], samples[hi], k);
  dir.subVectors(samples[hi], samples[lo]).setY(0).normalize();
}

function ribbonMaterial(color, edge) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 }, uReveal: { value: 0 }, uLen: { value: 1 },
      uColor: { value: new THREE.Color(color) }, uEdge: { value: new THREE.Color(edge) },
      uHi: { value: new THREE.Color(0xfff0b8) }
    },
    vertexShader: /* glsl */`
      attribute float aS; attribute float aV;
      varying float vS; varying float vV;
      void main() {
        vS = aS; vV = aV;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uReveal, uLen;
      uniform vec3 uColor, uEdge, uHi;
      varying float vS; varying float vV;
      void main() {
        float head = uReveal * uLen;
        if (vS > head) discard;
        float across = abs(vV - 0.5) * 2.0;
        float sEnd = uLen - vS;                       // distancia hasta el destino: rutas que comparten tramo coinciden
        float spacing = 0.03;
        float f = fract((-sEnd - uTime * 0.05 + across * spacing * 0.45) / spacing);
        float chev = smoothstep(0.0, 0.1, f) * (1.0 - smoothstep(0.34, 0.46, f));
        vec3 col = mix(uEdge, uColor, smoothstep(1.0, 0.55, across));
        col = mix(col, uHi, chev * 0.8 * smoothstep(1.0, 0.6, across));
        float tip = smoothstep(0.03, 0.0, head - vS) * step(uReveal, 0.999);
        col = mix(col, vec3(1.0, 0.97, 0.85), tip);
        float a = smoothstep(1.0, 0.82, across) * 0.96;
        a *= smoothstep(0.0, 0.008, vS);
        gl_FragColor = vec4(col, a);
        #include <colorspace_fragment>
      }`
  });
}
