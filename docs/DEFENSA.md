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
