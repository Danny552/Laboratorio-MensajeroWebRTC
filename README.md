# Mensajero WebRTC en contenedores Docker

**Universidad Tecnológica de Pereira** · Ingeniería de Sistemas y Computación · Sistemas Distribuidos · Laboratorio práctico

| | |
|---|---|
| **Estudiante** | Daniel Alejandro Henao 1114150552 |
| **Docente** | Felipe Gutiérrez Isaza |
| **Repositorio** |https://github.com/Danny552/Laboratorio-MensajeroWebRTC|
| **Entrega final** | 30 de noviembre de 2026 · Sustentación: 1 de diciembre de 2026 |

Mensajero que corre en **dos nodos** (contenedores Docker `nodo-a` y `nodo-b`) conectados por una red virtual. Dos usuarios
pueden hacer una **videollamada** e intercambiar **texto, audio, video y archivos** desde una interfaz web sencilla.

## Contenido

1. [Video de demostración](#1-video-de-demostración)
2. [Cómo funciona](#2-cómo-funciona)
3. [Requisitos](#3-requisitos)
4. [Puertos usados](#4-puertos-usados)
5. [Ejecución paso a paso](#5-ejecución-paso-a-paso)
6. [Uso de la interfaz](#6-uso-de-la-interfaz)
7. [Pruebas](#7-pruebas)
8. [Configuración (variables de entorno)](#8-configuración-variables-de-entorno)
9. [Problemas conocidos](#9-problemas-conocidos)
10. [Solución de problemas](#10-solución-de-problemas)
11. [Modos opcionales](#11-modos-opcionales)
12. [Estructura del repositorio y documentación](#12-estructura-del-repositorio-y-documentación)

---

## 1. Video de demostración

> Enlace: https://youtu.be/ci5uc7CpxLk?si=S62UmlnAs-VXHrvG

El video muestra, en este orden: arranque de los dos nodos, chat, envío de archivos de audio, video, texto y videollamada.

---

## 2. Cómo funciona

- Cada nodo es un servidor **Python (FastAPI + Uvicorn)** que sirve la interfaz web y actúa como **servidor de señalización por WebSocket**.
- Los dos nodos se encuentran **por nombre** (DNS interno de Docker, `ws://nodo-b:8000`), no por una IP escrita en el código, y se reenvían entre sí los mensajes de los usuarios que atiende cada uno.
- El **audio y el video** viajan directamente entre los navegadores con **WebRTC** (SRTP). Los **archivos** viajan por un `RTCDataChannel` en fragmentos de 16 KiB con verificación SHA-256. **Ninguno pasa por los nodos.**
- La cámara y el micrófono se capturan en el **navegador del equipo anfitrión**, no dentro del contenedor.

```
 navegador A ──WS──► [ nodo-a :8001 ] ◄══ WS (por nombre) ══► [ nodo-b :8002 ] ◄──WS── navegador B
      ▲                    red Docker «mensajero_net» (bridge)                              ▲
      └═══════════ WebRTC directo: SRTP (audio/video) + SCTP/DTLS (archivos) ═══════════════┘
```

Diagramas UML completos en [`docs/uml/`](docs/uml/).

---

## 3. Requisitos

| Requisito | Detalle |
|---|---|
| Sistema operativo | Linux, Windows 10/11 o macOS |
| Docker | Docker Engine (Linux) o Docker Desktop (Windows/macOS) |
| Docker Compose | **v2** (comando `docker compose`, sin guion) |
| Navegador | Chrome, Chromium o Firefox recientes, con cámara y micrófono |
| Git | Para clonar el repositorio |
| Python 3.10 o superior | **Solo para los scripts de prueba** (opcional) |
| Memoria | 4 GB de RAM libres recomendados |
| Internet | Opcional: solo para el servidor STUN público entre redes distintas |

Comprueba las versiones:
```bash
docker --version
docker compose version
```
En Linux, si `docker` pide permisos, usa `sudo` delante de los comandos o agrega tu usuario al grupo `docker`.

---

## 4. Puertos usados

| Puerto | Protocolo | Dónde | Uso |
|---|---|---|---|
| **8001** | TCP | Anfitrión → `nodo-a` | Interfaz web y WebSocket de señalización (nodo A) |
| **8002** | TCP | Anfitrión → `nodo-b` | Interfaz web y WebSocket de señalización (nodo B) |
| 8000 | TCP | Interno de cada contenedor | Puerto de Uvicorn; entre nodos se usa `nodo-a:8000` / `nodo-b:8000` (no se publica) |
| 19302 | UDP | Salida a `stun.l.google.com` | Descubrir la dirección pública (STUN) |
| Efímeros | UDP | Entre navegadores | Medios y archivos WebRTC, negociados por ICE |

Si 8001 u 8002 están ocupados, cámbialos en el archivo `.env` (ver [sección 8](#8-configuración-variables-de-entorno)).

---

## 5. Ejecución paso a paso

### Paso 1. Clonar el repositorio
```bash
git clone [URL-DEL-REPOSITORIO]
cd [CARPETA-DEL-REPOSITORIO]
```

### Paso 2. Construir y levantar los dos nodos
```bash
docker compose up --build
```
No hace falta crear ningún archivo adicional: todos los valores tienen un valor por defecto. Deja esta terminal abierta (muestra los logs).

### Paso 3. Esperar a que los nodos se enlacen
En los logs deben aparecer, en ambos nodos:
```
Enlace saliente ESTABLECIDO con ws://nodo-X:8000/ws/peer
Enlace entrante ESTABLECIDO desde nodo-X
```
Es normal que `nodo-b` registre una vez `Connection refused` al arrancar: el enlace reintenta solo y se establece en un segundo.

### Paso 4. Verificar el estado (en otra terminal)
```bash
docker compose ps
curl http://localhost:8001/status
curl http://localhost:8002/status
```
Resultado esperado: ambos contenedores en estado `Up` (y `healthy` tras unos segundos), y en cada `/status`:
```json
{"node":"nodo-a","local_users":[],"remote_users":[],"peer_out_connected":true,"peer_in_connected":true}
```

### Paso 5. Abrir la interfaz
Abre **dos pestañas o ventanas** del mismo navegador:

| Usuario | Dirección |
|---|---|
| Primer usuario (nodo A) | **http://localhost:8001** |
| Segundo usuario (nodo B) | **http://localhost:8002** |

> Usa siempre `localhost`: por seguridad, el navegador solo permite la cámara en `localhost` o en HTTPS.

Escribe un nombre distinto en cada pestaña (por ejemplo `ana` y `beto`) y pulsa **Conectar**.

### Paso 6. Detener
```bash
# En la terminal de los logs: Ctrl+C, y luego:
docker compose down
```

---

## 6. Uso de la interfaz

1. **Conectarse:** escribe tu nombre (letras, números, `-` o `_`; máximo 32) y pulsa *Conectar*.
2. **Elegir con quién hablar:** haz clic en el nombre de la otra persona en *Usuarios conectados*. Junto al chat verás si está conectada.
3. **Chat:** escribe en el cuadro y pulsa *Enviar*.
4. **Videollamada:** pulsa *Llamar*. La otra persona ve un aviso y pulsa *Aceptar* (o *Rechazar*). Permite la cámara y el micrófono cuando el navegador lo pida.
5. **Durante la llamada:** *Silenciar micrófono*, *Apagar cámara* y *Colgar*.
6. **Archivos:** pulsa *Enviar archivo* y elige uno o varios (cualquier tipo). Hay barra de progreso. El receptor ve imágenes, audio y video directamente y puede *Descargar* cualquier archivo.
7. **Errores visibles:** permiso de cámara negado, el otro extremo se desconecta, archivo interrumpido, usuario no encontrado.

Manual de usuario completo, con capturas, en el [documento final](docs/documento_final.pdf).

---

## 7. Pruebas

### 7.1 Pruebas de la lógica (sin Docker ni red)
```bash
python -m unittest tests.test_router -v
```
Resultado esperado: `Ran 11 tests ... OK`.

### 7.2 Demostración automática entre nodos (con los nodos levantados)
```bash
pip install websockets
python scripts/demo.py
```
Resultado esperado: `ana` (nodo A) y `beto` (nodo B) intercambian mensajes, se muestra un error esperado y una oferta reenviada, y termina con `OK: la señalización entre nodos funciona`.

### 7.3 Prueba manual desde consola (sin interfaz)
En dos terminales:
```bash
python scripts/cliente.py --user ana  --url ws://localhost:8001
python scripts/cliente.py --user beto --url ws://localhost:8002
```
En la de `ana` escribe `@beto hola`; debe aparecer en la de `beto`. Texto sin `@` se envía a todos.
También puedes usar `wscat`:
```bash
wscat -c "ws://localhost:8002/ws?user=beto"
{"type":"chat","to":"ana","payload":{"text":"hola"}}
```

### 7.4 Logs de ambos nodos
```bash
docker compose logs -f nodo-a nodo-b
```
Un mensaje entre nodos deja una línea en cada uno: `REENVIADO al nodo par` en el origen y `recibido del nodo par, entrega LOCAL` en el destino.

### 7.5 Caída y recuperación de un nodo
```bash
docker compose stop nodo-b      # los usuarios de nodo-b desaparecen del otro nodo
curl http://localhost:8001/status
docker compose start nodo-b     # el enlace se restablece solo (hasta 15 s)
```
Los clientes de la interfaz no se reconectan solos: vuelve a conectarte.

### 7.6 Archivo de 20 MB o más
```bash
head -c 25M /dev/urandom > prueba25MB.bin     # Linux/macOS
```
Envíalo desde la interfaz: debe verse la barra de progreso y, al final, «Recibido e íntegro (SHA-256 ✔)».

---

## 8. Configuración (variables de entorno)

Opcional: copia `.env.example` a `.env` para cambiar valores. Sin `.env`, se usan los valores por defecto.

| Variable | Por defecto | Descripción |
|---|---|---|
| `PORT_A` | `8001` | Puerto del anfitrión para `nodo-a` |
| `PORT_B` | `8002` | Puerto del anfitrión para `nodo-b` |
| `PEER_TOKEN` | `dev-secret` | Token compartido que protege el enlace entre nodos (debe ser igual en ambos) |
| `LOG_LEVEL` | `INFO` | Nivel de log (`DEBUG`, `INFO`, `WARNING`) |
| `PEER_URL_A` | `ws://nodo-b:8000/ws/peer` | Dirección del otro nodo vista desde `nodo-a` (cambiar solo en el [modo dos equipos](#121-nodos-en-dos-equipos-distintos)) |
| `PEER_URL_B` | `ws://nodo-a:8000/ws/peer` | Ídem, vista desde `nodo-b` |

Cada nodo recibe además `NODE_NAME` y `PEER_URL` desde `docker-compose.yml`.


## 9. Problemas conocidos

- **Estado en memoria:** si un nodo se reinicia, pierde su lista de usuarios y los clientes deben reconectarse (la interfaz no se reconecta sola).
- **Sin cola de mensajes:** lo enviado mientras el enlace entre nodos está caído se pierde y se informa un error.
- **Sin autenticación de usuarios:** cualquiera elige un nombre. El token del enlace entre nodos va en la URL y no hay TLS (red interna de Docker o red local).
- **`/ws/peer` está publicado** junto al puerto de cada nodo; se protege solo con `PEER_TOKEN`.
- **Posible carrera de nombres:** si dos personas eligen el mismo nombre a la vez en nodos distintos, ambas podrían entrar.
- **Sin servidor TURN:** entre redes con NAT simétrico o UDP bloqueado la conexión directa puede fallar. Funciona en el mismo equipo o red local.
- **La cámara requiere `localhost` o HTTPS.** Abrir la página por una IP en HTTP deja la cámara inaccesible.
- **Eco** si dos usuarios usan micrófono y altavoces en el mismo equipo: usa audífonos o silencia el micrófono.
- **Archivos grandes:** el cálculo de SHA-256 carga el archivo completo en memoria; es práctico hasta cientos de MB.
---

## 10. Solución de problemas

| Síntoma | Causa probable | Solución |
|---|---|---|
| `PermissionError ... /app/app/main.py` y el contenedor queda en `Exited` | Permisos de archivos del anfitrión al copiarlos a la imagen | `docker compose build --no-cache && docker compose up` (el `Dockerfile` ya aplica `chmod -R a+rX`) |
| `port is already allocated` | 8001 u 8002 ocupados | Cambia `PORT_A` / `PORT_B` en `.env` |
| `Connection refused` al correr `scripts/demo.py` | Los nodos no están corriendo | `docker compose up` y revisa `docker compose ps -a` y `docker compose logs` |
| `permission denied` al ejecutar `docker` (Linux) | Tu usuario no está en el grupo `docker` | Usa `sudo docker ...` o agrega tu usuario al grupo |
| La página abre pero no se puede usar la cámara | Se abrió por IP en HTTP | Abre `http://localhost:8001` o `http://localhost:8002` |
| «Permiso de cámara/micrófono denegado» | Se negó el permiso | Permítelo en el candado de la barra de direcciones y recarga |
| «Se usará solo audio» o «cámara ocupada» | Otro programa o navegador usa la webcam | Ver [sección 12.2](#122-varios-usuarios-con-cámara-en-la-misma-máquina-linux) |
| «El usuario ya está conectado» | Ese nombre está en uso en algún nodo | Elige otro nombre |
| Chat funciona pero la llamada no conecta | Firewall o Wi-Fi que aísla a los clientes | Prueba en el mismo equipo o con cable; revisa el firewall |
| Cambié código en `app/` o `static/` y no se refleja | El código se copia dentro de la imagen | `docker compose up --build` |

---

## 11. Modos opcionales

### 11.1 Nodos en dos equipos distintos
Cada equipo corre **un** nodo y usa su propio `localhost` (y su propia cámara). Ejemplo: equipo 1 = `192.168.1.10` (nodo-a), equipo 2 = `192.168.1.20` (nodo-b).

1. Averigua cada IP (`hostname -I` en Linux, `ipconfig` en Windows); ambos equipos en la misma red.
2. Clona el repositorio en ambos y copia `.env.example` a `.env`:
   - Equipo 1: `PEER_URL_A=ws://192.168.1.20:8002/ws/peer` y `PEER_TOKEN=secreto`
   - Equipo 2: `PEER_URL_B=ws://192.168.1.10:8001/ws/peer` y el **mismo** `PEER_TOKEN=secreto`
3. Equipo 1: `docker compose up --build nodo-a` · Equipo 2: `docker compose up --build nodo-b`
4. Comprueba: `curl http://localhost:8001/status` debe mostrar `peer_out_connected` y `peer_in_connected` en `true`.
5. Equipo 1 abre `http://localhost:8001`; equipo 2 abre `http://localhost:8002`.

El DNS por nombre de Docker solo existe dentro de un mismo equipo; entre equipos se usa la IP. Abre en el firewall los puertos TCP 8001 y 8002.

### 11.2 Varios usuarios con cámara en la misma máquina (Linux)
Una webcam USB solo puede abrirla un proceso a la vez. Chrome la comparte entre sus pestañas; otro navegador o perfil recibe «cámara ocupada».

1. **Mismo navegador, varias pestañas o ventanas:** todas comparten la cámara (la opción más simple).
2. **Usuarios extra con cámara de prueba** (sin sudo): `./scripts/chrome_extra.sh carlos 8002` abre un Chrome aparte con cámara y micrófono de prueba (el micrófono emite un pitido: es normal).
3. **Compartir la webcam real con todos** (requiere sudo y `v4l2loopback`):
   ```bash
   sudo apt install v4l2loopback-dkms v4l-utils ffmpeg linux-headers-$(uname -r)
   ./scripts/camara_virtual.sh start      # y en cada navegador elegir «CamaraVirtual»
   ./scripts/camara_virtual.sh stop
   ```
   La interfaz prueba sola las demás cámaras si la predeterminada está ocupada.

Diagnóstico: `fuser -v /dev/video0` (quién usa la cámara) y `v4l2-ctl --list-devices`.

---

## 12. Estructura del repositorio y documentación

```
.
├── README.md  BITACORA.md  Dockerfile  docker-compose.yml
├── requirements.txt  .env.example  .gitignore
├── app/        servidor Python: main, router, peer_link, protocol, config
├── static/     interfaz: index.html, css/style.css, js/ (app, signaling, media, peer, chat, files, ui)
├── scripts/    cliente.py, demo.py, camara_virtual.sh, chrome_extra.sh
├── tests/      test_router.py
└── docs/
    ├── informe_investigacion.pdf     informe de investigación (Fase 1)
    ├── documento_final.pdf           manual técnico, manual de usuario y explicación del proyecto
    └── uml/                          fuentes PlantUML de los diagramas
```

| Documento | Contenido |
|---|---|
| [`docs/informe_investigacion.pdf`](docs/informe_investigacion.pdf) | Investigación, arquitectura propuesta y justificación de tecnologías |
| [`docs/documento_final.pdf`](docs/documento_final.pdf) | Manual técnico, manual de usuario y explicación del proyecto |
| [`docs/uml/`](docs/uml/) | Diagramas de componentes, despliegue, secuencia y estados |
| [`docs/BITACORA.md`](BITACORA.md) | Bitácora de sesiones y declaración de uso de IA |

**Uso de IA:** declarado en [`docs/BITACORA.md`](docs/BITACORA.md).