# SPEC 03 — Sonidos de rebote y rotura

> **Estado:** Implementado
> **Depende de:** SPEC 01, SPEC 02
> **Fecha:** 2026-12-03
> **Objetivo:** La pelota suena con `ball-bounce.mp3` al rebotar en paredes, techo o paleta y con `break-sound.mp3` al romper un bloque, con la tecla `M` para silenciar.

## Alcance

**Dentro:**

- `assets/sounds/ball-bounce.mp3` suena cada vez que la pelota rebota en la pared izquierda, la pared derecha, el techo (borde inferior del HUD) o la paleta.
- `assets/sounds/break-sound.mp3` suena cada vez que la pelota rompe un bloque, incluido el último.
- Al romper un bloque no suena además `ball-bounce.mp3`.
- Los sonidos pueden solaparse: un sonido nuevo no corta al que ya está sonando.
- Ambos sonidos se precargan al arrancar `game.js`, con un único `Audio` por archivo.
- Volumen fijo de 0.5 para los dos sonidos.
- La tecla `M` (`m` o `M`) alterna el silencio en cualquier estado de la partida.
- Con el silencio activo, el HUD muestra el texto "Silencio" centrado, en gris. Sin silencio no se muestra nada.
- El silencio se mantiene al reiniciar la partida y se pierde al recargar la página.
- Si un sonido no se puede reproducir (archivo ausente, navegador que lo bloquea), el juego sigue funcionando en silencio y sin errores no capturados en la consola.

**Fuera de alcance (para futuras specs):**

- Varios niveles. Van en la SPEC 04.
- Sonido al perder una vida, al lanzar la pelota, al ganar o al perder la partida.
- Música de fondo.
- Control de volumen o volúmenes distintos por sonido.
- Persistir el silencio entre sesiones (localStorage).
- Web Audio API.
- Archivo `audio.js` separado.

## Modelo de datos

Todo vive en `game.js`. Constantes nuevas:

```js
const SOUND_VOLUME = 0.5;
const SOUND_FILES = {
  bounce: 'assets/sounds/ball-bounce.mp3',
  break: 'assets/sounds/break-sound.mp3',
};
```

Estado nuevo:

```js
const sounds = {};      // { bounce: HTMLAudioElement, break: HTMLAudioElement }, precargados
const audio = { muted: false };
```

- `playSound(name)`: si `audio.muted` es `false`, clona `sounds[name]` con `cloneNode()`, le asigna `SOUND_VOLUME` y llama a `play()`. La promesa que devuelve `play()` se captura con `.catch(() => {})`.
- Los nombres válidos de `name` son `'bounce'` y `'break'`.

Convenciones:

- Se mantienen las de la SPEC 01 y la SPEC 02.
- `SOUND_VOLUME`, `SOUND_FILES`, `sounds`, `audio` y `playSound` no repiten ningún global de `assets/spritesheet.js`.
- `game.status` no cambia: el silencio no es un estado de la partida.

## Plan de implementación

1. Sonido de rotura. Añadir `SOUND_VOLUME`, `SOUND_FILES`, `sounds`, `audio` y `playSound(name)`. Precargar cada archivo con `new Audio(src)` y `preload = 'auto'` al arrancar `game.js`. En `collideBlocks`, al poner `block.alive = false`, llamar a `playSound('break')`. Prueba manual: cada bloque roto suena, y dos bloques rotos en frames seguidos suenan los dos sin cortarse.
2. Sonido de rebote. En `updateBall`, llamar a `playSound('bounce')` en cada uno de los tres rebotes de pared (izquierda, derecha y techo). En el rebote de la paleta, llamarlo dentro del `if` que ejecuta `bounceOffPaddle`. Prueba manual: suena al tocar cada pared, el techo y la paleta, y no suena al caer la pelota ni al lanzarla.
3. Silencio. En el `keydown`, `m` o `M` sin `e.repeat` alternan `audio.muted`. `playSound` no reproduce nada si `audio.muted` es `true`. `renderHud` pinta "Silencio" centrado en gris (`#888`) dentro de la franja `HUD_H` cuando `audio.muted` es `true`. Prueba manual: `M` silencia y vuelve a activar el sonido, y el texto aparece y desaparece.

## Criterios de aceptación

- [ ] La consola no muestra errores al cargar ni al jugar.
- [ ] Al rebotar en la pared izquierda, la pared derecha o el techo suena `ball-bounce.mp3`.
- [ ] Al rebotar en la paleta suena `ball-bounce.mp3`.
- [ ] Al romper un bloque suena `break-sound.mp3` y no suena `ball-bounce.mp3`.
- [ ] Al romper el último bloque suena `break-sound.mp3` antes de aparecer "¡Ganaste!".
- [ ] Al caer la pelota y perder una vida no suena nada.
- [ ] Al lanzar la pelota con `Espacio` o clic no suena nada.
- [ ] Si se rompen dos bloques en frames seguidos, se oyen los dos sonidos de rotura sin que el segundo corte al primero.
- [ ] Pulsar `M` silencia todos los sonidos y muestra "Silencio" centrado en el HUD.
- [ ] Volver a pulsar `M` reactiva los sonidos y oculta "Silencio".
- [ ] `M` funciona en `serve`, `playing`, `clearing`, `gameover` y `won`.
- [ ] Mantener pulsada `M` no hace parpadear el silencio.
- [ ] Tras reiniciar desde "Game Over" o "¡Ganaste!", el silencio sigue como estaba.
- [ ] Al recargar la página el sonido vuelve a estar activo.
- [ ] Renombrar temporalmente `assets/sounds/ball-bounce.mp3` deja el juego jugable y sin errores no capturados en la consola.
- [ ] La física, la puntuación y las explosiones se comportan igual que en la SPEC 01 y la SPEC 02.

## Decisiones

- **Sí:** separar sonidos (SPEC 03) y niveles (SPEC 04). Son features independientes y la de niveles requiere bastantes más decisiones.
- **No:** una sola spec con sonidos y niveles. Sería más grande y más difícil de revisar paso a paso.
- **Sí:** rebote en paredes, techo y paleta. Es lo que "cualquier cosa que no sea bloque" significa en el juego actual.
- **No:** reutilizar `ball-bounce.mp3` al perder una vida. Confundiría un rebote con un fallo.
- **Sí:** al romper un bloque solo suena `break-sound.mp3`. El bloque también es un rebote, pero dos sonidos a la vez ensucian el efecto.
- **Sí:** `HTMLAudioElement` con `cloneNode()` en cada reproducción. Permite solapar sonidos, funciona también con `file://` y son pocas líneas.
- **No:** Web Audio API. Requiere `fetch` (falla con `file://`) y más código para la misma funcionalidad.
- **No:** un único `<audio>` reiniciado con `currentTime = 0`. Un sonido cortaría al anterior al romper bloques seguidos.
- **Sí:** volumen fijo de 0.5. Los efectos al 100% resultan molestos al repetirse.
- **No:** control de volumen. Va en otra spec si llega.
- **Sí:** tecla `M` para silenciar, con el texto "Silencio" en el HUD. El jugador puede jugar sin sonido y ve el estado actual.
- **No:** emoji 🔇 como indicador. Depende de la fuente de emojis del sistema.
- **No:** persistir el silencio en localStorage. Añade persistencia, que el proyecto todavía no tiene.
- **Sí:** código de audio dentro de `game.js`. Son pocas líneas y `index.html` no cambia.
- **No:** archivo `audio.js` separado. Más estructura de la que necesita esta funcionalidad.
- **Sí:** capturar la promesa de `play()`. La política de autoplay o un archivo ausente no deben romper el juego.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Política de autoplay: el navegador bloquea `play()` antes de una interacción del usuario | El primer sonido solo puede ocurrir después de lanzar la pelota con `Espacio` o clic, que cuenta como interacción. Si aun así se bloquea, `.catch(() => {})` evita el error. |
| Ráfaga de sonidos al rebotar muchas veces seguidas (pelota casi horizontal entre paredes) | Como mucho hay un rebote de pared, uno de techo y un bloque por frame. Los clones terminan solos y el recolector de basura los libera. |
| Colisión de nombres con `spritesheet.js` | Los nombres nuevos no coinciden con ningún global listado en la SPEC 01. |
| Abrir con `file://` | `HTMLAudioElement` carga archivos locales sin `fetch`, así que funciona igual que con `python3 -m http.server`. |

## Lo que **no** entra en esta spec

- Varios niveles (SPEC 04).
- Sonidos al perder una vida, al lanzar, al ganar o al perder la partida.
- Música de fondo.
- Control de volumen.
- Persistencia del silencio.
- Web Audio API o un archivo `audio.js` separado.

Cada uno de estos, si llega, va en su propia spec.
