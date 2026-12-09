# Urquiza · Mapa de Entre Ríos 1851 · Muestra WebXR

Primer pantallazo de la **Sala 1 · El Caudillo** del circuito Urquiza para el domo. Es una
muestra corta (2–3 minutos), no la sala completa.

Sobre una mesa aparece el mapa de Entre Ríos y el Litoral en 1851. Entre Ríos sube en relieve,
el visitante toma **estancias, saladeros y puertos** de la bandeja y los coloca en sus marcas.
Con las seis piezas puestas se dibuja el comercio: del campo al saladero, del saladero al
puerto y río abajo. Todas las flechas, y las del resto del Litoral, terminan en la **aduana de
Buenos Aires**, que junta monedas con cada barco que llega. Cierra con el 1 de mayo de 1851:
Urquiza se pronuncia contra Rosas.

Hecho con **Three.js + WebXR + Vite**, como el Sistema Solar. Abre en el navegador del Quest,
sin instalar nada. Las piezas, los barcos y la aduana se arman con primitivas y los sonidos
se sintetizan: no hay archivos de modelos ni de audio.

## Probarlo

### En la computadora

```
npm run dev:http
```

Abrir `http://localhost:5173`. Se arrastran las piezas con el mouse; el fondo gira la vista y
la rueda acerca. Teclas: `C` completar, `R` reiniciar, `H` ocultar el panel.

### En el Quest 3 / 3S

1. La PC y el visor en la misma red WiFi.
2. En la PC: `npm run dev`. Vite muestra una dirección `Network: https://192.168.x.x:5173`.
3. En el navegador del Quest abrir esa dirección y aceptar el aviso del certificado (es
   autofirmado; se acepta una vez).
4. Pulsar **Entrar en realidad mixta**. La mesa aparece 1,2 m adelante, con la altura
   ajustada a la de los ojos.

Si Windows pregunta por el firewall al arrancar Node, permitir el acceso en redes privadas.

Para dejarlo servido sin el modo desarrollo: `npm run build` y después `npm run preview`
(también por HTTPS, puerto 4173).

### Controles en el visor

| Acción | Con mandos | Con las manos |
|---|---|---|
| Tomar una pieza lejos | Apuntar y apretar el gatillo | Apuntar y pellizcar |
| Tomar una pieza cerca | Acercar el mando y apretar el gatillo o el grip | Pellizcar sobre la pieza |
| Soltar | Soltar el gatillo sobre una marca del mismo color | Abrir los dedos |
| Botones del guía | Apuntar y gatillo | Apuntar y pellizcar |

Los botones **Completar**, **Reiniciar** y **Recentrar** están en la esquina derecha de la
bandeja. Recentrar vuelve a poner la mesa delante de quien lo pulsa.

Mientras se lleva una pieza, las marcas de su tipo brillan y muestran su nombre, y un aro en
la mesa indica dónde va a caer. Si se suelta en una marca de otro tipo, vuelve a la bandeja y
el cartel explica cuál buscar.

## Estructura

```
src/
  config.js              medidas y parámetros
  data/content.js        piezas, marcas, rutas y textos (lo que se edita para el guion)
  data/geo.json          contornos y ríos recortados de Natural Earth
  geo/projection.js      longitud/latitud → metros sobre la mesa
  map/mapTexture.js      mapa "de época" pintado en un canvas
  map/Board.js           mesa, mapa, Entre Ríos en relieve, bandeja
  pieces/models.js       estancia, saladero, puerto, barco, aduana, moneda
  pieces/Placement.js    agarrar, soltar, encastrar, pistas visuales
  routes/TradeRoutes.js  flechas animadas, barcos, monedas en Buenos Aires
  ui/Panel.js            cartel de narración que gira hacia quien mira
  ui/Buttons.js          botones del guía sobre la bandeja
  input/XRInput.js       mandos y manos (rayo y agarre directo)
  input/DesktopInput.js  mouse y pantalla táctil
  audio/Sfx.js           sonidos sintetizados
  Experience.js          guion: intro → colocar → recorrido → cierre
tools/extraer_geo.py     regenera data/geo.json a partir de Natural Earth 10m
```

## Lo que la muestra no tiene (y la sala final sí)

- Es **un jugador por visor**: cada casco ve su propia mesa. No hay red, ni alineación por
  QR, ni avatares. Eso es la plataforma común en Unity del documento técnico.
- No hay chaleco háptico, ni firma del Pronunciamiento, ni Caseros.
- Los textos y la ubicación de las piezas son provisorios hasta que los valide el museo. Las
  marcas se corren algunos kilómetros para que las piezas no se pisen: es una maqueta.

## Datos

Contornos de provincias y ríos: **Natural Earth 10m** (dominio público), recortados y
simplificados con `tools/extraer_geo.py`. El tramo final del río Uruguay hasta Buenos Aires se
completó a mano porque Natural Earth lo corta en Concepción del Uruguay.
