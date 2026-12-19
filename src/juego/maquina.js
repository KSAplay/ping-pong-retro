//---------------------------------------------------------------------------
//                              IMPORTS
//---------------------------------------------------------------------------
import { numeroAleatorio } from "../utils.js";
import { canvasAncho } from "../sistema/render.js";
import { barra2, pelota } from "./objetos.js";

//---------------------------------------------------------------------------
//                                ESTADO
//---------------------------------------------------------------------------
/**
 * Margen de error (px) de la IA: cuanto mayor, más lejos del centro de la
 * barra acepta la pelota antes de moverse, y más fácil es ganarle.
 */
let dificultadBarra2 = 0;

//---------------------------------------------------------------------------
//                         FUNCIONES EXPORTADAS
//---------------------------------------------------------------------------
/**
 * Mueve la barra 2 (IA) hacia la altura en la que se predice que llegará la pelota.
 * Solo reacciona cuando la pelota va hacia ella y ya cruzó la mitad de la mesa.
 * @param {number} [factor=1] Factor de tiempo del frame (1 = 60 fps).
 */
export function moverBarra2(factor = 1) {
  // Mientras la pelota está en el campo rival se sortea un nuevo margen de error
  if (pelota.getX() < canvasAncho * 0.51) {
    dificultadBarra2 = (numeroAleatorio(0, 3) * barra2.getLargo()) / 4;
  }

  if (pelota.getDireccionX() !== "derecha" || pelota.getX() <= canvasAncho / 2) {
    return;
  }

  const objetivoY = predecirPelotaEnY();
  const margen = barra2.getLargo() / 2 + dificultadBarra2;

  if (objetivoY > barra2.getY() + margen) {
    barra2.mover("abajo", factor);
  } else if (objetivoY < barra2.getY() - margen) {
    barra2.mover("arriba", factor);
  }
}

//---------------------------------------------------------------------------
//                          FUNCIONES INTERNAS
//---------------------------------------------------------------------------
/**
 * Predice la altura a la que la pelota llegará al lado derecho de la mesa.
 * No tiene en cuenta los rebotes en los bordes (parte de la "torpeza" de la IA).
 * @returns {number} Coordenada Y estimada.
 */
function predecirPelotaEnY() {
  const tiempoHastaBorde =
    (canvasAncho - pelota.getX()) / pelota.getVelocidadX();
  const distanciaY = pelota.getVelocidadY() * tiempoHastaBorde;
  return pelota.getDireccionY() === "arriba"
    ? pelota.getY() - distanciaY
    : pelota.getY() + distanciaY;
}
