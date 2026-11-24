# Bitácora del laboratorio: Mensajero WebRTC

Daniel Alejandro Henao 1114150552 · Plataforma: Docker + Compose · Lenguaje: Python · Interfaz: HTML + CSS + JS


## Sesión 1 · 16-11-2026 · 2 h

- Se realizó la lectura de la guía del laboratorio y decisión de plataforma (Docker) y lenguaje (Python).
- Dudas sobre la implementación del uso de cámara en Docker.
- Se resolvieron investigando sobre CamusChat, un sistema de videollamadas usando WebRTC.

## Sesión 2 · 18-11-2026 · 2h

- Investigación de los bloques A a G y redacción del borrador del informe.

## Sesión 3 · 19-11-2026 · 2h

- Diagramas UML (componentes, despliegue, secuencias) y verificación de fuentes.
- Redacción final del informe.

## Sesión 4 21-11-2026 · 5h

- Se empezó la implementación de las funciones
- Dudas sobre la implementación sobre docker compose
- Lectura rigurosa y configuración del mismo

## Sesión 5 23-11-2026 4h

- Se hicieron las pruebas pertinentes en el lanzamiento del docker
- Hubieron problemas de permisos para el compose y el levantamiento y consecuente comunicación de los nodos
- Se solucionó añadiendo RUN chmod -R a+rX al dockerfile para asegurar que pueda leer el código.

Se usó Claude AI en el camino al primer control para:
- Sugerir fuentes (RFC, W3C, MDN, documentación de Docker).
- Generación de código a raíz de la documentación y metodología asignada, asegurando el uso correcto.
- Creación de las pruebas y posibles casos de error en ellos.
- Recomendación en el problema de la sesión 5.