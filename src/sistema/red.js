//---------------------------------------------------------------------------
//                              IMPORTS
//---------------------------------------------------------------------------
import { SEGUNDO } from "../utils.js";

//---------------------------------------------------------------------------
//                              CONSTANTES
//---------------------------------------------------------------------------
/**
 * PeerJS con versión fijada. Se importa solo al entrar en el modo online, así
 * el resto del juego no depende de este CDN.
 */
const URL_PEERJS = "https://esm.sh/peerjs@1.5.5";
/** Prefijo de los IDs en el servidor público de PeerJS, para no chocar con otras apps. */
const PREFIJO_SALA = "ksaplay-pingpong-";
/** Letras posibles del código de sala (sin I ni O, que se confunden con 1 y 0). */
const LETRAS_CODIGO = "ABCDEFGHJKLMNPQRSTUVWXYZ";
/** Cantidad de letras del código de sala. */
export const LARGO_CODIGO = 4;
/** Parámetro de la URL con el que un enlace de invitación lleva el código. */
export const PARAMETRO_SALA = "sala";
/** Intentos de crear una sala si el código sorteado ya está en uso. */
const INTENTOS_CREAR_SALA = 5;
/** Cada cuánto se envía un latido para que el rival sepa que seguimos conectados. */
const INTERVALO_LATIDO = SEGUNDO;
/** Silencio máximo del rival antes de darlo por desconectado. */
const TIEMPO_SIN_RESPUESTA = 5 * SEGUNDO;
/**
 * Silencio tolerado mientras alguno de los dos tiene el juego en segundo plano:
 * el navegador puede frenar sus temporizadores y retrasar los latidos.
 */
const TIEMPO_SIN_RESPUESTA_AUSENTE = 60 * SEGUNDO;
/** Tiempo máximo para conectar con el servidor o con la sala. */
const TIEMPO_CONEXION = 10 * SEGUNDO;
/** Margen para que el aviso de cierre llegue al rival antes de destruir el peer. */
const RETRASO_DESTRUIR = SEGUNDO / 2;
/** Opciones de la conexión de datos: mensajes ordenados, sin pérdidas, en JSON. */
const OPCIONES_CONEXION = { reliable: true, serialization: "json" };
/**
 * Canal rápido para el estado de la partida, sobre la misma conexión WebRTC:
 * sin orden ni reenvíos, así un paquete perdido no retrasa a los siguientes
 * (el siguiente estado ya lo reemplaza). Lo crean los dos lados con el mismo
 * `id` (`negotiated`), sin renegociar; el id es alto para no chocar con el
 * canal de PeerJS.
 */
const OPCIONES_CANAL_RAPIDO = {
  negotiated: true,
  id: 100,
  ordered: false,
  maxRetransmits: 0,
};
const LATIDO = { tipo: "latido" };

/**
 * Tipos de error que ve la interfaz (que tiene un texto para cada uno), más
 * "cancelada", que la interfaz ignora.
 * @typedef {"salaNoEncontrada" | "navegadorIncompatible" | "salaNoCreada" | "tiempoAgotado" | "sinConexion" | "cancelada"} TipoError
 */

/** @type {Record<string, TipoError>} Tipo propio de cada error de PeerJS que se distingue. */
const TIPOS_ERROR_PEERJS = {
  "peer-unavailable": "salaNoEncontrada",
  "browser-incompatible": "navegadorIncompatible",
  "unavailable-id": "salaNoCreada",
};

//---------------------------------------------------------------------------
//                                ESTADO
//---------------------------------------------------------------------------
/** Clase `Peer` de PeerJS, una vez cargada. */
let ClasePeer = null;
/** Peer propio (registrado en el servidor de PeerJS), o `null` si no hay ninguno. */
let peer = null;
/** Conexión de datos abierta con el rival, o `null`. */
let conexion = null;
/** @type {RTCDataChannel | null} Canal rápido (ver {@link OPCIONES_CANAL_RAPIDO}). */
let canalRapido = null;
/** Número del último mensaje rápido enviado. */
let secuenciaEnviada = 0;
/** Número del último mensaje rápido recibido: los anteriores que lleguen tarde se descartan. */
let secuenciaRecibida = 0;
let idLatido;
/** Marca de tiempo del último mensaje recibido del rival. */
let ultimoMensaje = 0;
let toleranciaSilencio = TIEMPO_SIN_RESPUESTA;
/**
 * Aumenta en cada {@link cerrar}: una sala o conexión que termina de abrirse
 * después (el usuario canceló mientras esperaba) se descarta.
 */
let generacion = 0;

let alConectarCallback = () => {};
let alRecibirCallback = () => {};
let alDesconectarCallback = () => {};

//---------------------------------------------------------------------------
//                         FUNCIONES EXPORTADAS
//---------------------------------------------------------------------------
/**
 * Registra la sala con un código nuevo y queda esperando a un rival; cuando
 * se conecta se llama al callback de {@link alConectar}.
 * @returns {Promise<string>} Código de la sala.
 * @throws {Error} Con un mensaje listo para mostrar en la interfaz.
 */
export async function crearSala() {
  cerrar();
  const propia = generacion;
  await cargarPeerJS();

  let peerSala;
  for (let intento = 1; !peerSala; intento++) {
    try {
      peerSala = await abrirPeer(propia, PREFIJO_SALA + generarCodigo());
    } catch (error) {
      if (error.tipo !== "salaNoCreada" || intento === INTENTOS_CREAR_SALA) {
        throw error;
      }
    }
  }
  peer = peerSala;

  peerSala.on("connection", (nueva) => {
    // La sala es para dos: cualquier conexión extra se rechaza
    if (conexion || peer !== peerSala) {
      nueva.close();
      return;
    }
    nueva.on("open", () => {
      prepararConexion(nueva);
      alConectarCallback();
    });
  });
  // Si se pierde el servidor mientras se espera, sin él no llegarían rivales
  peerSala.on("disconnected", () => {
    if (peer === peerSala && !conexion) peerSala.reconnect();
  });

  return peer.id.slice(PREFIJO_SALA.length);
}

/**
 * Se conecta a la sala de otro jugador.
 * @param {string} codigo Código de la sala (ya normalizado).
 * @returns {Promise<void>} Se resuelve cuando la conexión está abierta.
 * @throws {Error} Con un mensaje listo para mostrar en la interfaz.
 */
export async function unirseSala(codigo) {
  cerrar();
  const propia = generacion;
  await cargarPeerJS();
  const peerPropio = await abrirPeer(propia);
  peer = peerPropio;

  const nueva = peerPropio.connect(PREFIJO_SALA + codigo, OPCIONES_CONEXION);
  try {
    await conLimiteDeTiempo(
      new Promise((resolver, rechazar) => {
        nueva.on("open", resolver);
        // "peer-unavailable" (sala inexistente) llega por el peer, no por la conexión
        peerPropio.on("error", (error) => rechazar(errorPeerJS(error)));
      })
    );
    comprobarVigente(propia);
  } catch (error) {
    if (peer === peerPropio) cerrar();
    throw error;
  }
  prepararConexion(nueva);
}

/**
 * Envía un mensaje al rival, si hay conexión.
 * @param {Object} mensaje Objeto serializable a JSON con una propiedad `tipo`.
 */
export function enviar(mensaje) {
  if (conexion?.open) conexion.send(mensaje);
}

/**
 * Envía un mensaje que el siguiente reemplaza (estado de la partida, posición
 * de una barra): puede perderse y no espera a los anteriores. Mientras el
 * canal rápido no esté abierto, usa el normal.
 * @param {Object} mensaje Objeto serializable a JSON con una propiedad `tipo`.
 */
export function enviarRapido(mensaje) {
  if (canalRapido?.readyState !== "open") {
    enviar(mensaje);
    return;
  }
  canalRapido.send(
    JSON.stringify({ ...mensaje, secuencia: ++secuenciaEnviada })
  );
}

/**
 * Cierra la conexión y la sala sin avisar a {@link alDesconectar}.
 */
export function cerrar() {
  generacion++;
  clearInterval(idLatido);
  toleranciaSilencio = TIEMPO_SIN_RESPUESTA;
  canalRapido?.close();
  canalRapido = null;
  // `flush` envía lo pendiente y un aviso de cierre: el rival nota la salida al instante
  conexion?.close({ flush: true });
  conexion = null;
  if (peer) {
    const peerViejo = peer;
    peer = null;
    setTimeout(() => peerViejo.destroy(), RETRASO_DESTRUIR);
  }
}

/**
 * @returns {boolean} `true` si hay una sala creada, una conexión en curso o abierta.
 */
export function estaActiva() {
  return peer !== null;
}

/**
 * Amplía el silencio tolerado mientras alguno tiene el juego en segundo plano.
 * Al cambiar, vuelve a contar desde ahora: al regresar de segundo plano los
 * mensajes del rival pueden no haberse procesado todavía.
 * @param {boolean} ausente `true` si alguno de los dos está ausente.
 */
export function setRivalesAusentes(ausente) {
  toleranciaSilencio = ausente
    ? TIEMPO_SIN_RESPUESTA_AUSENTE
    : TIEMPO_SIN_RESPUESTA;
  ultimoMensaje = performance.now();
}

/**
 * Convierte lo que escribió el usuario en un código de sala válido.
 * @param {string} texto Texto escrito o recibido en el enlace.
 * @returns {string | null} Código en mayúsculas, o `null` si no es válido.
 */
export function normalizarCodigo(texto) {
  const codigo = texto.trim().toUpperCase();
  const valido =
    codigo.length === LARGO_CODIGO &&
    [...codigo].every((letra) => LETRAS_CODIGO.includes(letra));
  return valido ? codigo : null;
}

/**
 * Enlace de invitación que abre el juego y se une directamente a la sala.
 * @param {string} codigo Código de la sala.
 * @returns {string}
 */
export function enlaceSala(codigo) {
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set(PARAMETRO_SALA, codigo);
  return url.href;
}

/**
 * Registra la función que se llama cuando un rival entra en la sala creada.
 * @param {() => void} callback
 */
export function alConectar(callback) {
  alConectarCallback = callback;
}

/**
 * Registra la función que recibe cada mensaje del rival (los latidos no llegan).
 * @param {(mensaje: Object) => void} callback
 */
export function alRecibir(callback) {
  alRecibirCallback = callback;
}

/**
 * Registra la función que se llama cuando se pierde la conexión con el rival.
 * @param {() => void} callback
 */
export function alDesconectar(callback) {
  alDesconectarCallback = callback;
}

//---------------------------------------------------------------------------
//                          FUNCIONES INTERNAS
//---------------------------------------------------------------------------
/** Importa PeerJS la primera vez que se necesita. */
async function cargarPeerJS() {
  if (ClasePeer) return;
  try {
    ({ Peer: ClasePeer } = await import(URL_PEERJS));
  } catch {
    throw crearError("sinConexion");
  }
}

/**
 * Registra un peer en el servidor de PeerJS.
 * @param {number} propia {@link generacion} de la operación que lo pide.
 * @param {string} [id] ID pedido; sin él, el servidor asigna uno al azar.
 * @returns {Promise<Object>} El peer, ya abierto.
 */
async function abrirPeer(propia, id) {
  comprobarVigente(propia);
  const nuevo = new ClasePeer(id);
  try {
    await conLimiteDeTiempo(
      new Promise((resolver, rechazar) => {
        nuevo.on("open", resolver);
        nuevo.on("error", (error) => rechazar(errorPeerJS(error)));
      })
    );
    comprobarVigente(propia);
    return nuevo;
  } catch (error) {
    nuevo.destroy();
    throw error;
  }
}

/**
 * Lanza un error si desde que empezó la operación se llamó a {@link cerrar}.
 * @param {number} propia {@link generacion} al empezar la operación.
 */
function comprobarVigente(propia) {
  if (propia !== generacion) throw crearError("cancelada");
}

/**
 * Deja lista una conexión abierta: mensajes, cierre y latidos.
 * @param {Object} nueva `DataConnection` de PeerJS ya abierta.
 */
function prepararConexion(nueva) {
  conexion = nueva;
  ultimoMensaje = performance.now();

  nueva.on("data", (mensaje) => {
    ultimoMensaje = performance.now();
    if (mensaje?.tipo !== LATIDO.tipo) alRecibirCallback(mensaje);
  });

  secuenciaEnviada = 0;
  secuenciaRecibida = 0;
  canalRapido = nueva.peerConnection.createDataChannel(
    "rapido",
    OPCIONES_CANAL_RAPIDO
  );
  canalRapido.onmessage = ({ data }) => {
    const mensaje = JSON.parse(data);
    // Sin orden garantizado: uno más viejo que el último recibido ya no sirve
    if (mensaje.secuencia <= secuenciaRecibida) return;
    secuenciaRecibida = mensaje.secuencia;
    ultimoMensaje = performance.now();
    alRecibirCallback(mensaje);
  };
  nueva.on("close", () => perderConexion(nueva));
  nueva.on("error", () => perderConexion(nueva));

  idLatido = setInterval(() => {
    enviar(LATIDO);
    if (performance.now() - ultimoMensaje > toleranciaSilencio) {
      perderConexion(nueva);
    }
  }, INTERVALO_LATIDO);
}

/**
 * Cierra todo y avisa, salvo que esa conexión ya no sea la actual (p. ej. un
 * `close` que llega después de un {@link cerrar} propio).
 * @param {Object} afectada Conexión que falló.
 */
function perderConexion(afectada) {
  if (afectada !== conexion) return;
  cerrar();
  alDesconectarCallback();
}

/**
 * Rechaza la promesa si no se resuelve en {@link TIEMPO_CONEXION}.
 * @template T
 * @param {Promise<T>} promesa
 * @returns {Promise<T>}
 */
function conLimiteDeTiempo(promesa) {
  let idEspera;
  const espera = new Promise((_, rechazar) => {
    idEspera = setTimeout(
      () => rechazar(crearError("tiempoAgotado")),
      TIEMPO_CONEXION
    );
  });
  return Promise.race([promesa, espera]).finally(() => clearTimeout(idEspera));
}

/**
 * Crea un error de red. Solo lleva el tipo: el texto lo pone la interfaz en su idioma.
 * @param {TipoError} tipo
 * @returns {Error & { tipo: TipoError }}
 */
function crearError(tipo) {
  return Object.assign(new Error(tipo), { tipo });
}

/**
 * Traduce un error de PeerJS a uno propio; los que no se distinguen son "sin conexión".
 * @param {{ type: string }} error Error emitido por PeerJS.
 * @returns {Error & { tipo: TipoError }}
 */
function errorPeerJS(error) {
  return crearError(TIPOS_ERROR_PEERJS[error.type] ?? "sinConexion");
}

/** @returns {string} Código de sala al azar. */
function generarCodigo() {
  let codigo = "";
  for (let i = 0; i < LARGO_CODIGO; i++) {
    codigo += LETRAS_CODIGO[Math.floor(Math.random() * LETRAS_CODIGO.length)];
  }
  return codigo;
}
