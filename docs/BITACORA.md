# Bitácora del laboratorio: Mensajero WebRTC

Daniel Alejandro Henao 1114150552 · Plataforma: Docker + Compose · Lenguaje: Python · Interfaz: HTML + CSS + JS


## Sesión 1 · 16-11-2026 · 2h

- Se realizó la lectura de la guía del laboratorio y decisión de plataforma (Docker) y lenguaje (Python).
- Dudas sobre la implementación del uso de cámara en Docker.
- Se resolvieron investigando sobre CamusChat, un sistema de videollamadas usando WebRTC.

## Sesión 2 · 18-11-2026 · 2h

- Investigación de los bloques A a G y redacción del borrador del informe.

## Sesión 3 · 19-11-2026 · 2h

- Diagramas UML (componentes, despliegue, secuencias) y verificación de fuentes.
- Redacción final del informe.

## Sesión 4  · 21-11-2026 · 5h

- Se empezó la implementación de las funciones
- Dudas sobre la implementación sobre docker compose
- Lectura rigurosa y configuración del mismo

## Sesión 5  · 23-11-2026 4h

- Se hicieron las pruebas pertinentes en el lanzamiento del docker
- Hubieron problemas de permisos para el compose y el levantamiento y consecuente comunicación de los nodos
- Se solucionó añadiendo RUN chmod -R a+rX al dockerfile para asegurar que pueda leer el código.

## Sesión 6 · 28-11-2026 5h

- Se realizó la interfaz en JS con sus componentes en index.html
- La principal duda y problema era probar sobre el mismo navegador las conexiones y activar las cámaras
- Se resolvió utilizando Chrome, navegador que al usar la cámara y el micrófono, permite usarlo a toda la ventana en lugar de solo la pestaña.

## Sesión 7 · 30-11-2026 5h
- Se realizó la redacción final tanto del README.md, el Informe Final y últimas adiciones a la bitácora.
- En cuestión de dudas no se encontraron como tal, a este punto faltaba literatura.
- Se resolvió en una larga sesión de escritura asistida.
##
Se usó Claude AI para:
- Sugerir fuentes (RFC, W3C, MDN, documentación de Docker).
- Generación de código a raíz de la documentación y metodología asignada, asegurando el uso correcto.
- Creación de las pruebas y posibles casos de error en ellos.
- Recomendación en el problema de la sesión 5.
- Planteamiento de la interfaz en JS basada en sketches realizados.
- Redacción del paso a seguir (README.md)