/**
 * Parámetros de la muestra. Todas las medidas en metros.
 */
export const CONFIG = {
  // Ventana geográfica del mapa, en grados (oeste y sur negativos).
  GEO: { lonMin: -61.25, lonMax: -56.55, latMin: -35.0, latMax: -29.85, lat0: -32.4 },

  MAP_DEPTH: 1.30,          // largo norte-sur del mapa; el ancho sale de la proyección (~1,0 m)
  TABLE_HEIGHT: 0.80,       // altura de la mesa en la vista de escritorio
  TABLE_RANGE: [0.62, 0.95],
  EYE_TO_TABLE: 0.80,       // en el visor la mesa queda 80 cm por debajo de los ojos
  BORDER: 0.05,             // marco de madera alrededor del mapa
  TRAY_DEPTH: 0.18,         // bandeja de piezas del lado del visitante
  ER_HEIGHT: 0.012,         // relieve de Entre Ríos sobre el resto del mapa

  HOLD_LIFT: 0.06,          // altura a la que viaja una pieza mientras se arrastra
  SNAP_RADIUS: 0.09,        // distancia en el plano para que una pieza encastre
  NEAR_GRAB: 0.08,          // distancia mano-pieza para agarrarla directamente
  PLACE_DISTANCE: 1.20,     // ojos → centro del mapa, al entrar al visor

  TEX_WIDTH: 2048           // ancho de la textura del mapa
};
