<div align="center">

# 🏓 Ping Pong Retro

Ping Pong clásico en blanco y negro con sonidos 8-bit. Juega contra la máquina, con un amigo en el mismo dispositivo u **online**, desde el ordenador o el móvil.

[![Jugar ahora](https://img.shields.io/badge/▶_JUGAR_AHORA-000000?style=for-the-badge)](https://ksaplay.github.io/ping-pong-retro/)

![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)
![GitHub Pages](https://img.shields.io/badge/GitHub_Pages-222222?logo=githubpages&logoColor=white)
[![Licencia MIT](https://img.shields.io/badge/licencia-MIT-blue)](LICENSE)

<img src="docs/capturas/menu-principal.png" alt="Menú principal" width="800" />

</div>

## Capturas

| Partida | Game Over |
| :---: | :---: |
| <img src="docs/capturas/partida.png" alt="Partida en curso" width="400" /> | <img src="docs/capturas/game-over.png" alt="Pantalla de Game Over" width="400" /> |
| **Sala online** | **Unirse desde el móvil** |
| <img src="docs/capturas/sala-online.png" alt="Sala online con su código" width="400" /> | <img src="docs/capturas/movil-unirse.png" alt="Unirse a una sala desde el móvil" width="400" /> |

<p align="center">
  <img src="docs/capturas/movil-votacion.png" alt="Votación de pausa en una partida online" width="600" /><br />
  <em>En el modo online la pausa se vota: solo se pausa si los dos jugadores la piden.</em>
</p>

## Características

- **Un jugador** contra una IA que predice la trayectoria de la pelota (y a veces se equivoca).
- **Multijugador local**: dos jugadores en el mismo teclado o en la misma pantalla táctil.
- **Multijugador online** entre dos dispositivos, sin registros ni cuentas: uno crea una sala y el otro entra con un código de 4 letras o con un enlace.
- **Jugable en móvil** con controles táctiles (en horizontal).
- **Sonidos 8-bit**, opción de silencio y pantalla completa.
- **En español e inglés**: se cambia en Opciones → Idioma y el juego lo recuerda.
- **Pausa** con <kbd>Esc</kbd> o con el botón "atrás" del móvil; la partida se pausa sola al cambiar de pestaña.
- Se adapta al tamaño de la ventana sin perder la partida.

## Controles

| | Jugador 1 (izquierda) | Jugador 2 (derecha) |
| --- | :---: | :---: |
| **Teclado** | <kbd>W</kbd> / <kbd>S</kbd> | <kbd>↑</kbd> / <kbd>↓</kbd> |
| **Táctil** | Mitad izquierda de la pantalla | Mitad derecha de la pantalla |
| **Online** | <kbd>W</kbd> / <kbd>S</kbd> o <kbd>↑</kbd> / <kbd>↓</kbd>, o toca cualquier parte de la pantalla: siempre mueves tu barra | |

La barra se mueve hacia donde está el dedo. <kbd>Esc</kbd> (o "atrás" en el móvil) pausa y reanuda.

## Cómo jugar online

1. Entra en **MULTIJUGADOR → EN LÍNEA → CREAR SALA**. Aparece un código de 4 letras.
2. Pásale el código a tu amigo, o pulsa **COMPARTIR ENLACE** para enviarle un enlace directo.
3. Tu amigo entra en **EN LÍNEA → UNIRSE**, escribe el código y pulsa **CONECTAR** (o abre el enlace).
4. La partida empieza sola. Quien crea la sala juega a la izquierda.

Reglas del modo online:

- **Pausar, continuar y reiniciar se votan**: la acción solo ocurre cuando la piden los dos. Mientras tanto aparece un aviso (por ejemplo, *"EL RIVAL PIDE PAUSA"*). Pedirla otra vez retira el voto.
- **SALIR** no se vota: termina la partida y el rival vuelve al menú.
- Si un jugador cambia de app o de pestaña, o pone el móvil en vertical, la partida se congela para los dos hasta que vuelva.

La conexión es directa entre los dos navegadores (WebRTC con [PeerJS](https://peerjs.com/)). El servidor público de PeerJS solo se usa para que los dos navegadores se encuentren; no hace falta crear cuentas ni claves.

## Ejecutar en local

El juego usa módulos de JavaScript (`type="module"`), así que **no funciona abriendo `index.html` directamente** (`file://`). Hay que servirlo por HTTP:

```bash
git clone https://github.com/KSAplay/ping-pong-retro.git
cd ping-pong-retro
npx serve .
```

Y abre la dirección que indique (por defecto `http://localhost:3000`). No hay dependencias que instalar ni paso de compilación.

## Estructura del proyecto

```
├── index.html              # Interfaz: canvas, menús y pantallas
├── styles.css              # Estilos (diseño de escritorio y móvil)
└── src/
    ├── main.js             # Orquestador: bucle de juego, física, menús, pausa y modo online
    ├── utils.js            # Utilidades (aleatorios, detección de móvil y orientación)
    ├── entradas/
    │   ├── teclado.js      # Estado del teclado
    │   └── touch.js        # Estado de los toques en pantalla
    ├── juego/
    │   ├── objetos.js      # Barras y pelota
    │   ├── maquina.js      # IA del modo un jugador
    │   └── votacion.js     # Votaciones del modo online (pausar, continuar, reiniciar)
    ├── sistema/
    │   ├── render.js       # Dibujo en el canvas
    │   ├── sonido.js       # Efectos de sonido
    │   ├── red.js          # Conexión online (PeerJS)
    │   ├── idioma.js       # Idioma actual y traducción de la interfaz
    │   └── textos.js       # Textos del juego en español e inglés
    └── assets/             # Sonidos e imágenes
```

## Tecnologías y créditos

- HTML, CSS y JavaScript vanilla (ES modules), sin frameworks ni build.
- Canvas 2D para el dibujo y `requestAnimationFrame` para el bucle de juego.
- [PeerJS](https://peerjs.com/) para la conexión online (WebRTC).
- Fuente [ArcadeClassic](https://www.cdnfonts.com/arcadeclassic.font) e iconos de [Font Awesome](https://fontawesome.com/).

## Licencia

Distribuido bajo la licencia [MIT](LICENSE).

---

<p align="center">Hecho por <a href="https://github.com/KSAplay">Kenny</a></p>
