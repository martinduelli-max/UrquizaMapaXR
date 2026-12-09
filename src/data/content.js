/**
 * Contenido de la muestra: piezas, marcas, rutas y textos.
 * Las coordenadas son aproximadas y las marcas se corren unos kilómetros
 * cuando hace falta para que las piezas no se pisen: es una maqueta.
 * Los textos son provisorios hasta que los valide el museo.
 */

export const TYPES = {
  estancia: { label: 'Estancia', plural: 'Estancias', color: '#4f7d32', hint: 'donde se cría el ganado' },
  saladero: { label: 'Saladero', plural: 'Saladeros', color: '#a4442b', hint: 'donde se sala la carne y se preparan los cueros' },
  puerto:   { label: 'Puerto',   plural: 'Puertos',   color: '#2c5f8f', hint: 'donde se cargan los barcos' }
};

export const SLOTS = [
  { id: 'E1', type: 'estancia', lon: -58.64, lat: -32.27, name: 'Estancia San José',
    info: 'La estancia de Urquiza, cerca de Concepción del Uruguay. Ahí levanta su casa: el Palacio San José.' },
  { id: 'E2', type: 'estancia', lon: -59.00, lat: -31.60, name: 'Estancias de Villaguay',
    info: 'En el centro de la provincia: campos abiertos y miles de cabezas de ganado.' },
  { id: 'S1', type: 'saladero', lon: -58.42, lat: -32.80, name: 'Saladero Santa Cándida',
    info: 'El saladero de Urquiza: la carne se sala y se seca al sol, y los cueros se preparan para viajar.' },
  { id: 'S2', type: 'saladero', lon: -58.80, lat: -33.10, name: 'Saladeros de Gualeguaychú',
    info: 'Junto al río: tasajo, cueros y sebo listos para embarcar.' },
  { id: 'P1', type: 'puerto', lon: -58.25, lat: -32.47, name: 'Puerto de Concepción del Uruguay',
    info: 'La ciudad de Urquiza. Desde su puerto los barcos bajan por el río Uruguay.' },
  { id: 'P2', type: 'puerto', lon: -60.45, lat: -31.72, name: 'Puerto de Paraná',
    info: 'La Bajada del Paraná: desde acá los barcos bajan por el río más grande de la región.' }
];

/** Orden de las piezas en la bandeja (de izquierda a derecha). */
export const TRAY = ['estancia', 'estancia', 'saladero', 'saladero', 'puerto', 'puerto'];

export const BUENOS_AIRES = { lon: -58.372, lat: -34.605 };

/** Rutas del comercio. `at` = segundos desde que empieza el recorrido. */
export const ROUTES = [
  { from: 'E1', to: 'S1', kind: 'land', at: 0.2 },
  { from: 'E2', to: 'S2', kind: 'land', at: 0.6 },
  { from: 'E2', to: 'P2', kind: 'land', at: 1.0 },
  { from: 'S1', to: 'P1', kind: 'land', at: 3.0 },
  { from: 'P1', river: 'uruguay', kind: 'river', at: 5.6, boats: 2 },
  { from: 'S2', river: 'uruguay', kind: 'river', at: 6.0, boats: 2 },
  { from: 'P2', river: 'parana',  kind: 'river', at: 6.4, boats: 2 }
];

/** El resto del Litoral, que se suma al final: todos terminan en Buenos Aires. */
export const FEEDERS = [
  { name: 'La Paz',     lon: -59.645, lat: -30.743, river: 'parana' },
  { name: 'Concordia',  lon: -58.021, lat: -31.393, river: 'uruguay' },
  { name: 'Diamante',   lon: -60.640, lat: -32.066, river: 'parana' },
  { name: 'Victoria',   lon: -60.155, lat: -32.618, river: 'parana' },
  { name: 'Gualeguay',  lon: -59.320, lat: -33.142, river: 'parana' },
  { name: 'Santa Fe',   lon: -60.700, lat: -31.633, river: 'parana' },
  { name: 'Rosario',    lon: -60.639, lat: -32.947, river: 'parana' },
  { name: 'Corrientes', lon: -59.560, lat: -29.860, river: 'parana' }
];

/** Tramos de río que Natural Earth no trae hasta Buenos Aires (lon, lat). */
export const RIVER_TAILS = {
  uruguay: [[-58.19, -32.62], [-58.15, -32.80], [-58.14, -33.00], [-58.17, -33.20], [-58.20, -33.45],
            [-58.27, -33.72], [-58.33, -33.95], [-58.36, -34.25], [-58.372, -34.58]],
  parana: [[-58.42, -34.25], [-58.38, -34.55]]
};

/** Rótulos fijos del mapa (pintados en la textura). */
export const MAP_LABELS = [
  { t: 'ENTRE RÍOS', lon: -59.30, lat: -31.25, size: 66, spacing: 16, color: '#7c2f1f', bold: true },
  { t: 'SANTA FE', lon: -61.03, lat: -31.05, size: 38, spacing: 12, rot: -90 },
  { t: 'CORRIENTES', lon: -58.85, lat: -29.99, size: 32, spacing: 10 },
  { t: 'BUENOS AIRES', lon: -59.55, lat: -34.78, size: 38, spacing: 12 },
  { t: 'ESTADO ORIENTAL', lon: -57.15, lat: -32.95, size: 34, spacing: 9 },
  { t: 'DEL URUGUAY', lon: -57.15, lat: -33.11, size: 34, spacing: 9 },
  { t: 'IMPERIO DEL BRASIL', lon: -57.05, lat: -30.02, size: 24, spacing: 6 },
  { t: 'Río Paraná', lon: -60.33, lat: -31.02, size: 34, italic: true, water: true, rot: -53 },
  { t: 'Río Uruguay', lon: -57.78, lat: -31.85, size: 34, italic: true, water: true, rot: 82 },
  { t: 'Río de la Plata', lon: -57.45, lat: -34.66, size: 40, italic: true, water: true, rot: -16 }
];

/** Ciudades: punto y nombre. `label:false` = la tapa una marca de pieza. */
export const CITIES = [
  { n: 'Paraná', lon: -60.529, lat: -31.732, label: false },
  { n: 'Concepción del Uruguay', lon: -58.234, lat: -32.484, label: false },
  { n: 'Santa Fe', lon: -60.700, lat: -31.633, align: 'right' },
  { n: 'Rosario', lon: -60.639, lat: -32.947, align: 'right' },
  { n: 'Diamante', lon: -60.640, lat: -32.066, align: 'right' },
  { n: 'Victoria', lon: -60.155, lat: -32.618 },
  { n: 'La Paz', lon: -59.645, lat: -30.743 },
  { n: 'Nogoyá', lon: -59.787, lat: -32.393 },
  { n: 'Gualeguay', lon: -59.320, lat: -33.142 },
  { n: 'Gualeguaychú', lon: -58.517, lat: -33.009, dy: 30 },
  { n: 'Concordia', lon: -58.021, lat: -31.393, align: 'right' },
  { n: 'Villaguay', lon: -59.027, lat: -31.866 },
  { n: 'Paysandú', lon: -58.075, lat: -32.321, foreign: true },
  { n: 'Salto', lon: -57.965, lat: -31.388, foreign: true },
  { n: 'Colonia', lon: -57.840, lat: -34.471, foreign: true },
  { n: 'Buenos Aires', lon: -58.381, lat: -34.603, big: true, label: false }
];

/** Textos del panel. */
export const TEXT = {
  intro: {
    kicker: 'SALA 1 · EL CAUDILLO · MUESTRA',
    title: 'Entre Ríos, 1851',
    body: 'La riqueza de la provincia está en el campo: vacas, cueros y carne salada. Armemos juntos su economía.'
  },
  place: {
    kicker: 'TU TURNO',
    title: 'Llevá cada pieza a su lugar',
    bodyXR: 'Apuntá a una pieza de la bandeja y apretá el gatillo, o pellizcá con los dedos. Soltala sobre una marca de su mismo color.',
    bodyDesk: 'Arrastrá una pieza de la bandeja con el mouse y soltala sobre una marca de su mismo color.'
  },
  trade1: { kicker: 'EL RECORRIDO', title: 'Del campo al saladero', body: 'El ganado de las estancias se arrea hasta los saladeros.' },
  trade2: { kicker: 'EL RECORRIDO', title: 'Del saladero al puerto', body: 'Cueros, tasajo y sebo se cargan en los barcos…' },
  trade3: { kicker: 'EL RECORRIDO', title: '…y río abajo', body: 'Por el Paraná y por el Uruguay, todos los barcos van hacia el mismo lugar.' },
  converge: {
    kicker: 'EL PROBLEMA',
    title: 'Todo termina en Buenos Aires',
    body: 'Rosas controla la aduana y no deja que los barcos extranjeros suban por los ríos. Entre Ríos produce; Buenos Aires cobra.'
  },
  end: {
    kicker: '1 DE MAYO DE 1851',
    title: 'Urquiza se pronuncia contra Rosas',
    body: 'Así empieza la Sala 1 · El Caudillo. En la experiencia completa el grupo firma el Pronunciamiento y vive la batalla de Caseros.'
  }
};
