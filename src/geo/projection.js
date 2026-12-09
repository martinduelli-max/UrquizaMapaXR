import * as THREE from 'three';
import { CONFIG } from '../config.js';

/**
 * Proyección equirectangular con corrección por coseno de la latitud media.
 * Ejes del tablero: +x = este, -z = norte, +y = arriba. El origen es el
 * centro del mapa sobre la superficie de la mesa.
 */
const G = CONFIG.GEO;
export const LON_SPAN = G.lonMax - G.lonMin;
export const LAT_SPAN = G.latMax - G.latMin;
export const COS0 = Math.cos(G.lat0 * Math.PI / 180);
export const K = CONFIG.MAP_DEPTH / LAT_SPAN;          // metros por grado de latitud
export const MAP_DEPTH = CONFIG.MAP_DEPTH;
export const MAP_WIDTH = LON_SPAN * COS0 * K;
const LON_MID = (G.lonMin + G.lonMax) / 2;
const LAT_MID = (G.latMin + G.latMax) / 2;

export function geoToLocal(lon, lat, y = 0, out = new THREE.Vector3()) {
  return out.set((lon - LON_MID) * COS0 * K, y, -(lat - LAT_MID) * K);
}

/** Coordenadas de la forma 2D (x este, y norte) para ExtrudeGeometry. */
export function geoToShape(lon, lat) {
  return new THREE.Vector2((lon - LON_MID) * COS0 * K, (lat - LAT_MID) * K);
}

/** Píxel del lienzo del mapa (origen arriba a la izquierda, norte arriba). */
export function geoToCanvas(lon, lat, W, H) {
  return [(lon - G.lonMin) / LON_SPAN * W, (G.latMax - lat) / LAT_SPAN * H];
}
