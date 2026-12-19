# ¡Que nos hackean! (antes «Hackea la empresa»)

Juego web de ciberseguridad. El jugador es el nuevo técnico de una empresa ficticia y trabaja desde un ordenador simulado en el navegador: escritorio, ventanas, correo, terminal y archivos. Resuelve casos y, si se equivoca, puede infectar el equipo y acabar con los archivos secuestrados.

Es un proyecto de fin de curso. Su autor tiene que entenderlo y defenderlo, no solo entregarlo.

## 0. Objetivo y alcance

**Objetivo principal (no cambia):** un juego educativo que **parezca y se comporte como un PC de verdad**, donde el jugador aprende a reconocer amenazas (phishing, adjuntos falsos, ransomware...) tomando decisiones, viendo las consecuencias en el propio equipo y entendiendo al final qué señales había y qué debería haber hecho.

El proyecto tiene dos metas:

| Meta | Fecha | Qué incluye |
|---|---|---|
| **Entrega del certificado** | 2 semanas | Fases marcadas con **[ENTREGA]**: base, escritorio esencial, motor, casos 1 y 4, usuarios y ranking |
| **Portfolio** | Después | Fases y partes marcadas con **[PORTFOLIO]**: resto de apps, casos 2 y 3, panel de admin, PWA y acabado fino |

Todo lo marcado como **[PORTFOLIO]** sigue formando parte del producto final; solo cambia cuándo se hace. No se programa antes de tiempo, pero el diseño no debe impedirlo.

### Calendario de la entrega

| Días | Trabajo |
|---|---|
| 1–2 | Fase 0: base, base de datos, `/api/health`, Docker |
| 3–5 | Fase 1 [ENTREGA]: escritorio esencial |
| 6–9 | Fase 2: motor con tests y caso 1 |
| 10–11 | Fase 3: usuarios, partidas, puntuación validada y ranking |
| 12–13 | Caso 4 "Lunes negro" y acabado visual |
| 14 | `DEFENSA.md`, manual y guion de la demo |

## 1. Reglas para Claude Code

1. Trabaja **una sola fase cada vez**. Al terminarla, para y espera el visto bueno.
2. Antes de programar una fase, explica en pocas líneas qué vas a hacer y qué archivos tocarás.
3. Al acabar, explica las decisiones importantes en lenguaje sencillo y añade a `docs/DEFENSA.md` 3 preguntas que podría hacer un profesor, con su respuesta.
4. Consulta la documentación actual de cada librería antes de usarla. No te fíes de la memoria para las versiones.
5. No añadas dependencias ni funciones fuera del plan sin preguntar.
6. Código y nombres en inglés; textos del juego y documentación en español.
7. Una fase está terminada cuando pasan `bun run typecheck`, `bun run test` y `bun run build`, y se cumplen sus criterios.
8. Haz commits pequeños y descriptivos. Nunca subas `.env` ni secretos.
9. **Versiones fijas:** dependencias con versión exacta (sin `^` ni `~`), `bun.lock` en el repo e imágenes de Docker con etiqueta concreta, nunca `latest`. Actualizar es una decisión explícita, con los tests pasando antes y después.

### Límites de seguridad (no negociables)

- **Todo es simulado.** Nada de malware real, exploits, cifrado de archivos reales ni escaneo de redes.
- La terminal es un intérprete propio con una lista cerrada de comandos. Prohibido `eval`, `new Function`, `child_process` o pasar texto del jugador a una shell.
- El juego no accede a archivos, cámara, portapapeles ni red del jugador.
- Empresas, personas y marcas inventadas. Dominios terminados en `.example` o `.test`, e IP privadas o de documentación.
- Los enlaces de los correos nunca salen del navegador simulado.
- La pantalla de rescate no usa pantalla completa forzada, no bloquea la pestaña y muestra siempre "Simulación" y un botón para salir.
- El contenido de los casos se pinta como texto, nunca como HTML sin sanear.

## 2. Stack

Criterio de elección: librerías maduras y muy usadas, con versión fija, para que el proyecto dure años sin romperse.

| Parte | Elección | Motivo |
|---|---|---|
| Runtime y paquetes | Bun, con workspaces | Un solo lenguaje y herramienta para todo |
| API | Hono (y `@hono/bun`, su adaptador oficial para Bun) | Ligero y fácil de explicar |
| Frontend | React 19, Vite y TypeScript estricto | El juego es una SPA; no necesita SSR |
| Interfaz | shadcn/ui y Tailwind CSS v4 | Login, panel, formularios y modales |
| Estado del juego | Zustand | Ventanas y partida sin complicaciones |
| Base de datos | PostgreSQL y Drizzle ORM | Esquema tipado y migraciones |
| Cuentas opcionales | Better Auth con código por correo (sin contraseña) y Resend | Se puede jugar sin cuenta, con un nombre opcional, pero se recomienda la cuenta: el progreso se guarda y se sigue en cualquier dispositivo. Al principio había cuentas con contraseña; se quitaron (etiqueta `con-cuentas`) y volvieron en la fase 9 sin contraseña |
| Validación | Zod | Mismos esquemas en cliente y servidor |
| PWA [PORTFOLIO] | vite-plugin-pwa | Instalable y con modo sin conexión |
| Tests | `bun test` y Playwright | Motor del juego y recorrido completo |
| Despliegue | Docker en Coolify | Un contenedor más PostgreSQL |

**shadcn/ui (en lugar de HeroUI v3, se añade en la Fase 3):** los componentes se copian dentro del repo (`apps/web/src/components/ui`), así que no se rompen por actualizaciones de terceros y se pueden leer y explicar. Se añaden solo los que se usan.

**Reparto de la interfaz:** shadcn/ui para menús, panel y controles. El gestor de ventanas, la barra de tareas y la terminal son propios.

**PWA:** comprueba que la versión de `vite-plugin-pwa` sea compatible con la de Vite instalada.

## 3. Estructura

```text
apps/
  web/          React: escritorio, apps del juego y portada
  api/          Hono: API, autenticación y archivos estáticos de la web
packages/
  engine/       Motor del juego: TypeScript puro, sin React ni base de datos
  shared/       Esquemas Zod y tipos comunes
cases/          Casos iniciales en JSON
docs/           DEFENSA.md, ARQUITECTURA.md y MANUAL.md
Dockerfile
docker-compose.yml   Solo PostgreSQL, para desarrollo
```

En producción, Hono sirve la API y la web compilada desde el **mismo dominio**. Así hay un solo despliegue, no hace falta CORS y las cookies son más sencillas.

## 4. Cómo funciona el juego

1. El jugador elige un caso y arranca el ordenador.
2. Recibe el encargo por correo o chat.
3. Investiga con las apps y toma decisiones.
4. Cada acción se envía al motor, que devuelve el nuevo estado.
5. Al terminar, ve su puntuación y **qué señales había y qué debería haber hecho**.

**Tono:** humor de oficina. La empresa es Croquetas Digitales S.L.; el jefe reenvía cadenas y un compañero pincha en todo.

### Apps

- **Correo** [ENTREGA]: leer, ver remitente completo, inspeccionar enlaces, reportar, borrar y abrir adjuntos.
- **Archivos** [ENTREGA]: carpetas, visor de texto y propiedades con la extensión real.
- **Seguridad** [ENTREGA]: análisis, cuarentena, aislar el equipo y copias de seguridad.
- **Terminal** [PORTFOLIO]: `help`, `ls`, `cd`, `cat`, `grep`, `ping`, `ipconfig`, `ps`, `kill`, `scan`, `clear`. Hechos todos menos `ps` y `kill`, que llegarán con el caso que los necesite.
- **Navegador** [PORTFOLIO]: páginas internas ficticias, algunas falsas.
- **Red** [PORTFOLIO]: mapa de equipos, estado y botón para aislar un equipo.
- **Chat** [PORTFOLIO]: compañeros que dan pistas, meten prisa o la lían. En la entrega, sus mensajes llegan como correos o notificaciones.

### Infecciones

```text
limpio -> infectado -> cifrado -> recuperado
              |            |
              v            v
          contenido     perdido
```

- **Infectado:** hay síntomas visibles, como lentitud, ventanas raras, procesos extraños o correos enviados solos. Empieza una cuenta atrás.
- **Contenido:** el jugador aísla el equipo y elimina la amenaza a tiempo.
- **Cifrado:** los archivos ficticios cambian de extensión y aparece la nota de rescate.
- **Recuperado:** aísla el equipo, avisa del incidente, limpia y restaura una copia.
- **Perdido:** no había copia válida o tomó malas decisiones. Siempre puede reintentar.

| Amenaza | Cómo entra | Qué provoca | Respuesta correcta |
|---|---|---|---|
| Adware | Instalador falso | Ventanas y cambios en el navegador | Desinstalar y analizar |
| Troyano | Adjunto con doble extensión | Proceso oculto y conexión extraña | Aislar, parar el proceso y poner en cuarentena |
| Gusano [PORTFOLIO] | Equipo sin actualizar | Se extiende por el mapa de red | Aislar los equipos afectados y actualizar |
| Ransomware | Adjunto o acceso robado | Archivos secuestrados | Aislar, avisar, limpiar y restaurar |

Pagar el rescate es una opción trampa: cuesta presupuesto y reputación, y **no garantiza** recuperar nada.

### Puntuación

- Empieza en 1000 y nunca baja de 0.
- Pista: -50. Acción peligrosa: -150. Archivos cifrados: -300.
- Reportar el incidente: +100. Caso sin infección: +200.
- Estos valores van en la configuración de cada caso, no repartidos por el código.

## 5. Motor y casos

El motor es una función pura: `reduce(caseData, state, action) -> { state, effects }`.

- No conoce React, la red ni la hora. El tiempo le llega como acciones `TICK`.
- Cada acción lleva los milisegundos transcurridos desde el inicio.
- El navegador lo usa para responder al instante y poder jugar sin conexión.
- Al acabar, el cliente envía la lista de acciones. **El servidor vuelve a ejecutar la partida y calcula la puntuación oficial.**
- El servidor rechaza listas de acciones con tiempos que retroceden o una duración imposible (por ejemplo, menor que la suma de tiempos mínimos del caso o mayor que un límite).

Limitaciones asumidas, documentadas en `ARQUITECTURA.md`:
- Los datos del caso están en el navegador, así que alguien podría buscar la solución con las herramientas de desarrollo.
- Los tiempos los envía el cliente: se validan, pero un jugador decidido podría ajustarlos dentro de los márgenes aceptados.

Para un juego educativo es aceptable.

Los casos son datos. Ejemplo orientativo (el formato real está en `packages/shared/src/case.ts` y `cases/correo-sospechoso.json`):

```json
{
  "schemaVersion": 1,
  "slug": "correo-sospechoso",
  "title": "El correo sospechoso",
  "difficulty": 1,
  "scoring": { "start": 1000, "hint": -50, "dangerous": -150, "encrypted": -300, "reported": 100, "clean": 200 },
  "initialState": {
    "machines": [{ "id": "pc-1", "status": "clean", "patched": true }],
    "backups": [{ "id": "backup-1", "machine": "pc-1", "valid": true }]
  },
  "emails": [
    {
      "id": "mail-1",
      "from": "soporte@croquetas-digitales-seguridad.example",
      "subject": "URGENTE: tu cuenta caduca hoy",
      "body": "Abre el adjunto para conservar tu cuenta.",
      "attachments": ["file-1"]
    }
  ],
  "files": [
    { "id": "file-1", "name": "factura.pdf.exe", "threat": "ransomware-1" }
  ],
  "threats": [
    { "id": "ransomware-1", "type": "ransomware", "encryptAfterMs": 45000 }
  ],
  "rules": [
    {
      "when": { "action": "OPEN_FILE", "target": "file-1" },
      "then": [{ "effect": "INFECT", "threat": "ransomware-1", "machine": "pc-1" }],
      "dangerous": true
    },
    {
      "when": { "action": "RESTORE_BACKUP", "target": "backup-1" },
      "if": [{ "machine": "pc-1", "isolated": true, "threatRemoved": true }],
      "then": [{ "effect": "RECOVER", "machine": "pc-1" }],
      "else": [{ "effect": "NOTIFY", "text": "La copia se ha reinfectado: limpia el equipo antes de restaurar." }]
    },
    {
      "when": { "action": "REPORT_EMAIL", "target": "mail-1" },
      "then": [{ "effect": "COMPLETE_OBJECTIVE", "objective": "report" }]
    }
  ],
  "objectives": [{ "id": "report", "text": "Gestiona el correo sospechoso" }],
  "hints": ["Mira bien el dominio del remitente."],
  "debrief": ["El dominio no era el de la empresa.", "El adjunto tenía doble extensión."]
}
```

Lo que debe cubrir el esquema:
- **`initialState`:** cómo empieza la partida (equipos ya infectados, configuración de red, logs, copias de seguridad). Imprescindible para "Lunes negro" y los casos 2 y 3.
- **`if` / `else`:** condiciones sobre el estado, de una lista cerrada (equipo aislado, amenaza eliminada, objetivo cumplido...).
- **`dangerous`:** marca las acciones que restan la penalización de acción peligrosa.
- **`scoring`:** los valores de puntuación del caso.

Las reglas usan una lista cerrada de acciones, condiciones y efectos validada con Zod. Nunca contienen código.

### Casos

1. **El correo sospechoso** [ENTREGA]: phishing con adjunto. Si lo abre, empieza el ransomware.
2. **La impresora desaparecida** [PORTFOLIO, hecho]: IP mal configurada. Se resuelve con la terminal y el mapa de red. Es el nivel 3: tras un corte de luz la impresora perdió su dirección y la cafetera nueva la ocupa.
3. **Alguien ha entrado** [PORTFOLIO, hecho]: revisar logs, encontrar la cuenta comprometida y bloquearla. Es el nivel 4: el intruso deja además una segunda cuenta para volver, y a los 4 minutos se lleva datos.
4. **El gusano** [PORTFOLIO, hecho]: virus que se propaga por el mapa de red, con chat de grupo. Es el nivel 5.
5. **La voz del jefe** [PORTFOLIO, hecho]: llamada falsa que imita a Paco, con apps de Banco y Teléfono. Es el nivel 6 y el último. Al ganarlo salta el vídeo final (`docs/imagenes/final-croqueta.mp4`).

**Antes de publicar:** revisar los derechos del GIF del perro (sticker `not-me`).
4. **Lunes negro** [ENTREGA]: el compañero ya ha infectado su equipo. Hay que contener, limpiar y restaurar. Empieza con una llamada de Paco transcrita en directo; si no se corta la red en 60 segundos, el virus salta al servidor. Se llega desde el informe del caso 1 y es el nivel 2.

## 6. Datos y API

**Las cuentas son opcionales** (fase 9). Al empezar una partida, el servidor le da un código secreto que solo guarda ese navegador. El nombre para el ranking es opcional: se pregunta una vez al empezar y va solo al ranking al acabar cada nivel. El navegador guarda los niveles superados y un código al azar del jugador, para no mezclar a dos personas con el mismo nombre.

**Tablas:**

- `cases`: slug, título, dificultad, estado (borrador o publicado) y versión actual.
- `case_versions`: caso, número de versión y contenido JSONB. Publicar crea una versión nueva y no cambia las anteriores.
- `runs`: versión del caso, hash del código secreto, nombre y código del jugador para el ranking, estado, acciones JSONB, puntuación, duración y fechas.

| Método y ruta | Uso | Acceso |
|---|---|---|
| `GET /api/health` | Estado de la app y la base de datos | Público |
| `GET /api/cases` | Casos publicados | Público |
| `GET /api/cases/:slug` | Contenido del caso | Público |
| `POST /api/runs` | Iniciar partida: devuelve el código secreto | Público, 15 por minuto e IP |
| `GET /api/runs/:id` | Ver una partida | Con el código |
| `PUT /api/runs/:id` | Guardar progreso | Con el código |
| `POST /api/runs/:id/finish` | Validar y puntuar | Con el código |
| `PUT /api/runs/:id/alias` | Poner el nombre (y el código del jugador) para el ranking | Con el código, partida terminada |
| `GET /api/ranking` | Mejores puntuaciones por caso | Público |
| `GET /api/ranking/overview` | Ranking general y media de cada nivel | Público |
| `/api/admin/cases/*` [PORTFOLIO] | Crear, editar, probar y publicar | Admin |

En la entrega, los casos se cargan en la base de datos desde `cases/` con un script (`seed`).

Seguridad mínima: validar todas las entradas, limitar peticiones y su tamaño, comprobar el código de la partida en el servidor y cabeceras de seguridad con CSP. El ranking solo guarda el nombre que pone el jugador, con un filtro de palabras ofensivas. No se guardan contraseñas. Con cuenta (opcional) se guardan el correo, el nombre de usuario y los niveles superados; la cuenta se puede borrar desde el juego.

## 7. Diseño y accesibilidad

**Requisito principal: tiene que parecer y comportarse como un PC de verdad, no como una web con menús.**

- **Arranque:** encendido, carga del sistema y pantalla de inicio de sesión del empleado ficticio.
- **Escritorio:** fondo, iconos que se abren con doble clic (un toque en táctil), selección y menú con clic derecho.
- **Barra de tareas:** menú de inicio con buscador, apps abiertas, red, sonido, notificaciones y reloj.
- **Ventanas:** barra de título, minimizar, maximizar y cerrar, foco, orden de capas, redimensionar y ajustar a los lados.
- **Apps:** cada una tiene icono, ventana y aspecto propios. Varias pueden estar abiertas a la vez.
- **Sistema:** papelera, ajustes con fondo y tema, bloquear, reiniciar y apagar.
- **Todo pasa dentro del PC:** encargos, pistas, avisos y puntuación llegan por correo, chat o notificaciones. Solo la elección de caso y el panel de admin quedan fuera.
- **La infección se nota en el propio PC:** cursor de espera, ventanas emergentes, iconos alterados, fondo cambiado y nota de rescate.
- Escritorio con personalidad propia, sin copiar Windows ni macOS. Verde como color principal y modo oscuro.
- Los estados peligrosos usan rojo, icono y texto, nunca solo color.
- **Ordenador y tablet:** ventanas que se mueven, redimensionan, minimizan y maximizan.
- **Móvil:** cada app ocupa toda la pantalla, con barra inferior. Sin arrastrar ventanas.
- Todo se puede usar con teclado y el foco es visible.
- Respetar `prefers-reduced-motion`. Sin destellos rápidos. Solo suena el tono de las llamadas, que se puede silenciar en la propia llamada y en Ajustes.

Qué se hace en cada meta:

| [ENTREGA] (Fase 1) | [PORTFOLIO] (Fase 6) |
|---|---|
| Arranque, login ficticio, escritorio con iconos, menú de inicio, barra de tareas con reloj y notificaciones | Menú con clic derecho, selección múltiple, buscador del menú de inicio |
| Ventanas: abrir, mover, foco, capas, minimizar, maximizar y cerrar | Redimensionar y ajustar a los lados |
| Versión móvil a pantalla completa | Bloquear, reiniciar, sonidos |
| Notas, Papelera y Ajustes (fondo y tema) | Pulido de animaciones y accesibilidad completa |
| Uso con teclado básico y foco visible | |

## 8. PWA [PORTFOLIO]

- Manifest, iconos normales y maskable, e instalación en móvil y ordenador (`vite-plugin-pwa`).
- Se guarda en caché la interfaz (código, estilos e imágenes). La API **nunca** sale de la caché.
- **Sin conexión no se juega**: las puntuaciones las valida el servidor repitiendo la partida. Jugar sin conexión obligaría a fiarse del navegador. Se decidió así al hacerla.
- Las versiones nuevas llegan solas: el HTML y el service worker se comprueban en cada visita, el service worker nuevo se activa al instalarse y la página se recarga en la portada (nunca a mitad de un nivel).

## 9. Fases

### Fase 0: Base y primer despliegue [ENTREGA]
Monorepo, TypeScript, Hono sirviendo la web, PostgreSQL local, Dockerfile y `/api/health`.

**Hecho cuando:** la página y el estado de la base de datos funcionan en local y en Docker. El despliegue en el dominio real se hace en cuanto el servidor esté listo.

### Fase 1: Escritorio [ENTREGA, reducida]
Arranque, inicio de sesión ficticio, escritorio, iconos, menú de inicio, barra de tareas, notificaciones y gestor de ventanas. Incluye tres apps sencillas: Notas, Papelera y Ajustes. Alcance según la tabla del apartado 7.

**Hecho cuando:** alguien que no conoce el proyecto lo abre y lo usa como un PC sin explicaciones; se pueden tener varias ventanas abiertas, moverlas, minimizarlas, maximizarlas y cerrarlas; y funciona la versión móvil.

### Fase 2: Motor y caso 1 [ENTREGA]
Motor con tests, esquema de casos (con `initialState`, condiciones y `scoring`), Correo, Archivos, Seguridad, infección, rescate y pantalla final.

**Hecho cuando:** el caso 1 se puede ganar, perder y recuperar. **Pruébalo con 3 personas antes de seguir.**

### Fase 3: Usuarios y partidas [ENTREGA]
Guardado, puntuación validada en el servidor y ranking. **Se juega sin cuenta.** Al principio había cuentas opcionales (Better Auth), pero se quitaron: en un juego así casi nadie se registra. Ahora basta un nombre opcional, que se pregunta al empezar. La versión con cuentas está en la etiqueta `con-cuentas`. (En la fase 9 volvieron, opcionales y sin contraseña.)

**Hecho cuando:** una partida se retoma al volver a la web y una puntuación inventada por el cliente no cuenta.

### Fase 3.5: Caso 4 y acabado de entrega [ENTREGA]
Caso "Lunes negro" (empieza con el equipo infectado), acabado visual, `DEFENSA.md`, `MANUAL.md`, `ARQUITECTURA.md` y guion de la demo.

**Hecho cuando:** los casos 1 y 4 se completan, cada uno tiene un test de la ruta correcta y otro de una incorrecta, y la demo de 5 minutos está ensayada.

### Fase 4: Más apps y casos 2 y 3 [PORTFOLIO]
Terminal, Red, Navegador y Chat. Gusano que se propaga por el mapa.

**Hecho cuando:** los 4 casos se completan y cada uno tiene un test de la ruta correcta y otro de una incorrecta.

### Fase 5: Panel de administración [PORTFOLIO]
Lista de casos, editor por secciones, validación, vista previa jugable, duplicar y publicar.

**Hecho cuando:** un admin crea y publica un caso sencillo sin tocar código, y un jugador no puede entrar al panel.

### Fase 6: PWA y acabado [PORTFOLIO]
Instalación, modo sin conexión, sonidos, accesibilidad, rendimiento y el acabado fino del escritorio (apartado 7).

**Hecho cuando:** la app se instala y un caso descargado se completa sin conexión y se sincroniza después.

### Fase 7: Entrega final del portfolio [PORTFOLIO]
Test completo con Playwright, copias de seguridad, manual, arquitectura y guion de la demo actualizados.

**Hecho cuando:** hay usuario de demostración, copia restaurada con éxito y una demo de 5 minutos ensayada.

### Fase 8: Tomos [FUTURO, idea del autor]
El juego se organiza en **tomos**. El tomo 1 son los 6 niveles actuales: acaba con la croqueta hacker perdiendo el control y explotando.

- **Tomo 2:** la croqueta vuelve, **¡ahora es de boletus!** 🍄, y trae una amiga: **la porción de tortilla**. Niveles nuevos y más difíciles.
- **Más tomos** según dé de sí la idea: cada uno sube la dificultad.
- **El misterio de fondo:** ¿quién está detrás del hacker? **Es Diego** (el de «YO NO HE SIDO»). En algunos niveles de cada tomo se dejan pistas sueltas. Al principio pasan desapercibidas, se van notando más, y en el **último tomo** se descubre. El final del juego completo, no el de cada tomo, revela a Diego.
- La portada agrupa los niveles por tomo. Un botón a la derecha («Tomo 2 ›») desliza las tarjetas del tomo 1 y enseña las del siguiente. **Hecho:** el carril y el tomo 2 como «Próximamente», solo con un interrogante (sin pistas).

**Trama del tomo 2: el antivirus tortilla.** La hoja de ruta nivel a nivel está en [docs/TOMO2.md](docs/TOMO2.md).
- De repente hay un antivirus nuevo instalado en el PC, «súper novedoso». Es la **tortilla** disfrazada: un antivirus falso (*rogue antivirus* o *scareware*), una amenaza real.
- Durante el tomo siempre parece el bueno, pero deja fallos que lo delatan. Ideas:
  - Encuentra cientos de amenazas en dos segundos.
  - Pide pagar una «licencia premium» para limpiar.
  - El fabricante tiene el nombre casi bien escrito («CroquetOS Securty»).
  - Apaga la protección de verdad sin que nadie la toque.
  - Habla con un dominio raro que se ve en el registro de red.
  - Su «cuarentena» tiene archivos buenos de la empresa.
  - Nadie sabe de dónde salió (encaja con la actualización falsa de la tabla de abajo).
- **Pista para el misterio de Diego:** en el registro aparece instalado por el usuario «dsanz». Pasa desapercibido hasta el último tomo.
- Cuando se descubre, la tortilla sale en **modo hacker**: cambia el icono y la app del antivirus (con una transición suave, sin destellos). El jugador tiene que encontrar el antivirus de verdad, volver a activarlo, quitar el falso y limpiar.
- **Final del tomo:** cuando parece que todo está limpio, aparece la **croqueta de boletus**: «¡HE VUELTO!». El tomo se queda en el limbo.
- **Recursos ya en `apps/web/src/assets/`:** `tortilla.webp` (la buena; no sale en la portada para que sea sorpresa en el nivel 7), `tortilla-hacker.webp` (cuando se descubre) y `croqueta-tomo2.mp4` (la croqueta de boletus para el «¡HE VUELTO!»). Los dos últimos aún no se usan.
- Propuesta: que la tortilla sea el hilo de todo el tomo. En los primeros niveles «ayuda» y deja fallos pequeños; en el penúltimo se descubre, y en el último se limpia y llega el «¡HE VUELTO!».

**Tomo 3: Paco se va de vacaciones.** Último tomo de la historia, con más tocar y menos chat: el trabajo llega por una app de Tickets y hay que investigar registros, cuentas, la red y los aparatos. Termina descubriendo a Diego. Hoja de ruta en [docs/TOMO3.md](docs/TOMO3.md).

**Tomo 4 (extra): cambio de bando.** Se abre al acabar el tomo 3: el jugador hace de hacker ético en una auditoría con permiso contra la oficina inventada. Idea en [docs/TOMO4.md](docs/TOMO4.md).

Ideas de casos para los próximos tomos (todo simulado, como siempre):

| Idea | Qué se aprende |
|---|---|
| SMS del «banco» o de «Correos» con un enlace (smishing) | Los SMS también engañan; mirar el enlace antes de tocar |
| Código QR pegado encima de otro en un cartel (quishing) | Un QR es un enlace escondido |
| USB «perdido» en el aparcamiento | No conectar dispositivos de origen desconocido |
| Avalancha de avisos de «¿eres tú?» en el móvil (fatiga MFA) | No aprobar un inicio de sesión que no has pedido |
| Videollamada falsa del jefe (deepfake), como el nivel 6 pero con vídeo | Verificar por otro canal |
| Actualización falsa de un programa de confianza (cadena de suministro) | Instalar solo desde el sitio oficial |
| Wifi gratis de la cafetería con el mismo nombre que la buena | Redes falsas y por qué usar VPN o datos |
| Enlace de una carpeta compartida «para cualquiera con el enlace» | Permisos al compartir archivos |
| Extensión del navegador que pide leerlo todo | Revisar permisos antes de instalar |
| Oferta de trabajo falsa que pide el DNI | Robo de identidad |
| Ransomware que además amenaza con publicar los datos (doble extorsión) | Por qué copias y avisar no bastan solos |
| Alguien entra detrás de ti por la puerta de la oficina (tailgating) | La seguridad también es física |

### Fase 9: Correo, fallos y sugerencias, y cuentas opcionales [PORTFOLIO]
- **9A (hecha):** botón 🐞 en la portada y en la barra de tareas con un formulario de fallos y sugerencias que llega por correo al autor, enviado con Resend.
- **9B (hecha):** cuentas opcionales y recomendadas, con Better Auth. Registro con correo y nombre de usuario; se entra sin contraseña, con un código de 6 cifras que llega al correo (10 minutos, 3 intentos, guardado con hash). El progreso se junta con el de la cuenta y se sigue en cualquier dispositivo. Se puede cerrar sesión y borrar la cuenta. Se sigue pudiendo jugar sin cuenta.

### Fuera del producto
IA, multijugador, pagos, varias empresas, login social y editor visual de mapas. No los programes ni prepares código "por si acaso".

**Si falta tiempo para la entrega, se recorta en este orden:** caso 4, acabado visual y ranking. El caso 1 completo y bien explicado es el mínimo imprescindible.

## 10. Despliegue en Coolify

- Servidor Ubuntu **ARM64** (Oracle Ampere): comprueba que las imágenes y dependencias tengan versión ARM64.
- Dockerfile multietapa, usuario sin privilegios y healthcheck a `/api/health`.
- PostgreSQL como recurso aparte en Coolify, con volumen persistente y **sin puerto público**.
- Las migraciones se ejecutan una vez antes de arrancar la versión nueva. Si fallan, se detiene el despliegue.
- Copia diaria de la base de datos, guardada también fuera del servidor.
- El panel de Coolify solo es accesible por Tailscale, así que los webhooks de GitHub no llegarán directamente. Empieza con **despliegue manual**; no abras el panel a internet para automatizarlo.

Variables de entorno:

```dotenv
NODE_ENV=production
PORT=3000
DATABASE_URL=
# Opcionales: cuentas (sin ellas, se juega solo sin cuenta)
BETTER_AUTH_SECRET=
BETTER_AUTH_URL=https://que-nos-hackean.jesusgs.es
# Opcionales: correo con Resend (códigos de las cuentas y botón de fallos y sugerencias)
RESEND_API_KEY=
MAIL_FROM=¡Que nos hackean! <no-reply@jesusgs.es>
FEEDBACK_TO=
```

## 11. Primer mensaje para Claude Code

```text
Lee PLAN.md entero. Crea un CLAUDE.md breve con las reglas del apartado 1,
los comandos del proyecto y la estructura. Después prepara solo la Fase 0:
explícame primero qué vas a hacer y qué dudas tienes, y espera mi visto bueno
antes de escribir código.
```

Para las siguientes:

```text
Lee PLAN.md y revisa el estado del repo. Vamos con la Fase N y solo con esa.
Explícame el enfoque antes de programar. Al terminar, comprueba los criterios,
enséñame cómo probarla y actualiza docs/DEFENSA.md.
```
