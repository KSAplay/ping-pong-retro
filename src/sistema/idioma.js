//---------------------------------------------------------------------------
//                              IMPORTS
//---------------------------------------------------------------------------
import { TEXTOS } from "./textos.js";

//---------------------------------------------------------------------------
//                              CONSTANTES
//---------------------------------------------------------------------------
/** @typedef {keyof typeof TEXTOS} Idioma */

/**
 * Idiomas disponibles, en el orden en que los recorre el botón de opciones.
 * @type {Idioma[]}
 */
const IDIOMAS = Object.keys(TEXTOS);
/** Idioma del HTML y el que se usa si no hay ninguno guardado. */
const IDIOMA_POR_DEFECTO = "es";
/** Clave de `localStorage` donde se recuerda el idioma elegido. */
const CLAVE_GUARDADO = "pingPong.idioma";
/** Espacio de no separación: el normal se colapsa en los elementos sin `white-space: pre`. */
const ESPACIO_FIJO = "\u00A0";

//---------------------------------------------------------------------------
//                                ESTADO
//---------------------------------------------------------------------------
/** @type {Idioma} */
let idioma = IDIOMA_POR_DEFECTO;
/** @type {HTMLElement[]} Elementos con `data-texto`, buscados una sola vez en {@link init}. */
let elementosTraducibles = [];

//---------------------------------------------------------------------------
//                         FUNCIONES EXPORTADAS
//---------------------------------------------------------------------------
/** Recupera el idioma guardado y traduce el HTML si no es el de por defecto. */
export function init() {
  elementosTraducibles = [...document.querySelectorAll("[data-texto]")];
  const guardado = leerGuardado();
  if (IDIOMAS.includes(guardado)) idioma = guardado;
  if (idioma !== IDIOMA_POR_DEFECTO) aplicarIdioma();
}

/** Pasa al siguiente idioma, lo recuerda y traduce el HTML. */
export function alternarIdioma() {
  idioma = IDIOMAS[(IDIOMAS.indexOf(idioma) + 1) % IDIOMAS.length];
  guardar(idioma);
  aplicarIdioma();
}

/**
 * Texto de `clave` en el idioma actual, con los espacios ya fijos (así el
 * triple espacio se ve igual en cualquier elemento).
 * @param {string} clave Ruta dentro de {@link TEXTOS}, p. ej. `"online.conectando"`.
 * @param {...*} datos Datos para los textos que son funciones.
 * @returns {string}
 */
export function t(clave, ...datos) {
  const texto = clave.split(".").reduce((grupo, parte) => grupo[parte], TEXTOS[idioma]);
  const resultado = typeof texto === "function" ? texto(...datos) : texto;
  return resultado.replaceAll(" ", ESPACIO_FIJO);
}

//---------------------------------------------------------------------------
//                          FUNCIONES INTERNAS
//---------------------------------------------------------------------------
/** Escribe en cada elemento con `data-texto` su texto en el idioma actual. */
function aplicarIdioma() {
  document.documentElement.lang = idioma;
  elementosTraducibles.forEach((elemento) => {
    elemento.textContent = t(elemento.dataset.texto);
  });
}

/**
 * @returns {string | null} Idioma guardado, o `null` si no hay ninguno o el
 *   navegador no deja usar `localStorage` (p. ej. algunos modos privados).
 */
function leerGuardado() {
  try {
    return localStorage.getItem(CLAVE_GUARDADO);
  } catch {
    return null;
  }
}

/**
 * Recuerda el idioma para la próxima visita; si no se puede, solo dura la sesión.
 * @param {Idioma} valor
 */
function guardar(valor) {
  try {
    localStorage.setItem(CLAVE_GUARDADO, valor);
  } catch {}
}
