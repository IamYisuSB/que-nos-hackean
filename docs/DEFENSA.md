# Preparación de la defensa

Preguntas que podría hacer un profesor, con su respuesta. Se amplía al terminar cada fase.

## Fase 0: Base y primer despliegue

### Decisiones importantes, explicadas

- **Monorepo con workspaces de Bun.** Web, API, motor y esquemas comunes están en un solo repositorio, pero separados en paquetes. Así, los mismos esquemas (`packages/shared`) los usan el cliente y el servidor, y el motor (`packages/engine`) no puede depender de React ni de la base de datos por accidente.
- **Hono sirve la API y la web desde el mismo dominio.** Un solo contenedor, sin CORS y con cookies más simples.
- **`/api/health` comprueba de verdad la base de datos.** Ejecuta `select 1`. Si PostgreSQL no responde devuelve 503, y Docker y Coolify marcan el contenedor como no sano.
- **La app recibe sus dependencias (`createApp({ pingDatabase })`).** Por eso los tests pueden simular una base de datos caída sin necesitar PostgreSQL.
- **Variables de entorno validadas con Zod al arrancar.** Si falta `DATABASE_URL` o está mal escrita, la app no arranca y dice por qué, en lugar de fallar más tarde.
- **Versiones fijas.** Todas las dependencias tienen versión exacta, `bun.lock` va en el repo y las imágenes de Docker llevan etiqueta concreta (`oven/bun:1.4.5-alpine`, `postgres:18.7-alpine3.25`). El proyecto se instala igual hoy que dentro de dos años.
- **Cabeceras de seguridad desde el primer día:** CSP restrictiva (solo recursos del propio dominio), `nosniff`, prohibición de cargar la web dentro de un iframe y límite de 100 KB en el tamaño de las peticiones a la API.

### Preguntas

**1. ¿Por qué un Dockerfile multietapa y no uno sencillo?**

Porque compilar la web necesita herramientas (Vite, Tailwind, TypeScript) que no hacen falta para ejecutarla. La primera etapa instala todo y compila; la imagen final solo copia el resultado (`apps/web/dist`), el código de la API y las dependencias de producción. La imagen queda más pequeña y tiene menos software que pueda tener vulnerabilidades. Además se ejecuta con el usuario `bun`, no como `root`: si alguien encontrara un fallo en la app, tendría menos permisos dentro del contenedor.

**2. ¿Qué pasa si la base de datos se cae? ¿Cómo os enteráis?**

`/api/health` hace una consulta real (`select 1`). Si falla, responde `503` con `"database": "down"`. El `HEALTHCHECK` del Dockerfile llama a esa ruta cada 30 segundos, así que Docker (y Coolify) marcan el contenedor como no sano. Lo probé parando PostgreSQL: la respuesta pasó de 200 a 503, y al volver a arrancarlo, a 200 otra vez. También hay un test automático que simula la base de datos caída.

**3. Si la web y la API están en el mismo servidor, ¿cómo sabe Hono si una petición es para la API o para la web?**

Por el orden de las rutas. Primero van las rutas que empiezan por `/api/`; si una de ellas no existe, devuelve un 404 en JSON. Después, cualquier otra ruta se busca como archivo en la web compilada (JavaScript, CSS...), y si no existe se devuelve `index.html`. Esto último es necesario porque la web es una SPA: React decide qué pantalla enseñar según la URL, así que el servidor siempre debe entregarle la página principal.

## Fase 1: Escritorio

### Decisiones importantes, explicadas

- **El gestor de ventanas son funciones puras** (`apps/web/src/os/windowManager.ts`). Reciben el estado y devuelven uno nuevo, sin tocar React ni la pantalla. Por eso tienen 14 tests propios: abrir, enfocar, cerrar, minimizar, maximizar, mover y adaptarse a una pantalla más pequeña.
- **Zustand guarda el estado del sistema** (`os/store.ts`): la fase de la sesión (apagado, arranque, inicio de sesión y escritorio), las ventanas, los menús, las notificaciones y la papelera. Los componentes solo leen ese estado y llaman a sus acciones.
- **Las preferencias se guardan en el navegador** (`os/settings.ts`, con el middleware `persist` de Zustand): fondo, tema y el texto de Notas. No viajan al servidor.
- **Capas:** las ventanas van dentro de un contenedor con `isolation: isolate`. Así su `z-index` crece al enfocarlas, pero nunca pueden quedar por encima de la barra de tareas ni de los menús.
- **Arrastrar con Pointer Events** (`setPointerCapture`). El mismo código sirve para ratón, lápiz y dedo. La posición se limita para que la barra de título nunca se salga de la pantalla.
- **Móvil:** por debajo de 640 px cada app ocupa toda la pantalla, no se arrastra y la barra tiene un botón para volver al escritorio. Los avisos salen abajo y de uno en uno para no tapar los iconos.
- **Nada se superpone en la pantalla de inicio de sesión.** El pósit va en el flujo normal de la página (en columna en pantallas estrechas y al lado del formulario en anchas), así que no puede tapar el PIN en ningún tamaño de pantalla.
- **Accesibilidad:** iconos y botones son elementos `<button>` reales (Tab + Enter), la ventana nueva recibe el foco, Alt + flechas mueve la ventana, Escape cierra los menús, el foco siempre es visible, los avisos se anuncian con `aria-live` y se respeta `prefers-reduced-motion`. Los estados de peligro llevan icono y texto, no solo color rojo.
- **shadcn/ui todavía no hace falta.** El escritorio es todo propio, como dice el plan. Se añadirá en la Fase 3, para el login real.

### Preguntas

**1. ¿Por qué el PIN está escrito en un pósit? ¿No es un fallo de seguridad?**

Sí, y es a propósito. Es la primera mala práctica que el jugador ve en el juego: una contraseña apuntada junto al ordenador. El PIN no protege nada real; solo existe dentro de la simulación y no se guarda ni se envía a ningún sitio. Más adelante el juego lo usará como lección: cualquiera que pase por la mesa puede entrar en el equipo.

**2. ¿Cómo sabe el sistema qué ventana va encima de las demás?**

Cada ventana tiene un número `z`. Al enfocar una ventana se le asigna el número más alto (`nextZ`) y ese número se convierte en su `z-index` en CSS. Al cerrar o minimizar la ventana activa, el foco pasa a la ventana visible con el `z` más alto (`topVisibleWindow`). Como es lógica pura, se comprueba con tests sin abrir el navegador.

**3. ¿Qué pasa si alguien arrastra una ventana fuera de la pantalla o gira el móvil?**

`clampPosition` limita la posición para que siempre queden visibles al menos 96 píxeles de la ventana y la barra de título completa. Además, el escritorio mide su tamaño con un `ResizeObserver`; si la pantalla cambia (al girar el móvil o redimensionar el navegador), `fitToViewport` encoge y recoloca las ventanas para que sigan siendo alcanzables.
