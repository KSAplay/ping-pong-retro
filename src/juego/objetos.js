//---------------------------------------------------------------------------
//                              IMPORTS
//---------------------------------------------------------------------------
import { canvasAlto, grosorBorde } from "../sistema/render.js";

//---------------------------------------------------------------------------
//                               TIPOS
//---------------------------------------------------------------------------
/** @typedef {"arriba" | "abajo"} DireccionY */
/** @typedef {"izquierda" | "derecha"} DireccionX */

//---------------------------------------------------------------------------
//                               CLASES
//---------------------------------------------------------------------------
/**
 * Barra (paleta) controlada por un jugador o por la IA.
 *
 * Sistema de coordenadas:
 * - `y` es el **centro** vertical de la barra.
 * - `x` es el borde izquierdo en la barra 1 y el borde **derecho** en la
 *   barra 2 (ver `render.js`).
 */
class Barra {
  /**
   * @param {number} [x] Posición horizontal (ver descripción de la clase).
   * @param {number} [y] Centro vertical.
   * @param {number} [largo] Alto de la barra en px.
   * @param {number} [ancho] Grosor de la barra en px.
   * @param {string} [color] Color de relleno.
   * @param {number} [velocidad] Desplazamiento en px por frame a 60 fps.
   */
  constructor(x, y, largo, ancho, color, velocidad) {
    this.x = x;
    this.y = y;
    this.largo = largo;
    this.ancho = ancho;
    this.color = color;
    this.velocidad = velocidad;
  }

  /** @param {number} x */
  setX(x) {
    this.x = x;
  }
  /** @param {number} y */
  setY(y) {
    this.y = y;
  }
  /** @param {number} largo */
  setLargo(largo) {
    this.largo = largo;
  }
  /** @param {number} ancho */
  setAncho(ancho) {
    this.ancho = ancho;
  }
  /** @param {string} color */
  setColor(color) {
    this.color = color;
  }
  /** @param {number} velocidad Px por frame a 60 fps. */
  setVelocidad(velocidad) {
    this.velocidad = velocidad;
  }
  /** @returns {number} */
  getX() {
    return this.x;
  }
  /** @returns {number} */
  getY() {
    return this.y;
  }
  /** @returns {number} */
  getLargo() {
    return this.largo;
  }
  /** @returns {number} */
  getAncho() {
    return this.ancho;
  }
  /** @returns {string} */
  getColor() {
    return this.color;
  }
  /** @returns {number} */
  getVelocidad() {
    return this.velocidad;
  }

  /**
   * Dirección en la que debe moverse la barra para acercar su centro a una
   * altura (p. ej. la de un dedo).
   * @param {number} y Altura objetivo.
   * @param {number} [factor=1] Factor de tiempo del frame (1 = 60 fps).
   * @returns {DireccionY | null} Dirección, o `null` si ya está a la altura.
   */
  direccionHacia(y, factor = 1) {
    // Zona muerta del tamaño de un paso, para que la barra no oscile en el objetivo
    const zonaMuerta = this.velocidad * Math.max(factor, 1);
    if (y < this.y - zonaMuerta) return "arriba";
    if (y > this.y + zonaMuerta) return "abajo";
    return null;
  }

  /**
   * Mueve la barra en la dirección indicada sin salirse de los bordes de la mesa.
   * @param {DireccionY} direccion Hacia dónde moverla.
   * @param {number} [factor=1] Multiplicador según la duración del frame
   *   (1 = frame de 60 fps), para que la velocidad no dependa del refresco.
   */
  mover(direccion, factor = 1) {
    const paso = this.velocidad * factor;
    // Límites del centro de la barra: solo la mitad del borde es visible
    const minY = this.largo / 2 + grosorBorde / 2;
    const maxY = canvasAlto - this.largo / 2 - grosorBorde / 2;

    if (direccion === "arriba") {
      this.y = Math.max(this.y - paso, minY);
    } else if (direccion === "abajo") {
      this.y = Math.min(this.y + paso, maxY);
    }
  }
}

/**
 * Pelota del juego. Se dibuja como un cuadrado centrado en (`x`, `y`)
 * cuyo lado es `radio`.
 */
class Pelota {
  /**
   * @param {number} [x] Centro horizontal.
   * @param {number} [y] Centro vertical.
   * @param {string} [color] Color de relleno.
   * @param {number} [radio] Lado del cuadrado en px.
   * @param {number} [velocidadX] Velocidad horizontal en px/ms.
   * @param {number} [velocidadY] Velocidad vertical en px/ms.
   * @param {DireccionX} [direccionX] Sentido horizontal.
   * @param {DireccionY} [direccionY] Sentido vertical.
   */
  constructor(
    x,
    y,
    color,
    radio,
    velocidadX,
    velocidadY,
    direccionX,
    direccionY
  ) {
    this.x = x;
    this.y = y;
    this.color = color;
    this.radio = radio;
    this.velocidadX = velocidadX;
    this.velocidadY = velocidadY;
    this.direccionX = direccionX;
    this.direccionY = direccionY;
  }

  /** @param {number} x */
  setX(x) {
    this.x = x;
  }
  /** @param {number} y */
  setY(y) {
    this.y = y;
  }
  /** @param {string} color */
  setColor(color) {
    this.color = color;
  }
  /** @param {number} radio Lado del cuadrado en px. */
  setRadio(radio) {
    this.radio = radio;
  }
  /** @param {number} velocidadX Px/ms. */
  setVelocidadX(velocidadX) {
    this.velocidadX = velocidadX;
  }
  /** @param {number} velocidadY Px/ms. */
  setVelocidadY(velocidadY) {
    this.velocidadY = velocidadY;
  }
  /** @param {DireccionX} direccionX */
  setDireccionX(direccionX) {
    this.direccionX = direccionX;
  }
  /** @param {DireccionY} direccionY */
  setDireccionY(direccionY) {
    this.direccionY = direccionY;
  }
  /** @returns {number} */
  getX() {
    return this.x;
  }
  /** @returns {number} */
  getY() {
    return this.y;
  }
  /** @returns {string} */
  getColor() {
    return this.color;
  }
  /** @returns {number} Lado del cuadrado en px. */
  getRadio() {
    return this.radio;
  }
  /** @returns {number} Px/ms. */
  getVelocidadX() {
    return this.velocidadX;
  }
  /** @returns {number} Px/ms. */
  getVelocidadY() {
    return this.velocidadY;
  }
  /** @returns {DireccionX} */
  getDireccionX() {
    return this.direccionX;
  }
  /** @returns {DireccionY} */
  getDireccionY() {
    return this.direccionY;
  }
}

//---------------------------------------------------------------------------
//                        INSTANCIAS EXPORTADAS
//---------------------------------------------------------------------------
// Se crean vacías: sus valores reales se asignan en setValoresIniciales() de main.js
/** Barra del jugador 1 (izquierda). */
export const barra1 = new Barra();
/** Barra del jugador 2 o de la IA (derecha). */
export const barra2 = new Barra();
/** Pelota del juego. */
export const pelota = new Pelota();
