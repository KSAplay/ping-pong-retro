//---------------------------------------------------------------------------
//                              IMPORTS
//---------------------------------------------------------------------------
import { barra1, barra2, pelota } from "../juego/objetos.js";
import { esMovil } from "../utils.js";

//---------------------------------------------------------------------------
//                              CONSTANTES
//---------------------------------------------------------------------------
const canvas = document.getElementById("mesa");
/** @type {CanvasRenderingContext2D} */
const ctx = canvas.getContext("2d");

/**
 * Grosor (px) del borde de la mesa. Como se dibuja con `strokeRect` en (0, 0),
 * solo la mitad queda dentro del canvas: por eso las colisiones usan `grosorBorde / 2`.
 */
export const grosorBorde = 15;

/**
 * Mano pixelada de la guía táctil, fila a fila ("#" = píxel blanco). La punta
 * del índice está en la fila 0, en las columnas {@link PUNTA_MANO} - 1 y {@link PUNTA_MANO}.
 */
const SPRITE_MANO = [
  "....##..........",
  "...#..#.........",
  "...#..#.........",
  "...#..#.........",
  "...#..###.......",
  "...#..#..###....",
  "...#..#..#..###.",
  ".###..#..#..#..#",
  "#..#..#..#..#..#",
  "#..#...........#",
  "#..............#",
  ".#.............#",
  "..#...........#.",
  "...#..........#.",
  "....#........#..",
  "....#........#..",
  "....##########..",
];
/** Columna en la que termina la punta del índice: su centro horizontal en el sprite. */
const PUNTA_MANO = 5;
const ANCHO_MANO = SPRITE_MANO[0].length;
/** Coordenadas [columna, fila] de los píxeles de la mano, calculadas una sola vez. */
const PIXELES_MANO = SPRITE_MANO.flatMap((fila, f) =>
  [...fila].flatMap((celda, c) => (celda === "#" ? [[c, f]] : []))
);
/** Lado (px) de cada píxel de la mano. */
const TAMANO_PIXEL_MANO = 3;

/** Patrón de guiones [trazo, espacio] de la línea central según el dispositivo. */
const GUIONES_MOVIL = [15, 10];
const GUIONES_ESCRITORIO = [15, 20];

//---------------------------------------------------------------------------
//                                ESTADO
//---------------------------------------------------------------------------
/** Ancho actual del canvas en px. */
export let canvasAncho;
/** Alto actual del canvas en px. */
export let canvasAlto;
/** Si es `true` se dibujan la pelota y la línea central. */
export let estaJugando = false;

//---------------------------------------------------------------------------
//                         FUNCIONES EXPORTADAS
//---------------------------------------------------------------------------
/**
 * Ajusta el tamaño del canvas a la ventana, dejando un margen de 1/14.
 */
export function init() {
  canvasAncho = window.innerWidth - window.innerWidth / 14;
  canvasAlto = window.innerHeight - window.innerHeight / 14;
  canvas.width = canvasAncho;
  canvas.height = canvasAlto;
}

/**
 * Dibuja la mesa, las barras y, si se está jugando, la línea central y la pelota.
 */
export function renderizar() {
  ctx.beginPath();
  // Bordes de la mesa
  ctx.strokeStyle = "white";
  ctx.lineWidth = grosorBorde;
  ctx.strokeRect(0, 0, canvasAncho, canvasAlto);
  // Barras (barra2.x es su borde derecho)
  dibujarBarra(barra1, barra1.x);
  dibujarBarra(barra2, barra2.x - barra2.ancho);

  if (estaJugando) {
    dibujarLineaCentral();
    ctx.fillStyle = pelota.color;
    ctx.fillRect(
      pelota.x - pelota.radio / 2,
      pelota.y - pelota.radio / 2,
      pelota.radio,
      pelota.radio
    );
  }
  ctx.closePath();
}

/**
 * Dibuja la mano pixelada de la guía táctil con la punta del índice en (x, y).
 * @param {number} x
 * @param {number} y
 * @param {boolean} [espejo=false] `true` para dibujarla reflejada (pulgar a la derecha).
 */
export function dibujarMano(x, y, espejo = false) {
  const punta = espejo ? ANCHO_MANO - PUNTA_MANO : PUNTA_MANO;
  ctx.fillStyle = "white";
  for (const [c, f] of PIXELES_MANO) {
    const columna = espejo ? ANCHO_MANO - 1 - c : c;
    ctx.fillRect(
      x + (columna - punta) * TAMANO_PIXEL_MANO,
      y + f * TAMANO_PIXEL_MANO,
      TAMANO_PIXEL_MANO,
      TAMANO_PIXEL_MANO
    );
  }
}

/** Borra todo el contenido del canvas. */
export function limpiar() {
  ctx.clearRect(0, 0, canvasAncho, canvasAlto);
}

/**
 * Indica si hay una partida en curso (cambia lo que se dibuja).
 * @param {boolean} valor
 */
export function setJugando(valor) {
  estaJugando = valor;
}

/**
 * Posición y tamaño del canvas en la ventana, para convertir coordenadas
 * de pantalla (toques) a coordenadas del canvas.
 * @returns {DOMRect}
 */
export function rectCanvas() {
  return canvas.getBoundingClientRect();
}

//---------------------------------------------------------------------------
//                          FUNCIONES INTERNAS
//---------------------------------------------------------------------------
/**
 * Dibuja una barra como rectángulo centrado verticalmente en `barra.y`.
 * @param {typeof barra1} barra Barra a dibujar.
 * @param {number} xIzquierda Coordenada X de su borde izquierdo.
 */
function dibujarBarra(barra, xIzquierda) {
  ctx.fillStyle = barra.color;
  ctx.fillRect(xIzquierda, barra.y - barra.largo / 2, barra.ancho, barra.largo);
}

/** Dibuja la línea discontinua que divide la mesa por la mitad. */
function dibujarLineaCentral() {
  const movil = esMovil();
  ctx.lineWidth = movil ? grosorBorde / 8 : grosorBorde / 5;
  ctx.setLineDash(movil ? GUIONES_MOVIL : GUIONES_ESCRITORIO);
  ctx.moveTo(canvasAncho / 2, 0);
  ctx.lineTo(canvasAncho / 2, canvasAlto);
  ctx.stroke();
  ctx.setLineDash([]);
}
