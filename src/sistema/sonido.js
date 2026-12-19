//---------------------------------------------------------------------------
//                              CONSTANTES
//---------------------------------------------------------------------------
/** Volumen por defecto de todos los efectos (0 a 1). */
const VOLUMEN = 0.5;
/** Carpeta donde están los archivos de audio. */
const RUTA_SONIDOS = "src/assets/sounds/";

// Plantillas de audio: reproducir() las clona para que puedan sonar superpuestas
export const reboteBarra = crearAudio("rebote-barra.wav");
export const reboteBorde = crearAudio("rebote-borde.wav");
export const punto = crearAudio("punto.wav");
export const pressBoton = crearAudio("boton.wav");
export const iniciarJuego = crearAudio("iniciar-juego.wav");
export const terminarJuego = crearAudio("game-over.wav");

const checkboxSilencio = document.querySelector(".mute");

//---------------------------------------------------------------------------
//                                ESTADO
//---------------------------------------------------------------------------
let estaSilenciado = false;

//---------------------------------------------------------------------------
//                         FUNCIONES EXPORTADAS
//---------------------------------------------------------------------------
/** Conecta el botón SILENCIAR del menú de opciones. */
export function init() {
  document
    .querySelector(".boton-silenciar")
    .addEventListener("click", silenciar);
}

/**
 * Reproduce un efecto de sonido, salvo que el juego esté silenciado.
 * Usa una copia del audio para que el mismo sonido pueda solaparse consigo mismo.
 * @param {HTMLAudioElement} audio Plantilla exportada por este módulo.
 */
export function reproducir(audio) {
  if (estaSilenciado) return;
  const clip = audio.cloneNode();
  clip.volume = audio.volume; // el volumen no se copia con cloneNode
  // play() falla si el navegador aún no permite audio (sin interacción previa)
  clip.play().catch(() => {});
}

//---------------------------------------------------------------------------
//                          FUNCIONES INTERNAS
//---------------------------------------------------------------------------
/**
 * Crea una plantilla de audio con el volumen por defecto.
 * @param {string} archivo Nombre del archivo dentro de {@link RUTA_SONIDOS}.
 * @returns {HTMLAudioElement}
 */
function crearAudio(archivo) {
  const audio = new Audio(RUTA_SONIDOS + archivo);
  audio.volume = VOLUMEN;
  return audio;
}

/** Activa o desactiva el silencio y actualiza la casilla del menú. */
function silenciar() {
  estaSilenciado = !estaSilenciado;
  // Al quitar el silencio, el clic suena como confirmación
  reproducir(pressBoton);
  checkboxSilencio.classList.toggle("checked");
}
