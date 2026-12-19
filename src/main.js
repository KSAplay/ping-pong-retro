//---------------------------------------------------------------------------
//                              IMPORTS
//---------------------------------------------------------------------------
import * as sonido from "./sistema/sonido.js";
import * as teclado from "./entradas/teclado.js";
import * as touch from "./entradas/touch.js";
import * as render from "./sistema/render.js";
import * as barraIA from "./juego/maquina.js";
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
  menuComoJugar: document.querySelector(".menu-como-jugar"),
  menuOpciones: document.querySelector(".menu-opciones"),
  guiaDesktop: document.querySelector(".contenedor-guia-desktop"),
  guiaMovil: document.querySelector(".contenedor-guia-movil"),
  checkPantallaCompleta: document.querySelector(".screen"),
};

/** Capas superpuestas al canvas; solo una se muestra a la vez. */
const PANTALLAS = [
  ui.interfaz,
  ui.avisoGirar,
  ui.puntajeJugando,
  ui.gameOver,
  ui.pausa,
];

/**
 * @typedef {Object} Jugador
 * @property {typeof barra1} barra Barra que controla.
 * @property {string} nombre Nombre mostrado al ganar.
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
    nombre: "Jugador 1",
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
    nombre: "Jugador 2",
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
 * redimensionar. Las velocidades de la pelota escalan con el ancho.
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

//---------------------------------------------------------------------------
//                               ESTADO
//---------------------------------------------------------------------------
let juegoIniciado = false; // gameStart() ya se ejecutó
let jugandoSolo = false; // la barra 2 la controla la IA
let idFrameJuego; // id de requestAnimationFrame del gameLoop
let idFrameGuia; // id de requestAnimationFrame de la guía "Cómo jugar"
let estaMostrandoGuia = false;
let estaPausado = false;
let ignorarPopstate = false; // el próximo popstate lo provocó history.back() propio
let lastTick = 0; // marca de tiempo del frame anterior del juego
let lastTickGuia = 0; // marca de tiempo del frame anterior de la guía
let menuAnterior; // menú al que vuelve el botón REGRESAR
// Rango de velocidad (px/ms) que toma la pelota al golpear una barra
let minVelocidadX, maxVelocidadX, minVelocidadY, maxVelocidadY;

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
}

//---------------------------------------------------------------------------
//                       FUNCIÓN BUCLE DEL JUEGO
//---------------------------------------------------------------------------
/**
 * Un frame de la partida: dibuja, mueve pelota y barras, resuelve colisiones
 * y puntos, y programa el siguiente frame mientras nadie haya ganado.
 * @param {DOMHighResTimeStamp} time Marca de tiempo de requestAnimationFrame.
 */
function gameLoop(time) {
  render.limpiar();
  render.renderizar();

  const timeDelta = calcularDelta(time, lastTick);
  lastTick = time;

  moverPelota(timeDelta);
  procesarEntradaJugadores(timeDelta / FRAME_60, !jugandoSolo);
  rebotarEnBordes();
  jugadores.forEach(rebotarEnBarra);
  comprobarPuntos();

  const ganador = jugadores.find((j) => j.puntaje === META_PUNTAJE);
  if (ganador) {
    gameOver(ganador);
  } else {
    idFrameJuego = requestAnimationFrame(gameLoop);
  }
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
  centrarBarras();
  render.limpiar();
  render.renderizar();

  jugadores.forEach((j) => (j.marcadorFinal.textContent = j.puntaje));
  ui.ganador.textContent = ganador.nombre + "   gana  !";
  mostrarPantalla(ui.gameOver);
  sonido.reproducir(sonido.terminarJuego);
}

//---------------------------------------------------------------------------
//                       LÓGICA DE LA PARTIDA
//---------------------------------------------------------------------------
/** Oculta el menú y arranca el bucle de la partida. */
function empezar() {
  render.setJugando(true);
  mostrarPantalla(ui.puntajeJugando);
  idFrameJuego = requestAnimationFrame(gameLoop);
  sonido.reproducir(sonido.iniciarJuego);
  sincronizarHistorial();
}

/**
 * Restablece puntajes, velocidades y posiciones según el tamaño actual del
 * canvas, y detiene cualquier bucle (partida o guía) en curso.
 */
function setValoresIniciales() {
  cancelAnimationFrame(idFrameJuego);
  detenerGuia();
  estaPausado = false;
  lastTick = 0;
  render.setJugando(false);

  jugadores.forEach((j) => {
    j.puntaje = 0;
    j.marcador.textContent = 0;
  });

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
    barra.setY(alto / 2);
    barra.setLargo(alto / 6);
    barra.setAncho(render.grosorBorde * (movil ? ESCALA_MOVIL_BARRA : 1));
    barra.setColor("white");
    barra.setVelocidad((alto * 20) / SEGUNDO); // px por frame a 60 fps
  }

  // --- Pelota ---
  pelota.setX(ancho / 2);
  pelota.setY(alto / 2);
  pelota.setColor("white");
  pelota.setRadio(TAMANO_PELOTA * (movil ? ESCALA_MOVIL_PELOTA : 1));
  pelota.setVelocidadX((ancho * 0.4) / SEGUNDO);
  pelota.setVelocidadY((ancho * 0.4) / SEGUNDO);
  pelota.setDireccionX(numeroAleatorio(0, 1) ? "izquierda" : "derecha");
  pelota.setDireccionY(numeroAleatorio(0, 1) ? "arriba" : "abajo");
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
 * Mueve las barras según teclado y táctil; la barra 2 la mueve la IA si no es humana.
 * @param {number} factor Factor de tiempo del frame (1 = 60 fps).
 * @param {boolean} barra2Humana `false` en modo un jugador.
 */
function procesarEntradaJugadores(factor, barra2Humana) {
  moverBarraHumana(jugador1, factor);
  if (barra2Humana) {
    moverBarraHumana(jugador2, factor);
  } else {
    barraIA.moverBarra2(factor);
  }
}

/**
 * Mueve la barra de un jugador con su teclado y luego con sus toques.
 * @param {Jugador} jugador
 * @param {number} factor Factor de tiempo del frame (1 = 60 fps).
 */
function moverBarraHumana(jugador, factor) {
  const { barra, teclaArriba, teclaAbajo } = jugador;
  if (teclado.estaPresionando(teclaArriba)) {
    barra.mover("arriba", factor);
  } else if (teclado.estaPresionando(teclaAbajo)) {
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
    sonido.reproducir(sonido.reboteBorde);
  }
  if (
    pelota.getDireccionY() === "arriba" &&
    pelota.getY() - mitadPelota <= MITAD_BORDE
  ) {
    pelota.setDireccionY("abajo");
    sonido.reproducir(sonido.reboteBorde);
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
  sonido.reproducir(sonido.reboteBarra);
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
    sonido.reproducir(sonido.punto);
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
 * actual (debe llamarse después de `setValoresIniciales()`).
 * @param {EstadoPartida} partida
 */
function restaurarPartida(partida) {
  const ancho = render.canvasAncho;
  const alto = render.canvasAlto;
  pelota.setX(partida.pelotaX * ancho);
  pelota.setY(partida.pelotaY * alto);
  pelota.setVelocidadX(partida.velocidadX * ancho);
  pelota.setVelocidadY(partida.velocidadY * ancho);
  pelota.setDireccionX(partida.direccionX);
  pelota.setDireccionY(partida.direccionY);
  jugadores.forEach((j, i) => {
    j.barra.setY(partida.barrasY[i] * alto);
    j.puntaje = partida.puntajes[i];
    j.marcador.textContent = j.puntaje;
  });
  render.setJugando(true);
}

//---------------------------------------------------------------------------
//                       PAUSA E HISTORIAL
//---------------------------------------------------------------------------
/** Congela la partida en curso y muestra el menú de pausa. */
function pausar() {
  if (!render.estaJugando || estaPausado) return;
  estaPausado = true;
  cancelAnimationFrame(idFrameJuego);
  render.limpiar();
  render.renderizar();
  mostrarPantalla(ui.pausa);
}

/** Cierra el menú de pausa y continúa la partida donde quedó. */
function reanudar() {
  if (!estaPausado) return;
  estaPausado = false;
  lastTick = 0; // el primer frame no simula el tiempo que duró la pausa
  mostrarPantalla(ui.puntajeJugando);
  idFrameJuego = requestAnimationFrame(gameLoop);
  sonido.reproducir(sonido.pressBoton);
}

/**
 * Acción "atrás" (tecla Escape, o botón/gesto atrás del móvil): pausa o
 * reanuda la partida, sale del Game Over o vuelve de un submenú.
 */
function retroceder() {
  if (estaPausado) {
    reanudar();
  } else if (render.estaJugando) {
    pausar();
    sonido.reproducir(sonido.pressBoton);
  } else if (estaEnGameOver()) {
    salir();
  } else if (!ui.menuPrincipal.classList.contains("active")) {
    regresar();
  }
  sincronizarHistorial();
}

/** @returns {boolean} true si se está mostrando la pantalla de Game Over. */
function estaEnGameOver() {
  return ui.gameOver.style.display === "flex";
}

/** @returns {boolean} true si se está en el menú principal, sin partida ni Game Over. */
function estaEnInicio() {
  return (
    !render.estaJugando &&
    !estaEnGameOver() &&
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
 * @param {DOMHighResTimeStamp} time Marca de tiempo de requestAnimationFrame.
 */
function movimientoGuia(time) {
  render.limpiar();
  render.renderizar();

  const factor = calcularDelta(time, lastTickGuia) / FRAME_60;
  lastTickGuia = time;
  procesarEntradaJugadores(factor, true);

  idFrameGuia = requestAnimationFrame(movimientoGuia);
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
  menuAnterior = activarMenu(menu);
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
  jugandoSolo = true;
  empezar();
}

/** Empieza una partida de dos jugadores en el mismo dispositivo. */
function multijugadorLocal() {
  jugandoSolo = false;
  empezar();
}

/** Modo online: aún no implementado. */
function multijugadorOnline() {
  alert("No disponible aún.");
}

/** Abre el menú "Cómo jugar" y permite probar los controles. */
function comoJugar() {
  mostrarMenu(ui.menuComoJugar);
  centrarBarras();
  iniciarGuia();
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

/** Reinicia la partida desde la pantalla de Game Over con el mismo modo. */
function reintentar() {
  setValoresIniciales();
  empezar();
}

/** Vuelve al menú principal desde la pantalla de Game Over o de pausa. */
function salir() {
  setValoresIniciales();
  // Al salir de la pausa, la mesa aún muestra la partida congelada
  render.limpiar();
  render.renderizar();
  activarMenu(ui.menuPrincipal);
  mostrarPantalla(ui.interfaz);
  sonido.reproducir(sonido.pressBoton);
  sincronizarHistorial();
}

/** Vuelve al menú anterior; si se sale de la guía, la detiene. */
function regresar() {
  sonido.reproducir(sonido.pressBoton);
  activarMenu(menuAnterior);
  // Al salir de la guía, las barras vuelven al centro
  if (estaMostrandoGuia) {
    detenerGuia();
    centrarBarras();
    render.limpiar();
    render.renderizar();
  }
  sincronizarHistorial();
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
  ".boton-local": multijugadorLocal,
  ".boton-online": multijugadorOnline,
  ".boton-pantalla-completa": pantallaCompleta,
  ".boton-continuar": reanudar,
  ".boton-reintentar": reintentar,
  ".boton-salir": salir,
  ".boton-regresar": regresar,
  ".icon": () => sonido.reproducir(sonido.pressBoton), // redes sociales
};

for (const [selector, accion] of Object.entries(ACCIONES_BOTONES)) {
  document
    .querySelectorAll(selector)
    .forEach((boton) => boton.addEventListener("click", accion));
}

teclado.alPresionar("Escape", retroceder);

window.addEventListener("popstate", () => {
  if (ignorarPopstate) {
    ignorarPopstate = false;
    return;
  }
  retroceder();
});

// Al cambiar de pestaña o de app la partida queda en pausa
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pausar();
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
  if (esVertical()) {
    location.reload();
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

  // Una partida en curso se conserva, reescalada al nuevo tamaño, y queda en
  // pausa (p. ej. al salir de pantalla completa con Escape o con "atrás")
  const partida = render.estaJugando ? capturarPartida() : null;
  render.init();
  setValoresIniciales();
  if (partida) {
    restaurarPartida(partida);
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
