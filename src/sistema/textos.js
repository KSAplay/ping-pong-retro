//---------------------------------------------------------------------------
//                              CONSTANTES
//---------------------------------------------------------------------------
/**
 * Textos visibles del juego en cada idioma, con las mismas claves en todos.
 * Se piden con `t("grupo.clave")` (ver `idioma.js`) o, en el HTML, con el
 * atributo `data-texto="grupo.clave"`. Los que dependen de un dato son
 * funciones.
 *
 * Convenciones de la fuente arcade: triple espacio entre palabras (su espacio
 * es muy estrecho) y sin tildes ni Ñ (no las tiene).
 */
export const TEXTOS = {
  es: {
    menu: {
      jugar: "JUGAR",
      multijugador: "MULTIJUGADOR",
      // Sin tilde: la fuente arcade no la tiene
      enLinea: "EN   LINEA",
      comoJugar: "COMO   JUGAR",
      opciones: "OPCIONES",
      salir: "SALIR",
      darEstrella: "DAR   ESTRELLA",
      regresar: "REGRESAR",
    },
    opciones: {
      pantallaCompleta: "PANTALLA   COMPLETA",
      silenciar: "SILENCIAR",
      // Cada idioma se nombra a sí mismo: así se reconoce aunque no se entienda el otro
      idioma: "IDIOMA   ESPANOL",
    },
    guia: {
      deslizaDedo: "DESLIZA   EL   DEDO",
    },
    girar: {
      linea1: "Gira   la   pantalla",
      linea2: "por   favor",
    },
    partida: {
      pausa: "PAUSA",
      continuar: "CONTINUAR",
      reiniciar: "REINICIAR",
      reintentar: "REINTENTAR",
      /** @param {number} numero Número del jugador ganador. */
      gana: (numero) => `Jugador   ${numero}   gana  !`,
      ganaste: "Tu   ganas  !",
      perdiste: "Rival   gana  !",
    },
    online: {
      crearSala: "CREAR   SALA",
      unirse: "UNIRSE",
      codigoSala: "CODIGO   DE   SALA",
      compartirEnlace: "COMPARTIR   ENLACE",
      conectar: "CONECTAR",
      creandoSala: "CREANDO   SALA...",
      esperandoRival: "ESPERANDO   RIVAL...",
      enlaceCopiado: "ENLACE   COPIADO.   ESPERANDO   RIVAL...",
      conectando: "CONECTANDO...",
      /** @param {number} letras Largo del código de sala. */
      codigoInvalido: (letras) => `ESCRIBE   LAS   ${letras}   LETRAS`,
      rivalAusente: "ESPERANDO   AL   RIVAL",
      rivalSalio: "EL   RIVAL   SALIO",
      conexionPerdida: "CONEXION   PERDIDA",
      versionDistinta: "EL   RIVAL   USA   OTRA   VERSION",
      /** @param {number} numero Número del jugador propio (1 = izquierda). */
      ladoPropio: (numero) =>
        `TU   BARRA   ES   LA   ${numero === 1 ? "IZQUIERDA" : "DERECHA"}`,
    },
    // Aviso de las votaciones online según quién pidió cada acción
    votos: {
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
    },
    // Uno por cada tipo de error de `red.js`
    errores: {
      salaNoEncontrada: "SALA   NO   ENCONTRADA",
      navegadorIncompatible: "NAVEGADOR   NO   COMPATIBLE",
      salaNoCreada: "NO   SE   PUDO   CREAR   LA   SALA",
      tiempoAgotado: "TIEMPO   AGOTADO",
      sinConexion: "SIN   CONEXION",
    },
  },

  en: {
    menu: {
      jugar: "PLAY",
      multijugador: "MULTIPLAYER",
      enLinea: "ONLINE",
      comoJugar: "HOW   TO   PLAY",
      opciones: "OPTIONS",
      salir: "EXIT",
      darEstrella: "GIVE   A   STAR",
      regresar: "BACK",
    },
    opciones: {
      pantallaCompleta: "FULL   SCREEN",
      silenciar: "MUTE",
      idioma: "LANGUAGE   ENGLISH",
    },
    guia: {
      deslizaDedo: "SLIDE   YOUR   FINGER",
    },
    girar: {
      linea1: "Rotate   your   screen",
      linea2: "please",
    },
    partida: {
      pausa: "PAUSE",
      continuar: "CONTINUE",
      reiniciar: "RESTART",
      reintentar: "RETRY",
      /** @param {number} numero Número del jugador ganador. */
      gana: (numero) => `Player   ${numero}   wins  !`,
      ganaste: "You   win  !",
      perdiste: "Rival   wins  !",
    },
    online: {
      crearSala: "CREATE   ROOM",
      unirse: "JOIN",
      codigoSala: "ROOM   CODE",
      compartirEnlace: "SHARE   LINK",
      conectar: "CONNECT",
      creandoSala: "CREATING   ROOM...",
      esperandoRival: "WAITING   FOR   RIVAL...",
      enlaceCopiado: "LINK   COPIED.   WAITING   FOR   RIVAL...",
      conectando: "CONNECTING...",
      /** @param {number} letras Largo del código de sala. */
      codigoInvalido: (letras) => `ENTER   THE   ${letras}   LETTERS`,
      rivalAusente: "WAITING   FOR   THE   RIVAL",
      rivalSalio: "THE   RIVAL   LEFT",
      conexionPerdida: "CONNECTION   LOST",
      versionDistinta: "THE   RIVAL   HAS   ANOTHER   VERSION",
      /** @param {number} numero Número del jugador propio (1 = izquierda). */
      ladoPropio: (numero) =>
        `YOUR   PADDLE   IS   ON   THE   ${numero === 1 ? "LEFT" : "RIGHT"}`,
    },
    votos: {
      pausa: {
        propio: "PAUSE   REQUESTED:   WAITING   FOR   THE   RIVAL",
        rival: "THE   RIVAL   WANTS   TO   PAUSE",
      },
      continuar: {
        propio: "WAITING   FOR   THE   RIVAL   TO   CONTINUE",
        rival: "THE   RIVAL   WANTS   TO   CONTINUE",
      },
      reiniciar: {
        propio: "WAITING   FOR   THE   RIVAL   TO   RESTART",
        rival: "THE   RIVAL   WANTS   TO   RESTART",
      },
    },
    errores: {
      salaNoEncontrada: "ROOM   NOT   FOUND",
      navegadorIncompatible: "BROWSER   NOT   SUPPORTED",
      salaNoCreada: "COULD   NOT   CREATE   THE   ROOM",
      tiempoAgotado: "TIMED   OUT",
      sinConexion: "NO   CONNECTION",
    },
  },
};
