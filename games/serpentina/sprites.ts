import { FALLBACK_RADIUS } from "./constants";
import type { FruitStyle } from "./entities";

// Copia de `references/snake-assets/fruits.png`. Según el `sprites.js` de esa
// carpeta, la hoja viene de un juego de Google y se obtuvo en
// https://www.spriters-resource.com/browser_games/googlesnakegame/
// No consta una licencia: hay que confirmar las condiciones antes de publicar.
// Los recortes son propios, porque los nombres de ese archivo están mal.
const SHEET_URL = "/games/serpentina/fruits.png";

/** Recorte en píxeles de la imagen: x, y, ancho y alto. */
type Clip = readonly [x: number, y: number, w: number, h: number];

/** Los 3 estilos siguen el mismo orden: el índice es `Fruit.sprite`. */
const CLIPS: Readonly<Record<FruitStyle, readonly Clip[]>> = {
  pixel: [
    [34, 146, 110, 140], // Manzana
    [186, 146, 150, 150], // Plátano
    [378, 136, 110, 160], // Piña
    [540, 146, 130, 150], // Uvas
    [712, 146, 130, 140], // Calabaza
    [894, 146, 110, 150], // Nabo
    [1066, 136, 110, 160], // Berenjena
    [1228, 146, 130, 150], // Fresa
    [1400, 146, 130, 140], // Cerezas
    [1582, 136, 110, 160], // Zanahorias
    [1734, 146, 150, 150], // Seta
    [1906, 146, 150, 150], // Brócoli
    [2068, 166, 170, 120], // Sandía
    [2250, 146, 140, 150], // Pimiento
    [2432, 156, 130, 130], // Kiwi
    [2604, 166, 130, 110], // Limón
    [2786, 146, 110, 150], // Naranja
    [2948, 146, 130, 150], // Melocotón
    [3110, 146, 150, 150], // Cacahuete
    [3302, 146, 110, 150], // Frambuesa
    [3454, 156, 150, 130], // Tomate
    [3637, 175, 130, 100], // Bol / Arándanos
  ],
  flat: [
    [23, 11, 88, 112], // Manzana
    [137, 5, 115, 119], // Plátano
    [289, 3, 76, 122], // Piña
    [409, 12, 96, 113], // Uvas
    [542, 19, 90, 104], // Calabaza
    [674, 9, 86, 119], // Nabo
    [807, 5, 80, 119], // Berenjena
    [934, 12, 86, 114], // Fresa
    [1055, 7, 104, 111], // Cerezas
    [1194, 5, 90, 123], // Zanahorias
    [1317, 23, 100, 101], // Seta
    [1447, 18, 100, 106], // Brócoli
    [1570, 27, 110, 88], // Sandía
    [1710, 11, 95, 109], // Pimiento
    [1842, 21, 93, 94], // Kiwi
    [1963, 25, 108, 86], // Limón
    [2104, 12, 88, 111], // Naranja
    [2226, 15, 104, 104], // Melocotón
    [2352, 13, 110, 108], // Cacahuete
    [2496, 11, 83, 112], // Frambuesa
    [2614, 21, 108, 92], // Tomate
    [2744, 30, 106, 87], // Bol / Arándanos
  ],
  real: [
    [10, 317, 118, 117], // Manzana
    [139, 315, 111, 121], // Plátano
    [291, 312, 70, 125], // Piña
    [410, 316, 93, 124], // Uvas
    [529, 324, 114, 110], // Calabaza
    [673, 312, 86, 128], // Nabo
    [804, 313, 84, 125], // Berenjena
    [926, 318, 98, 118], // Fresa
    [1055, 315, 102, 115], // Cerezas
    [1186, 312, 98, 128], // Zanahorias
    [1305, 338, 123, 98], // Seta
    [1434, 324, 122, 110], // Brócoli
    [1563, 326, 126, 100], // Sandía
    [1707, 312, 98, 128], // Pimiento
    [1836, 329, 102, 99], // Kiwi
    [1957, 332, 118, 89], // Limón
    [2092, 324, 106, 110], // Naranja
    [2218, 325, 114, 105], // Melocotón
    [2351, 321, 109, 113], // Cacahuete
    [2619, 327, 96, 107], // Frambuesa
    [2740, 320, 112, 104], // Tomate
    [2863, 317, 119, 109], // Bol / Arándanos
  ],
};

/** Estilos en el orden del selector. El primero es el inicial. */
export const FRUIT_STYLES: readonly { id: FruitStyle; label: string }[] = [
  { id: "pixel", label: "PÍXEL" },
  { id: "flat", label: "PLANO" },
  { id: "real", label: "REALISTA" },
];

/** Cada píxel del dibujo mide 10 px en la hoja y ocupa 2 px en el tablero. */
const PIXEL_SCALE = 0.2;
/** Lado mayor de las frutas de los otros dos estilos. */
const FRUIT_SIZE = 34;

/**
 * Dibujo de las frutas con la hoja de sprites. Mientras no está lista, o si
 * falla, cada fruta es un círculo.
 */
export function createSprites(onReady: () => void) {
  let sheet: HTMLImageElement | null = null;
  let ready = false;

  /** Pide la imagen la primera vez. Después no hace nada. */
  function load(): void {
    if (sheet) return;
    sheet = new Image();
    sheet.onload = () => {
      ready = true;
      onReady();
    };
    sheet.src = SHEET_URL;
  }

  /** Dibuja la fruta con el centro en `x`, `y`. `zoom` es 1 en el tablero. */
  function drawFruit(
    ctx: CanvasRenderingContext2D,
    style: FruitStyle,
    sprite: number,
    x: number,
    y: number,
    fallback: string,
    zoom = 1,
  ): void {
    if (!sheet || !ready) {
      ctx.fillStyle = fallback;
      ctx.beginPath();
      ctx.arc(x, y, FALLBACK_RADIUS * zoom, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    const [sx, sy, sw, sh] = CLIPS[style][sprite];
    const pixel = style === "pixel";
    const scale = zoom * (pixel ? PIXEL_SCALE : FRUIT_SIZE / Math.max(sw, sh));
    const w = sw * scale;
    const h = sh * scale;
    const left = x - w / 2;
    const top = y - h / 2;
    ctx.imageSmoothingEnabled = !pixel;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(
      sheet,
      sx,
      sy,
      sw,
      sh,
      pixel ? Math.round(left) : left,
      pixel ? Math.round(top) : top,
      w,
      h,
    );
  }

  return { load, drawFruit };
}
