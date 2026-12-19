//---------------------------------------------------------------------------
//                              IMPORTS
//---------------------------------------------------------------------------
import { barra1, barra2 } from "../juego/objetos.js";
import { canvasAncho, rectCanvas } from "../sistema/render.js";

//---------------------------------------------------------------------------
//                                ESTADO
//---------------------------------------------------------------------------
/**
 * @typedef {Object} Toque
 * @property {number} y Posición vertical del dedo en coordenadas del canvas.
 * @property {typeof barra1} barra Barra que controla (según la mitad tocada).
 */

/**
 * Toques activos, indexados por `Touch.identifier`. Los identificadores son
 * arbitrarios según el navegador (en iOS no empiezan en 0), por eso un Map.
 * @type {Map<number, Toque>}
 */
const toques = new Map();

/**
 * Si no es `null`, todos los toques nuevos controlan esta barra, toquen la mitad
 * que toquen (modo online: cada jugador solo maneja la suya).
 * @type {typeof barra1 | null}
 */
let barraFija = null;

//---------------------------------------------------------------------------
//                         FUNCIONES EXPORTADAS
//---------------------------------------------------------------------------
/** Registra los eventos táctiles. */
export function init() {
  document.addEventListener("touchstart", touchStart);
  document.addEventListener("touchmove", touchMove);
  document.addEventListener("touchend", touchEnd);
  document.addEventListener("touchcancel", touchEnd);
}

/**
 * Hace que toda la pantalla controle una sola barra, o vuelve a repartirla por mitades.
 * @param {typeof barra1 | null} barra Barra a controlar, o `null` para usar las dos mitades.
 */
export function setBarraFija(barra) {
  barraFija = barra;
}

/**
 * Calcula hacia dónde debe moverse una barra para acercarse a los dedos que la
 * controlan. Si algún dedo está por encima, tiene prioridad "arriba".
 * @param {typeof barra1} barra Barra a evaluar.
 * @param {number} [factor=1] Factor de tiempo del frame (1 = 60 fps).
 * @returns {"arriba" | "abajo" | null} Dirección, o `null` si no hay que moverla.
 */
export function direccionToque(barra, factor = 1) {
  let haciaAbajo = false;

  for (const toque of toques.values()) {
    if (toque.barra !== barra) continue;
    const direccion = barra.direccionHacia(toque.y, factor);
    if (direccion === "arriba") return "arriba";
    if (direccion === "abajo") haciaAbajo = true;
  }
  return haciaAbajo ? "abajo" : null;
}

/**
 * @param {typeof barra1} barra
 * @returns {boolean} `true` si algún dedo está controlando esa barra.
 */
export function estaTocando(barra) {
  for (const toque of toques.values()) {
    if (toque.barra === barra) return true;
  }
  return false;
}

//---------------------------------------------------------------------------
//                          FUNCIONES INTERNAS
//---------------------------------------------------------------------------
/**
 * Registra cada dedo nuevo y le asigna la barra fija o la de la mitad de la mesa que tocó.
 * @param {TouchEvent} event
 */
function touchStart(event) {
  const rect = rectCanvas();
  const mitad = canvasAncho / 2;

  for (let i = 0; i < event.changedTouches.length; i++) {
    const t = event.changedTouches[i];
    const x = t.clientX - rect.left;
    // Justo en la línea central no controla ninguna (salvo con barra fija)
    if (!barraFija && x === mitad) continue;
    toques.set(t.identifier, {
      y: t.clientY - rect.top,
      barra: barraFija ?? (x < mitad ? barra1 : barra2),
    });
  }
}

/**
 * Actualiza la posición vertical de los dedos que se movieron.
 * @param {TouchEvent} event
 */
function touchMove(event) {
  const rect = rectCanvas();

  for (let i = 0; i < event.changedTouches.length; i++) {
    const t = event.changedTouches[i];
    const toque = toques.get(t.identifier);
    if (toque) toque.y = t.clientY - rect.top;
  }
}

/**
 * Elimina los dedos que se levantaron o cuyo toque canceló el navegador.
 * @param {TouchEvent} event
 */
function touchEnd(event) {
  for (let i = 0; i < event.changedTouches.length; i++) {
    toques.delete(event.changedTouches[i].identifier);
  }
}
