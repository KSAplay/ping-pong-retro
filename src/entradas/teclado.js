//---------------------------------------------------------------------------
//                                ESTADO
//---------------------------------------------------------------------------
/** Teclas presionadas en este momento (letras siempre en minúscula). */
const teclas = new Set();

//---------------------------------------------------------------------------
//                         FUNCIONES EXPORTADAS
//---------------------------------------------------------------------------
/** Registra los eventos de teclado. */
export function init() {
  document.addEventListener("keydown", (event) =>
    teclas.add(normalizar(event.key))
  );
  document.addEventListener("keyup", (event) =>
    teclas.delete(normalizar(event.key))
  );
  // Si la ventana pierde el foco no llega el keyup: se sueltan todas las teclas
  window.addEventListener("blur", () => teclas.clear());
}

/**
 * Indica si una tecla está presionada.
 * @param {string} tecla Valor de `KeyboardEvent.key` (letras en minúscula, p. ej. "w", "ArrowUp").
 * @returns {boolean}
 */
export function estaPresionando(tecla) {
  return teclas.has(tecla);
}

/**
 * Ejecuta una acción cada vez que se pulsa una tecla (una sola vez aunque se
 * mantenga presionada).
 * @param {string} tecla Valor de `KeyboardEvent.key` (letras en minúscula, p. ej. "Escape").
 * @param {() => void} accion Función a ejecutar.
 */
export function alPresionar(tecla, accion) {
  document.addEventListener("keydown", (event) => {
    if (!event.repeat && normalizar(event.key) === tecla) accion();
  });
}

//---------------------------------------------------------------------------
//                          FUNCIONES INTERNAS
//---------------------------------------------------------------------------
/**
 * Pasa a minúscula las teclas de un solo carácter, para que "W" y "w" sean la
 * misma tecla aunque cambie Shift o Bloq Mayús entre keydown y keyup.
 * @param {string} key Valor de `KeyboardEvent.key`.
 * @returns {string}
 */
function normalizar(key) {
  return key.length === 1 ? key.toLowerCase() : key;
}
