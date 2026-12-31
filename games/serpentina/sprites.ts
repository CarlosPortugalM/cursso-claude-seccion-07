import { FALLBACK_RADIUS, FRUIT_OUTLINE } from "./constants";
import type { FruitStyle } from "./entities";
import type { Look } from "./skins";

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

/** Lado de cada bloque de las frutas reducidas a tonos. */
const BLOCK = 2;

/** Fruta ya preparada para una skin, con su contorno. Medidas del tablero. */
type Tile = { image: HTMLCanvasElement; w: number; h: number };

function createBuffer(w: number, h: number) {
  const image = document.createElement("canvas");
  image.width = Math.ceil(w);
  image.height = Math.ceil(h);
  return { image, ctx: image.getContext("2d", { willReadFrequently: true }) };
}

/** Tamaño de la fruta en el tablero. */
function fruitSize(style: FruitStyle, [, , sw, sh]: Clip) {
  const scale = style === "pixel" ? PIXEL_SCALE : FRUIT_SIZE / Math.max(sw, sh);
  return { w: sw * scale, h: sh * scale };
}

/** Fruta con sus colores y un contorno. `res` son píxeles por unidad. */
function outlinedTile(
  sheet: HTMLImageElement,
  style: FruitStyle,
  sprite: number,
  outline: string,
  res: number,
): Tile | null {
  const clip = CLIPS[style][sprite];
  const { w, h } = fruitSize(style, clip);
  const tileW = w + 2 * FRUIT_OUTLINE;
  const tileH = h + 2 * FRUIT_OUTLINE;
  const shape = createBuffer(tileW * res, tileH * res);
  const tile = createBuffer(tileW * res, tileH * res);
  if (!shape.ctx || !tile.ctx) return null;

  const pixel = style === "pixel";
  const drawClip = (ctx: CanvasRenderingContext2D) => {
    ctx.imageSmoothingEnabled = !pixel;
    ctx.imageSmoothingQuality = "high";
    const margin = FRUIT_OUTLINE * res;
    ctx.drawImage(sheet, ...clip, margin, margin, w * res, h * res);
  };

  // La silueta, repetida alrededor de la fruta, forma el contorno.
  drawClip(shape.ctx);
  shape.ctx.globalCompositeOperation = "source-in";
  shape.ctx.fillStyle = outline;
  shape.ctx.fillRect(0, 0, shape.image.width, shape.image.height);
  const steps = pixel ? 8 : 16;
  for (let i = 0; i < steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    let dx = Math.cos(angle);
    let dy = Math.sin(angle);
    if (pixel) {
      // Esquinas rectas, como las del dibujo.
      dx = Math.round(dx);
      dy = Math.round(dy);
    }
    tile.ctx.drawImage(
      shape.image,
      dx * FRUIT_OUTLINE * res,
      dy * FRUIT_OUTLINE * res,
    );
  }
  drawClip(tile.ctx);
  return { image: tile.image, w: tileW, h: tileH };
}

function parseHex(hex: string): readonly [number, number, number] {
  const value = parseInt(hex.slice(1), 16);
  return [value >> 16, (value >> 8) & 255, value & 255];
}

/** Fruta en bloques, reducida a tres tonos más el del contorno. */
function tonedTile(
  sheet: HTMLImageElement,
  style: FruitStyle,
  sprite: number,
  outline: string,
  tones: readonly string[],
): Tile | null {
  const clip = CLIPS[style][sprite];
  const size = fruitSize(style, clip);
  const w = Math.round(size.w / BLOCK) + 2;
  const h = Math.round(size.h / BLOCK) + 2;
  const { image, ctx } = createBuffer(w, h);
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = style !== "pixel";
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(sheet, ...clip, 1, 1, w - 2, h - 2);

  const source = ctx.getImageData(0, 0, w, h).data;
  const result = ctx.createImageData(w, h);
  const isSolid = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < w && y < h && source[(y * w + x) * 4 + 3] > 127;
  const colors = tones.map(parseHex);
  const edge = parseHex(outline);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      let color = edge;
      if (isSolid(x, y)) {
        const light =
          0.3 * source[i] + 0.59 * source[i + 1] + 0.11 * source[i + 2];
        color = colors[light < 85 ? 0 : light < 150 ? 1 : 2];
      } else if (
        !isSolid(x - 1, y) &&
        !isSolid(x + 1, y) &&
        !isSolid(x, y - 1) &&
        !isSolid(x, y + 1)
      ) {
        continue;
      }
      result.data.set([...color, 255], i);
    }
  }
  ctx.putImageData(result, 0, 0);
  return { image, w: w * BLOCK, h: h * BLOCK };
}

/**
 * Dibujo de las frutas con la hoja de sprites. Mientras no está lista, o si
 * falla, cada fruta es un círculo.
 */
export function createSprites(onReady: () => void) {
  let sheet: HTMLImageElement | null = null;
  let ready = false;
  /** Frutas ya preparadas para `tilesLook`. */
  const tiles = new Map<string, Tile | null>();
  let tilesLook: Look | null = null;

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

  function getTile(
    style: FruitStyle,
    sprite: number,
    look: Look,
    outline: string,
    res: number,
  ): Tile | null {
    if (!sheet || !ready) return null;
    if (tilesLook !== look) {
      tiles.clear();
      tilesLook = look;
    }
    const key = `${style}:${sprite}:${outline}:${res}`;
    let tile = tiles.get(key);
    if (tile === undefined) {
      tile = look.fruitTones
        ? tonedTile(sheet, style, sprite, outline, look.fruitTones)
        : outlinedTile(sheet, style, sprite, outline, res);
      tiles.set(key, tile);
    }
    return tile;
  }

  /**
   * Dibuja la fruta con el centro en `x`, `y`. `outline` es el color de su
   * contorno, y `zoom` es 1 en el tablero.
   */
  function drawFruit(
    ctx: CanvasRenderingContext2D,
    style: FruitStyle,
    sprite: number,
    x: number,
    y: number,
    look: Look,
    outline: string,
    zoom = 1,
  ): void {
    const density = ctx.getTransform().a;
    const tile = getTile(style, sprite, look, outline, density * zoom);
    if (!tile) {
      ctx.fillStyle = outline;
      ctx.beginPath();
      ctx.arc(x, y, FALLBACK_RADIUS * zoom, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    const blocks = style === "pixel" || look.fruitTones !== undefined;
    const w = tile.w * zoom;
    const h = tile.h * zoom;
    const left = x - w / 2;
    const top = y - h / 2;
    ctx.imageSmoothingEnabled = !blocks;
    ctx.drawImage(
      tile.image,
      blocks ? Math.round(left) : left,
      blocks ? Math.round(top) : top,
      w,
      h,
    );
  }

  return { load, drawFruit };
}
