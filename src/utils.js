//---------------------------------------------------------------------------
//                              CONSTANTES
//---------------------------------------------------------------------------
/** Milisegundos que tiene un segundo. */
export const SEGUNDO = 1000;

/** Ancho de ventana (px) por debajo del cual se usa el diseño móvil/tablet. */
const ANCHO_MOVIL = 990;

//---------------------------------------------------------------------------
//                         FUNCIONES EXPORTADAS
//---------------------------------------------------------------------------
/**
 * Devuelve un número entero aleatorio entre `min` y `max`, ambos incluidos.
 * @param {number} min Valor mínimo.
 * @param {number} max Valor máximo.
 * @returns {number} Entero aleatorio en el rango [min, max].
 */
export function numeroAleatorio(min, max) {
  return Math.round(Math.random() * (max - min) + min);
}

/**
 * Indica si la ventana tiene ancho de móvil o tablet.
 * @returns {boolean} `true` si el ancho es menor que {@link ANCHO_MOVIL}.
 */
export function esMovil() {
  return window.innerWidth < ANCHO_MOVIL;
}

/**
 * Indica si la ventana está en orientación vertical.
 * @returns {boolean} `true` si el alto es mayor que el ancho.
 */
export function esVertical() {
  return window.innerHeight > window.innerWidth;
}
