//---------------------------------------------------------------------------
//                              CONSTANTES
//---------------------------------------------------------------------------
/**
 * Acciones que en el modo online solo se ejecutan si las piden los dos jugadores.
 * @typedef {"pausa" | "continuar" | "reiniciar"} AccionVotable
 */

/**
 * Texto del aviso según quién pidió cada acción. Con triple espacio entre
 * palabras porque el espacio de la fuente arcade es muy estrecho.
 * @type {Record<AccionVotable, { propio: string, rival: string }>}
 */
const TEXTOS = {
  pausa: {
    propio: "PAUSA   PEDIDA:   ESPERANDO   AL   RIVAL",
    rival: "EL   RIVAL   PIDE   PAUSA",
  },
  continuar: {
    propio: "ESPERANDO   AL   RIVAL   PARA   CONTINUAR",
    rival: "EL   RIVAL   QUIERE   CONTINUAR",
  },
  reiniciar: {
    propio: "ESPERANDO   AL   RIVAL   PARA   REINICIAR",
    rival: "EL   RIVAL   QUIERE   REINICIAR",
  },
};

/** Acciones votables, en orden de prioridad para el aviso. */
export const ACCIONES = /** @type {AccionVotable[]} */ (Object.keys(TEXTOS));

//---------------------------------------------------------------------------
//                                ESTADO
//---------------------------------------------------------------------------
/** @type {Set<AccionVotable>} */
const votosPropios = new Set();
/** @type {Set<AccionVotable>} */
const votosRival = new Set();

//---------------------------------------------------------------------------
//                         FUNCIONES EXPORTADAS
//---------------------------------------------------------------------------
/**
 * Pide una acción o, si ya estaba pedida, retira la petición.
 * @param {AccionVotable} accion
 * @returns {boolean} `true` si el voto queda puesto.
 */
export function votar(accion) {
  if (votosPropios.delete(accion)) return false;
  votosPropios.add(accion);
  return true;
}

/**
 * Registra el voto que envió el rival.
 * @param {AccionVotable} accion
 * @param {boolean} valor `true` si la pide, `false` si la retira.
 */
export function recibirVoto(accion, valor) {
  if (!ACCIONES.includes(accion)) return;
  if (valor) {
    votosRival.add(accion);
  } else {
    votosRival.delete(accion);
  }
}

/**
 * @param {AccionVotable} accion
 * @returns {boolean} `true` si los dos jugadores pidieron la acción.
 */
export function hayAcuerdo(accion) {
  return votosPropios.has(accion) && votosRival.has(accion);
}

/** Borra todos los votos (tras ejecutar una acción o al cambiar de partida). */
export function limpiar() {
  votosPropios.clear();
  votosRival.clear();
}

/**
 * @returns {string} Aviso de la primera acción pedida solo por uno de los dos,
 *   o "" si no hay ninguna pendiente.
 */
export function textoEstado() {
  for (const accion of ACCIONES) {
    const propio = votosPropios.has(accion);
    if (propio !== votosRival.has(accion)) {
      return propio ? TEXTOS[accion].propio : TEXTOS[accion].rival;
    }
  }
  return "";
}

