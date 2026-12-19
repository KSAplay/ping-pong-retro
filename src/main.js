//---------------------------------------------------------------------------
//                              IMPORTS
//---------------------------------------------------------------------------
import * as sonido from "./sistema/sonido.js";
import * as teclado from "./entradas/teclado.js";
import * as touch from "./entradas/touch.js";
import * as render from "./sistema/render.js";
import * as red from "./sistema/red.js";
import * as barraIA from "./juego/maquina.js";
import * as votacion from "./juego/votacion.js";
import * as idioma from "./sistema/idioma.js";
import { t } from "./sistema/idioma.js";
import { barra1, barra2, pelota } from "./juego/objetos.js";
import { SEGUNDO, numeroAleatorio, esMovil, esVertical } from "./utils.js";

//---------------------------------------------------------------------------
//                             CONSTANTES
//---------------------------------------------------------------------------
/** Duración (ms) de un frame a 60 fps: referencia de la velocidad de las barras. */
const FRAME_60 = SEGUNDO / 60;
/** Máximo de ms simulados por frame, para que la pelota no salte tras una pausa. */
const MAX_TIME_DELTA = 50;
/** Separación (px) entre cada borde lateral y su barra. */
const DISTANCIA_BARRAS = 40;
/** Puntos necesarios para ganar la partida. */
const META_PUNTAJE = 5;
/** Lado (px) de la pelota en escritorio. */
const TAMANO_PELOTA = 15;
/** Escala de la pelota y del grosor de las barras en móvil. */
const ESCALA_MOVIL_PELOTA = 0.6;
const ESCALA_MOVIL_BARRA = 0.8;
/** Mitad visible del borde de la mesa (ver `render.grosorBorde`). */
const MITAD_BORDE = render.grosorBorde / 2;
/** Clave con la que se marca en `history.state` la entrada propia del juego. */
const CLAVE_HISTORIAL = "pingPong";
/** Repositorio del proyecto: lo abre DAR ESTRELLA y SALIR va a él si no puede cerrar la pestaña. */
const URL_REPOSITORIO = "https://github.com/KSAplay/ping-pong-retro";
/**
 * Espera (ms) tras pedir cerrar la pestaña antes de ir al repositorio: si el
 * navegador la cierra, esta espera nunca termina.
 */
const ESPERA_CIERRE_PESTANA = 200;
/** Versión del protocolo online: con versiones distintas no se puede jugar. */
const VERSION_PROTOCOLO = 2;
/** Tiempo que se muestra, al empezar una partida online, qué barra es la propia. */
const DURACION_AVISO_LADO = 3 * SEGUNDO;
/**
 * Intervalo mínimo (ms) entre envíos de estado o barra: con pantallas de 120 o
 * 144 Hz no se envía en todos los frames. El margen evita saltarse frames a
 * 60 Hz por pequeñas variaciones del tiempo de frame.
 */
const INTERVALO_ENVIO = SEGUNDO / 60;
const MARGEN_ENVIO = 2;
/**
 * Fracción de la diferencia que se corrige por frame a 60 fps, online, en lo
 * que llega del rival (pelota en el invitado, barra rival en ambos). Evita los
 * tirones de los mensajes que llegan a ritmo irregular.
 */
const SUAVIZADO_RED = 0.5;
/** Diferencia (fracción del ancho) a partir de la cual la pelota salta sin suavizar (p. ej. tras un punto). */
const MAX_CORRECCION_SUAVE = 0.15;
/** Duración (ms) de una subida y bajada completa de la mano de la guía táctil. */
const PERIODO_DEMO = 2.5 * SEGUNDO;
/** Recorrido de la mano de la guía táctil: fracción del alto a cada lado del centro. */
const AMPLITUD_DEMO = 0.3;
/** Distancia de la mano de la guía táctil a su borde lateral, en fracción del ancho. */
const DISTANCIA_MANO = 0.2;

/** Elementos del DOM que el juego manipula. */
const ui = {
  interfaz: document.querySelector(".interfaz"),
  avisoGirar: document.querySelector(".aviso-girar-pantalla"),
  puntajeJugando: document.querySelector(".puntaje-jugando"),
  gameOver: document.querySelector(".game-over"),
  pausa: document.querySelector(".pausa"),
  ganador: document.querySelector(".ganador"),
  menuPrincipal: document.querySelector(".menu-principal"),
  menuMultijugador: document.querySelector(".menu-multijugador"),
  menuOnline: document.querySelector(".menu-online"),
  menuCrearSala: document.querySelector(".menu-crear-sala"),
  menuUnirse: document.querySelector(".menu-unirse"),
  menuComoJugar: document.querySelector(".menu-como-jugar"),
  menuOpciones: document.querySelector(".menu-opciones"),
  guiaDesktop: document.querySelector(".contenedor-guia-desktop"),
  guiaMovil: document.querySelector(".contenedor-guia-movil"),
  checkPantallaCompleta: document.querySelector(".screen"),
  mensajeOnline: document.querySelector(".mensaje-online"),
  codigoSala: document.querySelector(".codigo-sala"),
  estadoCrearSala: document.querySelector(".estado-crear-sala"),
  botonCompartir: document.querySelector(".boton-compartir"),
  campoCodigo: document.querySelector(".campo-codigo"),
  estadoUnirse: document.querySelector(".estado-unirse"),
  avisoOnline: document.querySelector(".aviso-online"),
};

/** Capas superpuestas al canvas; solo una se muestra a la vez. */
const PANTALLAS = [
  ui.interfaz,
  ui.avisoGirar,
  ui.puntajeJugando,
  ui.gameOver,
  ui.pausa,
];

/** Menús donde se espera o se busca rival: al salir de ellos se cierra la conexión. */
const MENUS_SALA = [ui.menuCrearSala, ui.menuUnirse];

/**
 * Sonidos de la física de la partida, por nombre: el anfitrión los envía al
 * invitado con cada estado.
 */
const SONIDOS_PARTIDA = {
  reboteBorde: sonido.reboteBorde,
  reboteBarra: sonido.reboteBarra,
  punto: sonido.punto,
};

/**
 * @typedef {Object} Jugador
 * @property {typeof barra1} barra Barra que controla.
 * @property {1 | 2} numero Número del jugador (1 = izquierda): para los textos de ganador y de lado.
 * @property {number} puntaje Puntos en la partida actual.
 * @property {HTMLElement} marcador Marcador durante la partida.
 * @property {HTMLElement} marcadorFinal Marcador de la pantalla de Game Over.
 * @property {string} teclaArriba Tecla para subir.
 * @property {string} teclaAbajo Tecla para bajar.
 * @property {1 | -1} sentido Hacia dónde mira su cara frontal (1 = derecha, -1 = izquierda).
 * @property {"izquierda" | "derecha"} direccionEntrante Dirección de la pelota cuando va hacia su barra.
 * @property {"izquierda" | "derecha"} direccionSaliente Dirección de la pelota tras golpear su barra.
 */

/** @type {[Jugador, Jugador]} */
const jugadores = [
  {
    barra: barra1,
    numero: 1,
    puntaje: 0,
    marcador: document.querySelector(".puntaje-1"),
    marcadorFinal: document.querySelector(".puntaje-final-1"),
    teclaArriba: "w",
    teclaAbajo: "s",
    sentido: 1,
    direccionEntrante: "izquierda",
    direccionSaliente: "derecha",
  },
  {
    barra: barra2,
    numero: 2,
    puntaje: 0,
    marcador: document.querySelector(".puntaje-2"),
    marcadorFinal: document.querySelector(".puntaje-final-2"),
    teclaArriba: "ArrowUp",
    teclaAbajo: "ArrowDown",
    sentido: -1,
    direccionEntrante: "derecha",
    direccionSaliente: "izquierda",
  },
];
const [jugador1, jugador2] = jugadores;

/**
 * Foto de una partida en proporciones del canvas, para conservarla al
 * redimensionar y para enviarla al invitado (cuya pantalla puede medir
 * distinto). Las velocidades de la pelota escalan con el ancho.
 * @typedef {Object} EstadoPartida
 * @property {number} pelotaX X de la pelota / ancho.
 * @property {number} pelotaY Y de la pelota / alto.
 * @property {number} velocidadX Velocidad X de la pelota / ancho.
 * @property {number} velocidadY Velocidad Y de la pelota / ancho.
 * @property {"izquierda" | "derecha"} direccionX
 * @property {"arriba" | "abajo"} direccionY
 * @property {number[]} barrasY Y de cada barra / alto.
 * @property {number[]} puntajes Puntaje de cada jugador.
 */

/**
 * Acciones de la partida que en el modo online se votan. `permitida` indica si
 * el estado actual admite ejecutarla (el anfitrión lo comprueba al haber acuerdo).
 * @type {Record<votacion.AccionVotable, { ejecutar: () => void, permitida: () => boolean }>}
 */
const ACCIONES_PARTIDA = {
  pausa: {
    ejecutar: () => {
      pausar();
      sonido.reproducir(sonido.pressBoton);
    },
    permitida: () => render.estaJugando && !estaPausado,
  },
  continuar: {
    ejecutar: reanudar,
    permitida: () => estaPausado,
  },
  reiniciar: {
    ejecutar: reintentar,
    permitida: () => estaPausado || enGameOver,
  },
};

/**
 * Respuesta a cada tipo de mensaje del rival.
 * @type {Record<string, (mensaje: Object) => void>}
 */
const MANEJADORES_MENSAJES = {
  hola: ({ version, ausente }) => {
    if (version !== VERSION_PROTOCOLO) {
      terminarOnline(t("online.versionDistinta"));
      return;
    }
    rivalAusente = ausente;
    actualizarAusencias();
  },
  // Anfitrión → invitado, por el canal rápido
  estado: (estado) => {
    if (render.estaJugando) aplicarEstadoAnfitrion(estado);
  },
  // Anfitrión → invitado, por el canal fiable (un sonido perdido no vuelve)
  sonidos: ({ nombres }) =>
    nombres.forEach((nombre) => sonido.reproducir(SONIDOS_PARTIDA[nombre])),
  // Invitado → anfitrión, por el canal rápido
  barra: ({ y }) => {
    if (modo === "anfitrion") yBarraRival = y;
  },
  voto: ({ accion, valor }) => {
    votacion.recibirVoto(accion, valor);
    comprobarAcuerdo();
    actualizarAviso();
  },
  // Anfitrión → invitado: los dos votaron y la acción se ejecuta
  accion: ({ accion }) => ejecutarAccion(accion),
  // Lleva los puntajes: el último estado pudo perderse por el canal rápido
  fin: ({ ganador, puntajes }) => {
    actualizarPuntajes(puntajes);
    gameOver(jugadores[ganador]);
  },
  ausente: ({ valor }) => {
    rivalAusente = valor;
    actualizarAusencias();
  },
  salir: () => terminarOnline(t("online.rivalSalio")),
};

//---------------------------------------------------------------------------
//                               ESTADO
//---------------------------------------------------------------------------
/**
 * Cómo se juega la partida: contra la IA, dos en el mismo dispositivo, u
 * online como anfitrión (jugador 1, simula la física) o invitado (jugador 2).
 * @typedef {"ia" | "local" | "anfitrion" | "invitado"} ModoJuego
 */
/** @type {ModoJuego} */
let modo = "local";
let juegoIniciado = false; // gameStart() ya se ejecutó
let idFrameJuego; // id de requestAnimationFrame del bucle de la partida
let idFrameGuia; // id de requestAnimationFrame de la guía "Cómo jugar"
let estaMostrandoGuia = false;
let estaPausado = false;
let enGameOver = false;
let ignorarPopstate = false; // el próximo popstate lo provocó history.back() propio
let lastTick = 0; // marca de tiempo del frame anterior del juego
let lastTickGuia = 0; // marca de tiempo del frame anterior de la guía
/** Menús abiertos antes del actual, para el botón REGRESAR. @type {HTMLElement[]} */
const pilaMenus = [];
// Rango de velocidad (px/ms) que toma la pelota al golpear una barra
let minVelocidadX, maxVelocidadX, minVelocidadY, maxVelocidadY;

// --- Online ---
/** Sonidos de este frame que el anfitrión enviará al invitado. @type {string[]} */
const sonidosPendientes = [];
/** El jugador tiene el juego en segundo plano o la pantalla en vertical. */
let estoyAusente = false;
let rivalAusente = false;
/** Marca de tiempo del último estado o barra enviado (ver {@link INTERVALO_ENVIO}). */
let ultimoEnvio = 0;
/** Última Y (proporción del alto) recibida de la barra del rival, o `null`. */
let yBarraRival = null;
/** Diferencia (px) entre la pelota predicha por el invitado y la del anfitrión, que se corrige poco a poco. */
const correccionPelota = { x: 0, y: 0 };
let avisoLadoVisible = false;
let idAvisoLado;

//---------------------------------------------------------------------------
//                       FUNCIÓN INICIAL DEL JUEGO
//---------------------------------------------------------------------------
/**
 * Inicializa los sistemas (sonido, render, entradas) y dibuja la mesa.
 * Solo se ejecuta una vez: llamarla de nuevo duplicaría los listeners.
 */
function gameStart() {
  if (juegoIniciado) return;
  juegoIniciado = true;
  sonido.init();
  render.init();
  teclado.init();
  touch.init();
  setValoresIniciales();
  render.limpiar();
  render.renderizar();
  unirseDesdeEnlace();
}

//---------------------------------------------------------------------------
//                       FUNCIONES BUCLE DEL JUEGO
//---------------------------------------------------------------------------
/**
 * Un frame de la partida: dibuja, mueve pelota y barras, resuelve colisiones
 * y puntos, y programa el siguiente frame mientras nadie haya ganado. Online,
 * solo lo ejecuta el anfitrión, que envía el resultado al invitado.
 * @param {DOMHighResTimeStamp} time Marca de tiempo de requestAnimationFrame.
 */
function gameLoop(time) {
  render.limpiar();
  render.renderizar();

  const timeDelta = calcularDelta(time, lastTick);
  lastTick = time;

  moverPelota(timeDelta);
  procesarEntradaJugadores(timeDelta / FRAME_60, modo);
  rebotarEnBordes();
  jugadores.forEach(rebotarEnBarra);
  comprobarPuntos();

  const ganador = jugadores.find((j) => j.puntaje === META_PUNTAJE);
  if (modo === "anfitrion") enviarEstado(time, ganador);
  if (ganador) {
    gameOver(ganador);
  } else {
    idFrameJuego = requestAnimationFrame(gameLoop);
  }
}

/**
 * Un frame del invitado: dibuja, mueve su barra en local (para que responda
 * sin retraso) y la envía. La pelota se predice entre los estados del
 * anfitrión, que es quien decide golpes y puntos, y se va corrigiendo hacia
 * ellos sin saltos.
 * @param {DOMHighResTimeStamp} time Marca de tiempo de requestAnimationFrame.
 */
function bucleInvitado(time) {
  render.limpiar();
  render.renderizar();

  const timeDelta = calcularDelta(time, lastTick);
  const factor = timeDelta / FRAME_60;
  lastTick = time;

  moverPelota(timeDelta);
  corregirPelota(factor);
  rebotarEnBordes();
  procesarEntradaJugadores(factor, modo);
  enviarBarra(time);

  idFrameJuego = requestAnimationFrame(bucleInvitado);
}

//---------------------------------------------------------------------------
//                       FUNCIÓN FINAL DEL JUEGO
//---------------------------------------------------------------------------
/**
 * Detiene la partida y muestra la pantalla de Game Over con el ganador.
 * @param {Jugador} ganador Jugador que llegó a la meta.
 */
function gameOver(ganador) {
  cancelAnimationFrame(idFrameJuego);
  render.setJugando(false);
  enGameOver = true;
  votacion.limpiar();
  centrarBarras();
  render.limpiar();
  render.renderizar();

  jugadores.forEach((j) => (j.marcadorFinal.textContent = j.puntaje));
  ui.ganador.textContent = textoGanador(ganador);
  mostrarPantalla(ui.gameOver);
  sonido.reproducir(sonido.terminarJuego);
  actualizarAviso();
}

//---------------------------------------------------------------------------
//                       LÓGICA DE LA PARTIDA
//---------------------------------------------------------------------------
/** Oculta el menú y arranca el bucle de la partida. */
function empezar() {
  render.setJugando(true);
  mostrarPantalla(ui.puntajeJugando);
  sincronizarBucle();
  sonido.reproducir(sonido.iniciarJuego);
  if (esOnline()) mostrarAvisoLado();
  sincronizarHistorial();
}

/**
 * Arranca o detiene el bucle de la partida según el estado: corre mientras
 * haya partida, sin pausa y (online) con los dos jugadores presentes.
 */
function sincronizarBucle() {
  cancelAnimationFrame(idFrameJuego);
  if (render.estaJugando && !estaPausado && !hayAusentes()) {
    lastTick = 0; // el primer frame no simula el tiempo que estuvo detenido
    idFrameJuego = requestAnimationFrame(
      modo === "invitado" ? bucleInvitado : gameLoop
    );
  }
}

/**
 * Restablece puntajes, velocidades y posiciones según el tamaño actual del
 * canvas, y detiene cualquier bucle (partida o guía) en curso.
 */
function setValoresIniciales() {
  cancelAnimationFrame(idFrameJuego);
  detenerGuia();
  estaPausado = false;
  enGameOver = false;
  lastTick = 0;
  ultimoEnvio = 0;
  yBarraRival = null;
  correccionPelota.x = correccionPelota.y = 0;
  sonidosPendientes.length = 0;
  render.setJugando(false);

  jugadores.forEach((j) => {
    j.puntaje = 0;
    j.marcador.textContent = 0;
  });

  ajustarDimensiones();
  centrarBarras();

  const ancho = render.canvasAncho;
  pelota.setX(ancho / 2);
  pelota.setY(render.canvasAlto / 2);
  pelota.setVelocidadX((ancho * 0.4) / SEGUNDO);
  pelota.setVelocidadY((ancho * 0.4) / SEGUNDO);
  pelota.setDireccionX(numeroAleatorio(0, 1) ? "izquierda" : "derecha");
  pelota.setDireccionY(numeroAleatorio(0, 1) ? "arriba" : "abajo");
}

/**
 * Ajusta al tamaño actual del canvas todo lo que depende de él: rango de
 * velocidades de la pelota, posición X, tamaño y velocidad de las barras, y
 * tamaño de la pelota.
 */
function ajustarDimensiones() {
  const ancho = render.canvasAncho;
  const alto = render.canvasAlto;
  minVelocidadX = (ancho * 0.4) / SEGUNDO;
  maxVelocidadX = (ancho * 0.7) / SEGUNDO;
  minVelocidadY = (ancho * 0.2) / SEGUNDO;
  maxVelocidadY = (ancho * 0.7) / SEGUNDO;

  // --- Barras ---
  const movil = esMovil();
  barra1.setX(DISTANCIA_BARRAS);
  barra2.setX(ancho - DISTANCIA_BARRAS);
  for (const barra of [barra1, barra2]) {
    barra.setLargo(alto / 6);
    barra.setAncho(render.grosorBorde * (movil ? ESCALA_MOVIL_BARRA : 1));
    barra.setColor("white");
    barra.setVelocidad((alto * 20) / SEGUNDO); // px por frame a 60 fps
  }

  // --- Pelota ---
  pelota.setColor("white");
  pelota.setRadio(TAMANO_PELOTA * (movil ? ESCALA_MOVIL_PELOTA : 1));
}

/**
 * Calcula los ms transcurridos desde el frame anterior, limitados a
 * {@link MAX_TIME_DELTA} (p. ej. al volver a la pestaña tras minutos).
 * @param {DOMHighResTimeStamp} time Marca de tiempo actual.
 * @param {number} anterior Marca del frame anterior (0 si es el primero).
 * @returns {number} Milisegundos a simular.
 */
function calcularDelta(time, anterior) {
  return anterior ? Math.min(time - anterior, MAX_TIME_DELTA) : 0;
}

/**
 * Avanza la pelota según su velocidad y dirección.
 * @param {number} timeDelta Milisegundos transcurridos.
 */
function moverPelota(timeDelta) {
  const signoX = pelota.getDireccionX() === "izquierda" ? -1 : 1;
  const signoY = pelota.getDireccionY() === "arriba" ? -1 : 1;
  pelota.setX(pelota.getX() + signoX * pelota.getVelocidadX() * timeDelta);
  pelota.setY(pelota.getY() + signoY * pelota.getVelocidadY() * timeDelta);
}

/**
 * Mueve las barras que se controlan en este dispositivo según el modo.
 * @param {number} factor Factor de tiempo del frame (1 = 60 fps).
 * @param {ModoJuego} modoEntrada Modo con el que se interpretan las entradas.
 */
function procesarEntradaJugadores(factor, modoEntrada) {
  switch (modoEntrada) {
    case "ia":
      moverBarraHumana(jugador1, factor);
      barraIA.moverBarra2(factor);
      break;
    case "local":
      moverBarraHumana(jugador1, factor);
      moverBarraHumana(jugador2, factor);
      break;
    default:
      // Online cada uno mueve solo su barra, con cualquiera de los dos juegos
      // de teclas; la del rival llega por la red
      moverBarraHumana(jugadorPropio(), factor, jugadores);
      acercarBarraRival(factor);
  }
}

/**
 * Mueve la barra de un jugador con el teclado y luego con sus toques.
 * @param {Jugador} jugador
 * @param {number} factor Factor de tiempo del frame (1 = 60 fps).
 * @param {Jugador[]} [controles] Jugadores cuyas teclas mueven esta barra.
 */
function moverBarraHumana(jugador, factor, controles = [jugador]) {
  const { barra } = jugador;
  const pulsa = (tecla) =>
    controles.some((c) => teclado.estaPresionando(c[tecla]));
  if (pulsa("teclaArriba")) {
    barra.mover("arriba", factor);
  } else if (pulsa("teclaAbajo")) {
    barra.mover("abajo", factor);
  }

  const direccion = touch.direccionToque(barra, factor);
  if (direccion) barra.mover(direccion, factor);
}

/** Invierte la dirección vertical de la pelota si toca el borde superior o inferior. */
function rebotarEnBordes() {
  const mitadPelota = pelota.getRadio() / 2;

  if (
    pelota.getDireccionY() === "abajo" &&
    pelota.getY() + mitadPelota >= render.canvasAlto - MITAD_BORDE
  ) {
    pelota.setDireccionY("arriba");
    emitirSonido("reboteBorde");
  }
  if (
    pelota.getDireccionY() === "arriba" &&
    pelota.getY() - mitadPelota <= MITAD_BORDE
  ) {
    pelota.setDireccionY("abajo");
    emitirSonido("reboteBorde");
  }
}

/**
 * Si la pelota golpea la barra del jugador, la devuelve. La velocidad depende
 * del punto de impacto: en el centro sale más rápida en X y más recta; en los
 * extremos, más lenta en X y con más ángulo.
 * @param {Jugador} jugador
 */
function rebotarEnBarra(jugador) {
  const { barra, sentido } = jugador;
  if (pelota.getDireccionX() !== jugador.direccionEntrante) return;

  const mitadPelota = pelota.getRadio() / 2;
  const caraFrontal = barra.getX() + sentido * barra.getAncho();
  // Distancia máxima entre centros (vertical) para que haya contacto
  const alcance = barra.getLargo() / 2 + mitadPelota;
  const distanciaAlCentro = Math.abs(pelota.getY() - barra.getY());

  const tocaEnX =
    sentido * (pelota.getX() - barra.getX()) > 0 &&
    sentido * (caraFrontal - pelota.getX()) > -mitadPelota;
  const tocaEnY = distanciaAlCentro < alcance;
  if (!tocaEnX || !tocaEnY) return;

  const proporcion = distanciaAlCentro / alcance; // 0 = centro, 1 = extremo
  pelota.setDireccionX(jugador.direccionSaliente);
  pelota.setVelocidadY(
    proporcion * (maxVelocidadY - minVelocidadY) + minVelocidadY
  );
  pelota.setVelocidadX(
    (1 - proporcion) * (maxVelocidadX - minVelocidadX) + minVelocidadX
  );
  emitirSonido("reboteBarra");
}

/** Da el punto al jugador correspondiente si la pelota toca un borde lateral. */
function comprobarPuntos() {
  const mitadPelota = pelota.getRadio() / 2;
  // Borde derecho (detrás de la barra 2): punto para el jugador 1
  if (pelota.getX() + mitadPelota >= render.canvasAncho - MITAD_BORDE) {
    anotarPunto(jugador1);
  }
  // Borde izquierdo (detrás de la barra 1): punto para el jugador 2
  if (pelota.getX() - mitadPelota <= MITAD_BORDE) {
    anotarPunto(jugador2);
  }
}

/**
 * Suma un punto, actualiza el marcador y saca la pelota desde la barra del
 * jugador que anotó, con una velocidad aleatoria.
 * @param {Jugador} jugador Jugador que anota.
 */
function anotarPunto(jugador) {
  jugador.puntaje++;
  jugador.marcador.textContent = jugador.puntaje;
  // En el punto final suena el Game Over en su lugar
  if (jugador.puntaje !== META_PUNTAJE) {
    emitirSonido("punto");
  }

  const { barra, sentido } = jugador;
  pelota.setX(
    barra.getX() + sentido * (barra.getAncho() + pelota.getRadio() / 2)
  );
  pelota.setY(barra.getY());
  pelota.setVelocidadX(
    (render.canvasAncho * (numeroAleatorio(4, 7) / 10)) / SEGUNDO
  );
  pelota.setVelocidadY(
    (render.canvasAncho * (numeroAleatorio(2, 7) / 10)) / SEGUNDO
  );
}

/**
 * Reproduce un sonido de la partida. El anfitrión además lo envía al
 * invitado, cuya física es solo una predicción y por eso no suena.
 * @param {keyof typeof SONIDOS_PARTIDA} nombre
 */
function emitirSonido(nombre) {
  if (modo === "invitado") return;
  sonido.reproducir(SONIDOS_PARTIDA[nombre]);
  if (modo === "anfitrion") sonidosPendientes.push(nombre);
}

/**
 * @param {Jugador} ganador
 * @returns {string} Texto de la pantalla de Game Over.
 */
function textoGanador(ganador) {
  if (!esOnline()) return t("partida.gana", ganador.numero);
  return t(ganador === jugadorPropio() ? "partida.ganaste" : "partida.perdiste");
}

/** Coloca ambas barras a media altura. */
function centrarBarras() {
  barra1.setY(render.canvasAlto / 2);
  barra2.setY(render.canvasAlto / 2);
}

/**
 * Guarda la partida en proporciones del canvas actual.
 * @returns {EstadoPartida}
 */
function capturarPartida() {
  const ancho = render.canvasAncho;
  const alto = render.canvasAlto;
  return {
    pelotaX: pelota.getX() / ancho,
    pelotaY: pelota.getY() / alto,
    velocidadX: pelota.getVelocidadX() / ancho,
    velocidadY: pelota.getVelocidadY() / ancho,
    direccionX: pelota.getDireccionX(),
    direccionY: pelota.getDireccionY(),
    barrasY: jugadores.map((j) => j.barra.getY() / alto),
    puntajes: jugadores.map((j) => j.puntaje),
  };
}

/**
 * Restaura una partida guardada con {@link capturarPartida} sobre el canvas
 * actual (con las dimensiones ya ajustadas).
 * @param {EstadoPartida} partida
 */
function restaurarPartida(partida) {
  const ancho = render.canvasAncho;
  const alto = render.canvasAlto;
  pelota.setX(partida.pelotaX * ancho);
  pelota.setY(partida.pelotaY * alto);
  actualizarMovimientoPelota(partida);
  jugadores.forEach((j, i) => j.barra.setY(partida.barrasY[i] * alto));
  actualizarPuntajes(partida.puntajes);
}

/**
 * Copia la velocidad y la dirección de la pelota de una partida guardada.
 * @param {EstadoPartida} partida
 */
function actualizarMovimientoPelota(partida) {
  pelota.setVelocidadX(partida.velocidadX * render.canvasAncho);
  pelota.setVelocidadY(partida.velocidadY * render.canvasAncho);
  pelota.setDireccionX(partida.direccionX);
  pelota.setDireccionY(partida.direccionY);
}

/**
 * Pone los puntajes y sus marcadores.
 * @param {number[]} puntajes Puntaje de cada jugador.
 */
function actualizarPuntajes(puntajes) {
  jugadores.forEach((j, i) => {
    // Online llega un estado por frame: el DOM solo se toca si cambia
    if (j.puntaje === puntajes[i]) return;
    j.puntaje = puntajes[i];
    j.marcador.textContent = j.puntaje;
  });
}

/** Reescala la partida al nuevo tamaño de la ventana sin alterar su estado. */
function reescalarPartida() {
  const partida = capturarPartida();
  render.init();
  ajustarDimensiones();
  restaurarPartida(partida);
  correccionPelota.x = correccionPelota.y = 0;
}

//---------------------------------------------------------------------------
//                       PAUSA E HISTORIAL
//---------------------------------------------------------------------------
/** Congela la partida en curso y muestra el menú de pausa. */
function pausar() {
  if (!render.estaJugando || estaPausado) return;
  estaPausado = true;
  sincronizarBucle();
  render.limpiar();
  render.renderizar();
  mostrarPantalla(ui.pausa);
}

/** Cierra el menú de pausa y continúa la partida donde quedó. */
function reanudar() {
  if (!estaPausado) return;
  estaPausado = false;
  mostrarPantalla(ui.puntajeJugando);
  sincronizarBucle();
  sonido.reproducir(sonido.pressBoton);
}

/**
 * Pide pausar, continuar o reiniciar: sin conexión se hace al instante;
 * online es un voto (pedirla otra vez lo retira) y solo se ejecuta cuando la
 * piden los dos.
 * @param {votacion.AccionVotable} accion
 */
function solicitar(accion) {
  if (!esOnline()) {
    ACCIONES_PARTIDA[accion].ejecutar();
    return;
  }
  const valor = votacion.votar(accion);
  red.enviar({ tipo: "voto", accion, valor });
  sonido.reproducir(sonido.pressBoton);
  comprobarAcuerdo();
  actualizarAviso();
}

/**
 * Acción "atrás" (tecla Escape, o botón/gesto atrás del móvil): pausa o
 * reanuda la partida, sale del Game Over o vuelve de un submenú.
 */
function retroceder() {
  if (estaPausado) {
    solicitar("continuar");
  } else if (render.estaJugando) {
    solicitar("pausa");
  } else if (enGameOver) {
    salir();
  } else if (!ui.menuPrincipal.classList.contains("active")) {
    regresar();
  }
  sincronizarHistorial();
}

/** @returns {boolean} true si se está en el menú principal, sin partida ni Game Over. */
function estaEnInicio() {
  return (
    !render.estaJugando &&
    !enGameOver &&
    ui.menuPrincipal.classList.contains("active")
  );
}

/**
 * Mantiene una entrada propia en el historial mientras no se esté en el menú
 * principal, para que el botón/gesto "atrás" del móvil llame a
 * {@link retroceder} en vez de abandonar la página. En el inicio la retira,
 * así "atrás" vuelve a salir de la página como siempre.
 */
function sincronizarHistorial() {
  // Hay un history.back() propio en curso: history.state aún no se actualizó
  if (ignorarPopstate) return;
  const hayEntrada = history.state?.[CLAVE_HISTORIAL] === true;
  if (estaEnInicio()) {
    if (hayEntrada) {
      ignorarPopstate = true;
      history.back();
    }
  } else if (!hayEntrada) {
    history.pushState({ [CLAVE_HISTORIAL]: true }, "");
  }
}

//---------------------------------------------------------------------------
//                       MULTIJUGADOR ONLINE
//---------------------------------------------------------------------------
/** @returns {boolean} true si hay una partida online (como anfitrión o invitado). */
function esOnline() {
  return modo === "anfitrion" || modo === "invitado";
}

/** @returns {Jugador} Jugador que se controla en este dispositivo en el modo online. */
function jugadorPropio() {
  return modo === "invitado" ? jugador2 : jugador1;
}

/** @returns {Jugador} Jugador que se controla en el otro dispositivo en el modo online. */
function jugadorRival() {
  return modo === "invitado" ? jugador1 : jugador2;
}

/** @returns {boolean} true si, online, alguno de los dos está ausente. */
function hayAusentes() {
  return esOnline() && (estoyAusente || rivalAusente);
}

/**
 * Empieza la partida online en cuanto los dos están conectados.
 * @param {"anfitrion" | "invitado"} rol
 */
function iniciarPartidaOnline(rol) {
  modo = rol;
  votacion.limpiar();
  rivalAusente = false;
  // El anfitrión pudo dejar la página en segundo plano mientras compartía el código
  estoyAusente = document.hidden || esVertical();
  red.setRivalesAusentes(estoyAusente);
  red.enviar({
    tipo: "hola",
    version: VERSION_PROTOCOLO,
    ausente: estoyAusente,
  });
  touch.setBarraFija(jugadorPropio().barra);
  setValoresIniciales();
  empezar();
}

/**
 * Envía al invitado los sonidos del frame, el estado (a lo sumo cada
 * {@link INTERVALO_ENVIO}) y, si alguien ganó, el final.
 * @param {DOMHighResTimeStamp} time Marca de tiempo del frame.
 * @param {Jugador | undefined} ganador
 */
function enviarEstado(time, ganador) {
  if (sonidosPendientes.length) {
    red.enviar({ tipo: "sonidos", nombres: sonidosPendientes.splice(0) });
  }
  if (ganador || tocaEnviar(time)) {
    red.enviarRapido({ tipo: "estado", ...capturarPartida() });
  }
  if (ganador) {
    red.enviar({
      tipo: "fin",
      ganador: jugadores.indexOf(ganador),
      puntajes: jugadores.map((j) => j.puntaje),
    });
  }
}

/**
 * Envía la posición de la barra del invitado. Se envía aunque no cambie: por
 * el canal rápido puede perderse, y la siguiente la repone.
 * @param {DOMHighResTimeStamp} time Marca de tiempo del frame.
 */
function enviarBarra(time) {
  if (!tocaEnviar(time)) return;
  red.enviarRapido({ tipo: "barra", y: barra2.getY() / render.canvasAlto });
}

/**
 * @param {DOMHighResTimeStamp} time Marca de tiempo del frame.
 * @returns {boolean} true si pasó {@link INTERVALO_ENVIO} desde el último envío (y lo registra).
 */
function tocaEnviar(time) {
  if (time - ultimoEnvio < INTERVALO_ENVIO - MARGEN_ENVIO) return false;
  ultimoEnvio = time;
  return true;
}

/**
 * Invitado: aplica el estado del anfitrión. La velocidad y la dirección de la
 * pelota se copian; su posición no salta, sino que se corrige poco a poco
 * ({@link corregirPelota}), salvo que la diferencia sea grande (un punto).
 * @param {EstadoPartida} estado
 */
function aplicarEstadoAnfitrion(estado) {
  const ancho = render.canvasAncho;
  const x = estado.pelotaX * ancho;
  const y = estado.pelotaY * render.canvasAlto;
  actualizarMovimientoPelota(estado);
  correccionPelota.x = x - pelota.getX();
  correccionPelota.y = y - pelota.getY();
  if (Math.hypot(correccionPelota.x, correccionPelota.y) > ancho * MAX_CORRECCION_SUAVE) {
    pelota.setX(x);
    pelota.setY(y);
    correccionPelota.x = correccionPelota.y = 0;
  }
  yBarraRival = estado.barrasY[0];
  actualizarPuntajes(estado.puntajes);
}

/**
 * Invitado: aplica a la pelota una parte de la corrección pendiente.
 * @param {number} factor Factor de tiempo del frame (1 = 60 fps).
 */
function corregirPelota(factor) {
  const parte = Math.min(1, SUAVIZADO_RED * factor);
  const dx = correccionPelota.x * parte;
  const dy = correccionPelota.y * parte;
  pelota.setX(pelota.getX() + dx);
  pelota.setY(pelota.getY() + dy);
  correccionPelota.x -= dx;
  correccionPelota.y -= dy;
}

/**
 * Acerca la barra del rival a la última posición recibida, sin saltos.
 * @param {number} factor Factor de tiempo del frame (1 = 60 fps).
 */
function acercarBarraRival(factor) {
  if (yBarraRival === null) return;
  const { barra } = jugadorRival();
  const objetivo = yBarraRival * render.canvasAlto;
  const parte = Math.min(1, SUAVIZADO_RED * factor);
  barra.setY(barra.getY() + (objetivo - barra.getY()) * parte);
}

/**
 * Solo el anfitrión decide: si los dos votaron una acción que el estado
 * permite, la ejecuta y se la comunica al invitado. Así ambos la aplican en
 * el mismo momento de la partida.
 */
function comprobarAcuerdo() {
  if (modo !== "anfitrion") return;
  const accion = votacion.ACCIONES.find(
    (a) => votacion.hayAcuerdo(a) && ACCIONES_PARTIDA[a].permitida()
  );
  if (!accion) return;
  red.enviar({ tipo: "accion", accion });
  ejecutarAccion(accion);
}

/**
 * Ejecuta una acción votada por los dos y borra los votos.
 * @param {votacion.AccionVotable} accion
 */
function ejecutarAccion(accion) {
  votacion.limpiar();
  ACCIONES_PARTIDA[accion].ejecutar();
  actualizarAviso();
}

/**
 * Online, el jugador está ausente si tiene el juego en segundo plano o la
 * pantalla en vertical: el anfitrión no podría simular, así que mientras
 * alguno esté ausente la partida se congela para los dos.
 */
function actualizarAusenciaPropia() {
  if (!esOnline()) return;
  const ausente = document.hidden || esVertical();
  if (ausente === estoyAusente) return;
  estoyAusente = ausente;
  red.enviar({ tipo: "ausente", valor: ausente });
  actualizarAusencias();
}

/** Aplica un cambio de ausencia (propia o del rival). */
function actualizarAusencias() {
  red.setRivalesAusentes(estoyAusente || rivalAusente);
  sincronizarBucle();
  actualizarAviso();
}

/** Muestra durante unos segundos qué barra controla el jugador. */
function mostrarAvisoLado() {
  avisoLadoVisible = true;
  clearTimeout(idAvisoLado);
  idAvisoLado = setTimeout(() => {
    avisoLadoVisible = false;
    actualizarAviso();
  }, DURACION_AVISO_LADO);
  actualizarAviso();
}

/** Actualiza el aviso online: rival ausente, votos pendientes o barra propia. */
function actualizarAviso() {
  let texto = "";
  if (rivalAusente) {
    texto = t("online.rivalAusente");
  } else if (esOnline()) {
    texto =
      votacion.textoEstado() ||
      (avisoLadoVisible ? t("online.ladoPropio", jugadorPropio().numero) : "");
  }
  ui.avisoOnline.textContent = texto;
}

/**
 * Cierra la conexión y vuelve al menú ONLINE mostrando el motivo.
 * @param {string} mensaje Motivo, o "" si salió el propio jugador.
 */
function terminarOnline(mensaje) {
  red.cerrar();
  modo = "local";
  estoyAusente = false;
  rivalAusente = false;
  avisoLadoVisible = false;
  clearTimeout(idAvisoLado);
  votacion.limpiar();
  touch.setBarraFija(null);

  setValoresIniciales();
  render.limpiar();
  render.renderizar();
  pilaMenus.splice(0, pilaMenus.length, ui.menuPrincipal, ui.menuMultijugador);
  activarMenu(ui.menuOnline);
  ui.mensajeOnline.textContent = mensaje;
  // En vertical se sigue pidiendo girar (sin conexión, al girar se recarga)
  mostrarPantalla(esVertical() ? ui.avisoGirar : ui.interfaz);
  actualizarAviso();
  sonido.reproducir(sonido.pressBoton);
  sincronizarHistorial();
}

/** Abre el submenú ONLINE. */
function abrirMenuOnline() {
  ui.mensajeOnline.textContent = "";
  mostrarMenu(ui.menuOnline);
}

/** Crea una sala, muestra su código y espera a que entre un rival. */
async function crearSala() {
  mostrarMenu(ui.menuCrearSala);
  ui.codigoSala.textContent = "";
  ui.estadoCrearSala.textContent = t("online.creandoSala");
  ui.botonCompartir.style.display = "none";
  try {
    ui.codigoSala.textContent = await red.crearSala();
    ui.estadoCrearSala.textContent = t("online.esperandoRival");
    if (puedeCompartir()) ui.botonCompartir.style.display = "";
  } catch (error) {
    // "cancelada": el usuario salió del menú mientras se creaba
    if (error.tipo !== "cancelada") ui.estadoCrearSala.textContent = t(`errores.${error.tipo}`);
  }
}

/** @returns {boolean} true si el navegador permite compartir o copiar el enlace. */
function puedeCompartir() {
  return Boolean(navigator.share || navigator.clipboard);
}

/**
 * Comparte el enlace de la sala (menú nativo en móvil) o lo copia al
 * portapapeles. Ambas APIs solo existen con HTTPS o en localhost.
 */
function compartirEnlace() {
  sonido.reproducir(sonido.pressBoton);
  const url = red.enlaceSala(ui.codigoSala.textContent);
  if (esMovil() && navigator.share) {
    navigator.share({ title: document.title, url }).catch(() => {});
  } else if (navigator.clipboard) {
    navigator.clipboard
      .writeText(url)
      .then(() => (ui.estadoCrearSala.textContent = t("online.enlaceCopiado")))
      .catch(() => {});
  }
}

/** Abre el menú para escribir el código de una sala. */
function abrirUnirse() {
  mostrarMenu(ui.menuUnirse);
  ui.estadoUnirse.textContent = "";
  // En móvil el foco abriría el teclado y taparía el menú
  if (!esMovil()) ui.campoCodigo.focus();
}

/** Se conecta a la sala del código escrito y empieza la partida como invitado. */
async function conectarSala() {
  const codigo = red.normalizarCodigo(ui.campoCodigo.value);
  if (!codigo) {
    ui.estadoUnirse.textContent = t("online.codigoInvalido", red.LARGO_CODIGO);
    return;
  }
  sonido.reproducir(sonido.pressBoton);
  ui.campoCodigo.value = codigo;
  ui.campoCodigo.blur(); // cierra el teclado del móvil
  ui.estadoUnirse.textContent = t("online.conectando");
  try {
    await red.unirseSala(codigo);
    iniciarPartidaOnline("invitado");
  } catch (error) {
    if (error.tipo !== "cancelada") ui.estadoUnirse.textContent = t(`errores.${error.tipo}`);
  }
}

/**
 * Si la página se abrió con un enlace de invitación (`?sala=CODIGO`), va al
 * menú UNIRSE y se conecta. El parámetro se quita de la URL para que una
 * recarga no vuelva a unirse.
 */
function unirseDesdeEnlace() {
  const codigo = new URLSearchParams(location.search).get(red.PARAMETRO_SALA);
  if (codigo === null) return;
  history.replaceState(history.state, "", location.pathname);
  pilaMenus.splice(
    0,
    pilaMenus.length,
    ui.menuPrincipal,
    ui.menuMultijugador,
    ui.menuOnline
  );
  activarMenu(ui.menuUnirse);
  ui.campoCodigo.value = codigo;
  conectarSala();
  sincronizarHistorial();
}

//---------------------------------------------------------------------------
//                       GUÍA "CÓMO JUGAR"
//---------------------------------------------------------------------------
/** Arranca el bucle que permite mover las barras dentro del menú "Cómo jugar". */
function iniciarGuia() {
  estaMostrandoGuia = true;
  lastTickGuia = 0;
  idFrameGuia = requestAnimationFrame(movimientoGuia);
}

/** Detiene el bucle de la guía. */
function detenerGuia() {
  cancelAnimationFrame(idFrameGuia);
  estaMostrandoGuia = false;
}

/**
 * Un frame de la guía: dibuja la mesa y mueve ambas barras con las entradas.
 * En móvil, además, una mano de demostración mueve cada barra que nadie toca.
 * @param {DOMHighResTimeStamp} time Marca de tiempo de requestAnimationFrame.
 */
function movimientoGuia(time) {
  render.limpiar();
  render.renderizar();

  const factor = calcularDelta(time, lastTickGuia) / FRAME_60;
  lastTickGuia = time;
  procesarEntradaJugadores(factor, "local");
  if (esMovil()) {
    jugadores.forEach((jugador, i) => moverDemoTactil(jugador, i, time, factor));
  }

  idFrameGuia = requestAnimationFrame(movimientoGuia);
}

/**
 * Demostración del control táctil: una mano sube y baja en la mitad del
 * jugador y su barra la sigue, como haría con un dedo. Si el jugador toca su
 * mitad, la mano desaparece y la barra sigue a su dedo.
 * @param {Jugador} jugador
 * @param {number} indice Posición en {@link jugadores}: desfasa las dos manos.
 * @param {DOMHighResTimeStamp} time Marca de tiempo del frame.
 * @param {number} factor Factor de tiempo del frame (1 = 60 fps).
 */
function moverDemoTactil(jugador, indice, time, factor) {
  const { barra, sentido } = jugador;
  if (touch.estaTocando(barra)) return;

  // Las dos manos van en sentidos opuestos (media vuelta de desfase)
  const fase = (time / PERIODO_DEMO + indice / 2) * 2 * Math.PI;
  const y = render.canvasAlto * (0.5 + AMPLITUD_DEMO * Math.sin(fase));
  const direccion = barra.direccionHacia(y, factor);
  if (direccion) barra.mover(direccion, factor);

  const distancia = sentido === 1 ? DISTANCIA_MANO : 1 - DISTANCIA_MANO;
  // El sprite tiene el pulgar a la izquierda: la mano izquierda se refleja
  // para que los dos pulgares apunten hacia el centro de la mesa
  render.dibujarMano(render.canvasAncho * distancia, y, sentido === 1);
}

//---------------------------------------------------------------------------
//                       MENÚS E INTERFAZ
//---------------------------------------------------------------------------
/**
 * Muestra una sola capa de la interfaz y oculta las demás.
 * @param {HTMLElement} pantalla Uno de los elementos de {@link PANTALLAS}.
 */
function mostrarPantalla(pantalla) {
  for (const elemento of PANTALLAS) {
    elemento.style.display = elemento === pantalla ? "flex" : "none";
  }
}

/**
 * @returns {HTMLElement} Capa que corresponde al estado actual (online, tras
 *   redimensionar o volver de vertical).
 */
function pantallaActual() {
  if (render.estaJugando) return estaPausado ? ui.pausa : ui.puntajeJugando;
  return enGameOver ? ui.gameOver : ui.interfaz;
}

/**
 * Activa un menú y desactiva el que estuviera activo.
 * @param {HTMLElement} menu Menú a mostrar.
 * @returns {HTMLElement | null} Menú que estaba activo antes.
 */
function activarMenu(menu) {
  const activo = document.querySelector(".menu.active");
  activo?.classList.remove("active");
  menu.classList.add("active");
  return activo;
}

/**
 * Abre un submenú recordando el actual para el botón REGRESAR.
 * @param {HTMLElement} menu Submenú a mostrar.
 */
function mostrarMenu(menu) {
  pilaMenus.push(activarMenu(menu));
  sonido.reproducir(sonido.pressBoton);
  sincronizarHistorial();
}

/** Muestra la guía de controles adecuada (escritorio o móvil). */
function actualizarGuia() {
  const movil = esMovil();
  ui.guiaMovil.classList.toggle("guia-activa", movil);
  ui.guiaDesktop.classList.toggle("guia-activa", !movil);
}

/** Empieza una partida contra la IA. */
function unJugador() {
  modo = "ia";
  empezar();
}

/** Empieza una partida de dos jugadores en el mismo dispositivo. */
function multijugadorLocal() {
  modo = "local";
  empezar();
}

/** Abre el menú "Cómo jugar" y permite probar los controles. */
function comoJugar() {
  mostrarMenu(ui.menuComoJugar);
  centrarBarras();
  iniciarGuia();
}

/**
 * Sale del juego cerrando la pestaña. Los navegadores solo dejan cerrarla si
 * se abrió desde un enlace o un script (p. ej. el de GitHub) y no tiene más
 * historial; si no la cierran, se va al repositorio del proyecto.
 */
function salirDelJuego() {
  sonido.reproducir(sonido.pressBoton);
  window.close();
  setTimeout(() => (location.href = URL_REPOSITORIO), ESPERA_CIERRE_PESTANA);
}

/**
 * Abre el repositorio en otra pestaña para darle una estrella. GitHub no
 * permite dar la estrella desde otra web sin iniciar sesión con OAuth (y eso
 * necesita un servidor), así que se abre la página donde está el botón Star.
 */
function abrirRepositorio() {
  sonido.reproducir(sonido.pressBoton);
  window.open(URL_REPOSITORIO, "_blank", "noopener");
}

/** Cambia al siguiente idioma desde el menú de opciones. */
function cambiarIdioma() {
  sonido.reproducir(sonido.pressBoton);
  idioma.alternarIdioma();
}

/** Alterna la pantalla completa y su casilla en el menú de opciones. */
function pantallaCompleta() {
  if (document.fullscreenElement) {
    document.exitFullscreen();
  } else {
    document.documentElement.requestFullscreen();
  }
  ui.checkPantallaCompleta.classList.toggle("checked");
  sonido.reproducir(sonido.pressBoton);
}

/** Reinicia la partida con el mismo modo (desde la pausa o el Game Over). */
function reintentar() {
  setValoresIniciales();
  empezar();
}

/**
 * Vuelve al menú principal desde la pantalla de Game Over o de pausa. Online
 * no se vota: avisa al rival y vuelve al menú ONLINE.
 */
function salir() {
  if (esOnline()) {
    red.enviar({ tipo: "salir" });
    terminarOnline("");
    return;
  }
  setValoresIniciales();
  // Al salir de la pausa, la mesa aún muestra la partida congelada
  render.limpiar();
  render.renderizar();
  pilaMenus.length = 0;
  activarMenu(ui.menuPrincipal);
  mostrarPantalla(ui.interfaz);
  sonido.reproducir(sonido.pressBoton);
  sincronizarHistorial();
}

/**
 * Vuelve al menú anterior. Si se sale de la guía, la detiene; si se sale de
 * una sala, la cierra.
 */
function regresar() {
  sonido.reproducir(sonido.pressBoton);
  const saliente = activarMenu(pilaMenus.pop());
  if (MENUS_SALA.includes(saliente)) red.cerrar();
  // Al salir de la guía, las barras vuelven al centro
  if (estaMostrandoGuia) {
    detenerGuia();
    centrarBarras();
    render.limpiar();
    render.renderizar();
  }
  sincronizarHistorial();
}

/** Online (o con una sala abierta), reescala sin pausar y muestra la capa que toca. */
function redimensionarOnline() {
  reescalarPartida();
  mostrarPantalla(pantallaActual());
  render.limpiar();
  render.renderizar();
  actualizarAusenciaPropia(); // al volver de vertical, la partida sigue
}

//---------------------------------------------------------------------------
//                       REGISTRO DE EVENTOS
//---------------------------------------------------------------------------
/** Botones de la interfaz y la acción de cada uno. */
const ACCIONES_BOTONES = {
  ".boton-un-jugador": unJugador,
  ".boton-multijugador": () => mostrarMenu(ui.menuMultijugador),
  ".boton-como-jugar": comoJugar,
  ".boton-opciones": () => mostrarMenu(ui.menuOpciones),
  ".boton-salir-juego": salirDelJuego,
  ".boton-estrella": abrirRepositorio,
  ".boton-idioma": cambiarIdioma,
  ".boton-local": multijugadorLocal,
  ".boton-online": abrirMenuOnline,
  ".boton-crear-sala": crearSala,
  ".boton-unirse": abrirUnirse,
  ".boton-conectar": conectarSala,
  ".boton-compartir": compartirEnlace,
  ".boton-pantalla-completa": pantallaCompleta,
  ".boton-continuar": () => solicitar("continuar"),
  ".boton-reintentar": () => solicitar("reiniciar"),
  ".boton-salir": salir,
  ".boton-regresar": regresar,
  ".icon": () => sonido.reproducir(sonido.pressBoton), // redes sociales
};

for (const [selector, accion] of Object.entries(ACCIONES_BOTONES)) {
  document
    .querySelectorAll(selector)
    .forEach((boton) => boton.addEventListener("click", accion));
}

// Antes de que se muestre la interfaz (en el load), para que no aparezca un
// instante en español si el idioma guardado es otro
idioma.init();

ui.campoCodigo.maxLength = red.LARGO_CODIGO;
ui.campoCodigo.addEventListener("keydown", (event) => {
  if (event.key === "Enter") conectarSala();
});

red.alConectar(() => iniciarPartidaOnline("anfitrion"));
red.alRecibir((mensaje) => {
  if (esOnline()) MANEJADORES_MENSAJES[mensaje?.tipo]?.(mensaje);
});
red.alDesconectar(() => {
  if (esOnline()) terminarOnline(t("online.conexionPerdida"));
});

teclado.alPresionar("Escape", retroceder);

window.addEventListener("popstate", () => {
  if (ignorarPopstate) {
    ignorarPopstate = false;
    return;
  }
  retroceder();
});

// Al cambiar de pestaña o de app la partida queda en pausa (online no se
// puede pausar sin votar: se congela hasta que el jugador vuelva)
document.addEventListener("visibilitychange", () => {
  if (esOnline()) {
    actualizarAusenciaPropia();
  } else if (document.hidden) {
    pausar();
  }
});

// Al cerrar o recargar la pestaña se avisa al rival. Si no, el último mensaje
// sería "ausente" (la pestaña se oculta antes de cerrarse) y el rival esperaría
// a que venza la tolerancia de ausencia
window.addEventListener("pagehide", () => {
  if (esOnline()) red.enviar({ tipo: "salir" });
  red.cerrar();
});

window.addEventListener("load", () => {
  actualizarGuia();
  if (esVertical()) {
    mostrarPantalla(ui.avisoGirar);
  } else {
    mostrarPantalla(ui.interfaz);
    document.fonts.ready.then(gameStart);
  }
  // Tras una recarga puede quedar la entrada del historial de la sesión anterior
  sincronizarHistorial();
});

window.addEventListener("resize", () => {
  // Online, recargar cortaría la conexión: girar a vertical cuenta como ausencia
  const conectado = esOnline() || red.estaActiva();
  if (esVertical()) {
    if (!conectado) {
      location.reload();
      return;
    }
    mostrarPantalla(ui.avisoGirar);
    actualizarAusenciaPropia();
    return;
  }

  actualizarGuia();
  if (!document.fullscreenElement) {
    ui.checkPantallaCompleta.classList.remove("checked");
  }

  // Si se cargó en vertical y se acaba de girar, el juego aún no se inicializó
  if (!juegoIniciado) {
    mostrarPantalla(ui.interfaz);
    document.fonts.ready.then(gameStart);
    return;
  }

  if (conectado) {
    redimensionarOnline();
    return;
  }

  // Una partida en curso se conserva, reescalada al nuevo tamaño, y queda en
  // pausa (p. ej. al salir de pantalla completa con Escape o con "atrás")
  const partida = render.estaJugando ? capturarPartida() : null;
  render.init();
  setValoresIniciales();
  if (partida) {
    restaurarPartida(partida);
    render.setJugando(true);
    pausar();
    return;
  }

  mostrarPantalla(ui.interfaz);
  render.renderizar();
  // setValoresIniciales() detiene la guía: se reanuda si su menú sigue abierto
  if (ui.menuComoJugar.classList.contains("active")) {
    iniciarGuia();
  }
  sincronizarHistorial(); // si se estaba en el Game Over, ahora es el menú principal
});
