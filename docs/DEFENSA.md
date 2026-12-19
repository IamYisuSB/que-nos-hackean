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

## Fase 2: Motor y caso 1

### Decisiones importantes, explicadas

- **El motor es una función pura** (`packages/engine/src/reduce.ts`): recibe el caso, el estado y una acción, y devuelve el estado nuevo y una lista de *efectos* (avisos, mensajes, "se ha cifrado", "fin del caso"...). No sabe nada de React, de la red ni del reloj. La web es quien convierte esos efectos en ventanas y notificaciones.
- **El tiempo es una acción más (`TICK`).** Cada acción lleva `at`, los milisegundos desde el inicio. Así el motor es determinista: la misma lista de acciones da siempre el mismo resultado. Por eso podrá repetir la partida el servidor en la Fase 3 (`replay`) para calcular la puntuación oficial.
- **Los casos son datos, no código** (`cases/correo-sospechoso.json`). Un esquema Zod (`packages/shared/src/case.ts`) solo acepta listas cerradas de acciones, condiciones y efectos, comprueba que cada referencia exista (un correo que apunta a un archivo que no existe da error) y rechaza dominios reales e IP públicas. Un caso mal escrito falla al cargar, no en mitad de la partida.
- **Lo que siempre funciona igual va en el motor; lo que cambia en cada caso va en las reglas.** Analizar, poner en cuarentena o restaurar una copia funcionan igual en todos los casos. Qué adjunto infecta, qué dice el jefe o qué objetivo se cumple lo decide el JSON del caso.
- **Briefing guiado por el jefe.** Al entrar, Paco explica la misión paso a paso en el chat, con efecto de escritura, y señala con "¡Aquí!" el icono que hay que abrir. Se puede saltar.
- **Consecuencias visibles.** Si el jugador abre el adjunto, el equipo va más lento, salen ventanas falsas "cutres" (premios, falsos antivirus, falso soporte), el jefe pregunta qué pasa y a los 45 segundos se cifran los archivos y aparece la nota de rescate. Entonces la app Seguridad muestra un plan de rescate de cinco pasos: aislar, analizar, poner en cuarentena, restaurar una copia y avisar. Todo es simulado: las ventanas llevan "simulación educativa" y la de rescate tiene siempre un botón para salir.
- **Recuperarse se aprende haciéndolo** con la app Seguridad: aislar de la red, analizar, poner en cuarentena, restaurar la copia buena (la de hoy está infectada) y notificar el incidente. Pagar el rescate resta puntos y no recupera nada.
- **Los avisos dan tiempo a leerlos.** Duran según lo largo que sea el texto (entre 8 y 20 segundos), se paran mientras el ratón está encima o tienen el foco, y una barrita fina indica cuánto les queda. Además quedan guardados en la campana y los mensajes del jefe, en el chat.
- **El informe final** explica qué señales vio el jugador y cuáles se le escaparon, y por qué le restaron puntos ("Abriste el adjunto «factura_0423.pdf»").

### Preguntas

**1. ¿Por qué el motor no usa `Date.now()` ni temporizadores?**

Porque entonces dos ejecuciones de la misma partida podrían dar resultados distintos. El tiempo entra como dato: cada acción dice en qué milisegundo ocurrió y el navegador envía un `TICK` por segundo. Con eso el motor es determinista y se puede probar con tests (por ejemplo, "si pasan 45 segundos con el equipo infectado, los archivos se cifran") sin esperar 45 segundos de verdad. Y el servidor podrá repetir la partida para comprobar la puntuación.

**2. ¿Qué impide que un caso tenga código malicioso o enlaces reales?**

Los casos son JSON y no pueden contener código: las reglas solo pueden usar acciones, condiciones y efectos de una lista cerrada, validada con Zod. El esquema rechaza dominios que no terminen en `.example` o `.test` e IP que no sean privadas o de documentación. Además, todo el texto del caso se pinta como texto en React, nunca como HTML, y los enlaces de los correos no salen del navegador simulado. Hay tests que comprueban que un caso con un dominio real o una IP pública no se acepta.

**3. ¿Cómo sabes que el caso se puede ganar, perder y recuperar?**

Hay 25 tests del motor que recorren los caminos: reportar el correo sin abrir nada (gana con bonus), abrir el adjunto y dejar que se cifre sin copia válida (pierde), restaurar con la amenaza activa (la copia se corrompe), aislar, limpiar y restaurar la copia buena (recupera), pagar el rescate (penaliza y no recupera) y repetir la partida con `replay` sin los `TICK`. Además lo probé a mano en el navegador: el camino limpio dio 1300 puntos y el camino infectado y recuperado, 650.

## Fase 3: Usuarios y partidas

### Decisiones importantes, explicadas

- **Se juega sin cuenta.** La web abre directamente en los casos, porque obligar a registrarse echa para atrás a quien solo quiere probar. Sin cuenta, la partida se guarda en el navegador (`apps/web/src/game/guest.ts`). La cuenta es opcional: sirve para salir en el ranking y seguir en otro dispositivo.
- **El servidor no se fía del navegador.** El navegador envía la lista de acciones, nunca los puntos. El servidor repite la partida con el mismo motor (`verifyRun`) y calcula la puntuación oficial. Si alguien añade `"score": 999999` a la petición, se ignora.
- **Comprobaciones de la partida:** los tiempos no pueden ir hacia atrás, la partida no puede durar más que el tiempo real desde que se creó, no puede haber acciones después del final y no se puede reescribir lo que ya estaba guardado.
- **Login con Better Auth** (email y contraseña). Guarda las contraseñas con hash, usa cookies `HttpOnly` (JavaScript no puede leerlas), rechaza peticiones de otras webs y limita a 5 intentos de login por minuto. El rol de administrador no se puede enviar desde el registro.
- **Guardado automático en cola** (`apps/web/src/game/sync.ts`). Se guarda un segundo después de cada acción importante, con una sola petición a la vez. Sin conexión, reintenta solo. Al ocultar o cerrar la pestaña se intenta guardar el momento exacto.
- **Retomar es repetir.** No se guarda el estado del PC, solo las acciones. Al continuar, el motor las repite y llega al mismo punto. Las ventanas abiertas no se guardan.
- **Los casos tienen versiones.** Al arrancar, el servidor carga `cases/`. Si un caso ha cambiado, crea una versión nueva y las partidas antiguas siguen usando la suya.
- **Los stickers de Paco son montajes propios** (`apps/web/src/game/Sticker.tsx`). Usan el formato y las frases de memes conocidos, pero no sus imágenes, que tienen derechos de autor. Qué sticker sale y cuándo lo decide el JSON del caso, de una lista cerrada.
- **shadcn/ui** en las pantallas de fuera del PC (cuenta y elección de caso). Los componentes están copiados en `src/components/ui` y usan los colores del sistema.

### Preguntas

**1. ¿Cómo evitas que alguien haga trampas en el ranking?**

La puntuación la calcula el servidor repitiendo las acciones con el motor. Hay tests que comprueban que una puntuación inventada no cuenta y que se rechazan los tiempos imposibles. Lo que no evita es que alguien envíe a mano la lista de acciones correcta: los datos del caso están en el navegador. Para un juego educativo es aceptable, y está documentado en `ARQUITECTURA.md`.

**2. ¿Qué pasa si abro la misma partida en dos dispositivos a la vez?**

Cada guardado tiene que continuar lo que ya hay en el servidor. El primero que guarda sigue jugando; al otro, el servidor le responde con un error 409 (conflicto) y el juego le avisa de que su partida ya no se guarda. Así no se mezclan dos partidas distintas.

**3. ¿Dónde están las contraseñas y quién puede verlas?**

En la tabla `account`, pero solo su hash: un resultado del que no se puede volver a la contraseña. Ni el administrador de la base de datos puede leerla. Todavía no hay recuperación de contraseña porque haría falta un servicio para enviar correos.

## Fase 3.5: Lunes negro y acabado de entrega

### Decisiones importantes, explicadas

- **Los dos niveles enseñan cosas distintas.** El primero, a no caer en la trampa. El segundo, a reaccionar cuando alguien ya ha caído: cortar, investigar, limpiar, restaurar y avisar.
- **El nivel 2 es sobre todo datos.** Está en `cases/lunes-negro.json`. Al motor solo se le añadió el salto del virus a otro equipo (`spread`) y los avisos que dejan de salir al cortar la red (`whileConnected`).
- **La copia de seguridad es un acertijo con lógica.** Hay cuatro copias. El correo llegó a las 13:10, pero se abrió a las 15:41: la buena es la de las 14:00. Las posteriores están cifradas y la del jueves pierde trabajo, así que funciona pero resta puntos.
- **El tiempo no corre durante la llamada.** Nadie pierde puntos por leer despacio. El reloj empieza al colgar.
- **El tono se genera en el navegador** con Web Audio (`apps/web/src/game/ringtone.ts`). No hay archivos de sonido ni derechos de autor, no usa el micrófono y se puede silenciar en la propia llamada.
- **Los dos niveles están abiertos desde el principio.** Así quien evalúa puede ir directo al que quiera.

### Preguntas

**1. ¿Por qué lo primero es aislar el equipo y no apagarlo?**

Aislarlo corta el paso del virus a otros equipos y deja el ordenador encendido para investigar. Al apagarlo se pierde lo que hay en la memoria, que puede ayudar a saber qué ha pasado.

**2. ¿Por qué no basta con restaurar la copia más reciente?**

Porque puede haberse hecho después de la infección y contener ya los archivos cifrados. Hay que saber cuándo empezó el problema y elegir la última copia anterior. Por eso conviene guardar varias copias de fechas distintas y alguna desconectada de la red.

**3. ¿Cuánto cuesta añadir un nivel nuevo?**

Un archivo JSON en `cases/`. El esquema de Zod lo revisa al arrancar: si menciona un archivo o un correo que no existe, la API falla con un mensaje claro en vez de romperse a mitad de partida. Solo hay que tocar el motor si el nivel necesita un comportamiento nuevo, como aquí el salto a otro equipo.

## Nivel 3: La impresora desaparecida

### Decisiones importantes, explicadas

- **No todo es un ataque.** Los dos primeros niveles enseñan a sospechar; este, a comprobar antes de acusar. El problema es una dirección IP mal puesta.
- **El ping que engaña.** `ping impresora` responde desde el principio, pero quien contesta es la cafetera, que ocupa su dirección. Que algo responda no significa que sea quien crees.
- **El orden cuenta.** Hay que mover primero la cafetera. Si se asigna la dirección antes de liberarla, hay un conflicto y se pierden 150 puntos, pero se puede arreglar.
- **La terminal es un intérprete propio** (`packages/engine/src/terminal.ts`). Un `switch` con nueve comandos que reciben texto y devuelven texto. Está en el motor, sin React, para poder probarlo con tests.
- **Red y Terminal solo salen cuando hacen falta.** Los niveles 1 y 2 siguen con el mismo escritorio sencillo.

### Preguntas

**1. ¿Puede un jugador escribir algo peligroso en la terminal?**

No. Lo que escribe nunca llega a una consola de verdad: se compara con una lista cerrada de comandos. No se usa `eval` ni nada parecido, y los archivos que se leen son textos del caso. Hay un test que prueba órdenes como `rm -rf /` y `eval(1)` y comprueba que no hacen nada.

**2. ¿Qué pasa cuando dos aparatos tienen la misma IP?**

Los dos contestan en la misma dirección y los datos llegan unas veces a uno y otras al otro. En el juego, el ping sale como «DUPLICADA» y el mapa marca a los dos. Se evita con un inventario al día y dejando que el router reparta las direcciones.

**3. ¿Por qué 192.168.1.50 no funciona en la red 192.168.10.X?**

Con la máscara 255.255.255.0, los tres primeros números dicen a qué red pertenece un aparato. Como el tercero es distinto, la impresora está en otra red y los ordenadores no la encuentran.

## Nivel 4: Alguien ha entrado

### Decisiones importantes, explicadas

- **Hay que cruzar datos.** El registro de carpetas da la IP que copió la receta. El registro de accesos dice con qué cuenta entró esa IP. Ninguno de los dos basta por separado.
- **Lo raro no siempre es malo.** Paco se conecta desde un hotel, Lucía desde casa y Marta falla tres veces porque olvidó su contraseña. Los correos lo explican. Bloquear a un inocente resta 150 puntos y hay que devolverle la cuenta.
- **El intruso deja otra puerta.** Creó la cuenta «soporte2» para poder volver. Al bloquear a Diego, el registro se mueve y se le ve entrar con ella.
- **El correo trampa viene del dominio auténtico.** En el nivel 1 se aprende a mirar el dominio. Aquí se aprende que no basta si alguien ya está dentro.
- **El registro «en directo» no es aleatorio.** Cada línea dice en el JSON cuándo aparece. Así el servidor puede repetir la partida y obtener los mismos puntos.

### Preguntas

**1. ¿Por qué se bloquea la cuenta antes de cambiar la contraseña?**

Porque el intruso puede tener la sesión abierta, y en muchos sistemas cambiar la contraseña no la cierra. Bloquear corta el acceso en el momento. Después se pone una contraseña nueva y el doble factor, y se devuelve a su dueño.

**2. ¿Cómo consiguió entrar y cómo se evita?**

Diego usaba la misma contraseña en todas partes. Si una web la filtra, los atacantes la prueban en otras. Se evita con una contraseña distinta para cada sitio, un gestor de contraseñas y el doble factor, que pide además un código del móvil.

**3. ¿Qué es una puerta trasera y cómo se encuentra aquí?**

Es un acceso que el intruso deja preparado para volver aunque le quiten el primero. Aquí es una cuenta nueva. Se encuentra comparando la lista de cuentas con el directorio de la empresa: la que no es de nadie sobra.

## Nivel 5: El gusano y el chat de grupo

### Decisiones importantes, explicadas

- **Hay que elegir por dónde empezar.** El gusano salta al minuto y después cada 45 segundos. Analizar, limpiar y actualizar lleva tiempo y solo se hace una cosa a la vez.
- **El chat da las pistas.** Nadie avisa de qué equipo está infectado: lo cuentan los compañeros al quejarse. Pero hay que comprobarlo, porque Paco solo tiene 83 pestañas abiertas.
- **Aislar no siempre es la respuesta.** Parar el servidor sano deja la tienda cerrada y resta 150 puntos. A un equipo sano se le protege actualizándolo.
- **Limpiar no basta.** Si se limpia sin actualizar, el gusano vuelve a entrar y el objetivo se desmarca.
- **Los niveles cuentan una historia.** Cada caso deja una firma del hacker, Croqueta Quemada, y en este se cuela en el grupo.

### Preguntas

**1. ¿En qué se diferencia un gusano de otros virus?**

En que no necesita que nadie abra nada. Aprovecha un fallo del sistema y salta solo por la red. Por eso un equipo puede infectarse aunque su dueño no haya hecho nada mal, como le pasa a Lucía.

**2. ¿Por qué hay que actualizar antes de volver a conectar?**

Porque la limpieza quita el virus, pero no el fallo por el que entró. Si se conecta sin actualizar y queda otro equipo infectado, se contagia otra vez. La actualización cierra ese fallo.

**3. Si el gusano salta solo, ¿cómo comprueba el servidor la puntuación?**

El salto no es aleatorio. Depende del tiempo de cada acción y del estado de los equipos, y sigue siempre el mismo orden. El servidor repite las acciones con el mismo motor y llega al mismo resultado.

## Nivel 6: La voz del jefe y el final

### Decisiones importantes, explicadas

- **La trampa es la propia introducción.** En los otros niveles Paco llama para explicar el problema. Aquí la llamada es la estafa, con su foto y su nombre. El jugador ya confía en él, y de eso se aprovechan estos engaños.
- **Devolver la llamada no sirve.** El número reciente es el del estafador. Hay que llamar al de Contactos, que ya estaba guardado de antes.
- **No todo se rechaza.** La factura de la luz es auténtica y rechazarla resta puntos. El pago de la harina usa el nombre de un proveedor real, pero con otra cuenta y otro dominio.
- **Equivocarse tiene arreglo si se actúa rápido.** Si se paga, el banco puede parar la transferencia al llamarle. Se pierden puntos, pero se aprende qué hacer.
- **En la última llamada se elige qué contestar.** Una respuesta le dice al estafador la palabra clave sin querer. Enseña a preguntar sin dar la solución.
- **El vídeo no se impone.** Se puede saltar y, si el sistema pide menos movimiento, pregunta antes.

### Preguntas

**1. ¿Qué es el «fraude del CEO»?**

Alguien se hace pasar por un jefe y pide un pago urgente y secreto. La prisa evita que se compruebe y el secreto evita que se pregunte. Se corta con una norma sencilla: ningún pago se hace sin confirmarlo por otro medio.

**2. Si la voz y el número parecen los del jefe, ¿cómo se comprueba?**

La voz se puede imitar con inteligencia artificial y el número que aparece se puede falsificar. Hay que colgar y llamar al número guardado. También ayuda acordar en persona una palabra clave, que nunca se dice primero.

**3. ¿Qué se hace si ya se ha enviado el dinero?**

Llamar al banco cuanto antes, porque las primeras horas son las que cuentan para intentar pararlo. Después se avisa al equipo de seguridad, se guardan las pruebas y se denuncia. No hay que callarse por vergüenza.

## Sin cuentas: ranking con un nombre

### Decisiones importantes, explicadas

- **Se quitaron las cuentas.** En un juego así casi nadie se registra. Ahora se juega sin registro y al acabar cada nivel se puede poner un nombre. La versión con cuentas está guardada en git con la etiqueta `con-cuentas`.
- **La base de datos se queda.** Guarda los niveles, las partidas y el ranking. No hacía falta Redis: PostgreSQL ya estaba y no pierde datos si se reinicia.
- **Cada partida tiene un código secreto.** Sustituye a la sesión. El navegador lo envía al guardar y al terminar. El servidor solo guarda su hash.
- **El servidor sigue sin fiarse.** Calcula los puntos repitiendo las acciones y comprueba que la partida no dure más que el tiempo real.
- **Menos datos, menos riesgo.** Ya no se guardan correos ni contraseñas, solo un nombre que el jugador elige. Las partidas abandonadas se borran a la semana.
- **El nombre se filtra.** Hay una lista de insultos que también detecta trucos como «p0ll4». Las palabras cortas solo se rechazan sueltas, para no bloquear nombres como «Penélope».

### Preguntas

**1. Sin cuentas, ¿qué impide que alguien guarde partidas en nombre de otro?**

El código secreto de cada partida. Solo lo tiene el navegador que la empezó y es aleatorio (32 bytes), así que no se puede adivinar. Sin él, el servidor responde como si la partida no existiera.

**2. ¿Por qué se guarda el hash del código y no el código?**

Por si alguien consiguiera leer la base de datos: con el hash no puede rehacer el código ni tocar las partidas. Es lo mismo que se hace con las contraseñas.

**3. ¿Qué pasa si alguien pone un nombre ofensivo?**

El servidor lo rechaza si contiene palabras de una lista, aunque estén disfrazadas con números o símbolos. Ningún filtro es perfecto, así que si se cuela alguno se puede borrar en la base de datos. Además, el límite de peticiones impide llenar el ranking de golpe.

## Progreso y ranking general

### Decisiones importantes, explicadas

- **El nombre se pregunta al empezar, y es opcional.** Pedirlo al final cortaba la celebración. Ahora se pregunta una vez; con «Jugar sin nombre» no se guarda nada, y se puede poner o cambiar luego desde la portada.
- **El progreso vive en el navegador.** Los niveles superados y la mejor puntuación se guardan en localStorage. Sin cuentas no hay otra forma, y así no se guarda nada personal en el servidor.
- **Un código al azar separa a los jugadores.** Dos personas pueden llamarse «Ana». Cada navegador crea un código aleatorio que no dice nada de la persona, y el ranking agrupa por él.
- **Ranking general y medias.** El general suma la mejor puntuación de cada nivel: repetir un nivel solo sube si mejoras. Cada nivel enseña su media y sus mejores.
- **Ventana nativa.** Las ventanas usan `<dialog>` del navegador, que ya atrapa el foco, se cierra con Escape y funciona con lectores de pantalla.

### Preguntas

**1. ¿Por qué no se volvieron a poner cuentas para el ranking?**

Porque traen datos personales (correo y contraseña) y con ellos el RGPD, la recuperación de contraseñas y más riesgo si hay una filtración. Para un juego educativo no compensa: un nombre opcional y un código al azar dan lo mismo sin guardar nada sensible.

**2. ¿Qué es el código del jugador y por qué no es un dato personal?**

Son 16 bytes aleatorios que crea el navegador la primera vez. No sale de ningún dato de la persona ni se puede relacionar con ella; solo sirve para que dos jugadores con el mismo nombre no se mezclen. Si se borran los datos del navegador, se crea otro.

**3. ¿Cómo se calcula el ranking general sin repetir partidas?**

Con `DISTINCT ON` de PostgreSQL se queda la mejor partida de cada jugador en cada nivel. Después se suman por jugador y se ordena por el total. Así jugar diez veces el mismo nivel no suma diez veces.

## Aplicación instalable (PWA)

### Decisiones importantes, explicadas

- **PWA con `vite-plugin-pwa`.** Genera el manifest y el service worker al compilar, con Workbox. Es una dependencia de desarrollo: no va en la imagen del servidor.
- **Instalable, pero no sin conexión.** Se guarda la web en caché para que cargue rápido, pero la API siempre va al servidor, porque las puntuaciones se validan allí.
- **Iconos a partir del logo.** Uno normal y otro «maskable», con margen, para que Android lo pueda recortar en círculo sin cortar el dibujo. El de iPhone lleva fondo, porque iOS no admite transparencia.
- **Caché bien puesta.** Los archivos con hash se guardan un año; el HTML, el service worker y el manifest se comprueban en cada visita.

### Preguntas

**1. ¿Qué es una PWA y qué gana el juego con ella?**

Una web que el navegador deja instalar como si fuera una app: icono en la pantalla de inicio, ventana propia y carga rápida porque guarda sus archivos. Para un juego que se enseña en clase, se abre en un toque y parece una app de verdad.

**2. ¿Por qué no funciona sin conexión?**

Porque el servidor calcula y valida los puntos repitiendo las acciones de la partida. Si se pudiera jugar sin conexión, habría que fiarse del navegador, y cualquiera podría inventarse la puntuación. Por eso la API nunca sale de la caché.

**3. Si publico una versión nueva, ¿cómo le llega a quien ya la tiene instalada?**

El service worker y el HTML se sirven con `no-cache`, así que el navegador los comprueba en cada visita. Los demás archivos cambian de nombre con cada compilación, así que nunca se mezcla lo viejo con lo nuevo.

Al principio no bastaba: el service worker nuevo se descargaba, pero se quedaba esperando un mensaje que nadie enviaba, y había que cerrar todas las pestañas para verlo. Ahora se activa solo al instalarse (`skipWaiting` y `clientsClaim`). La página se recarga sola si estás en la portada; si estás jugando, espera a que vuelvas a ella para no cortarte el nivel. Lo comprobé con una prueba que simula dos despliegues: uno en la portada y otro a mitad de nivel.

## Objetivos que no engañan

### Decisiones importantes, explicadas

- **Si está todo marcado, se acaba.** Antes había una «regla de la casa» escondida (todo a salvo, cuentas bien) que no salía en la lista. Una persona podía marcarlo todo y quedarse sin terminar. Ahora esa regla está repartida en objetivos visibles.
- **Los objetivos miran el estado, no lo que pasó.** Casi todos se marcan con condiciones (`doneWhen`). Si deshaces algo, se desmarca. Antes se marcaban una vez con una regla y se quedaban marcados aunque ya no fuera verdad.
- **Objetivos que aparecen cuando hacen falta** (`showWhen`): «limpia tu PC» solo si abriste el virus, «devuélvele la cuenta a Lucía» solo si la bloqueaste. Así no se destripa el nivel al empezar.
- **Pasos separados y detallados** donde liaban: en el nivel 2, eliminar el virus y recuperar la copia son pasos distintos; en el nivel 3, la impresora y «que ningún aparato se quede con una dirección repetida».

### Preguntas

**1. ¿Cómo sabes que ningún nivel se queda «todo marcado» sin terminar?**

Con un test que juega cientos de partidas al azar en cada nivel, con números aleatorios repetibles, y en cada paso comprueba esa regla. Antes de cambiar los objetivos, el mismo test encontraba miles de casos atascados en los niveles 1, 3 y 4. Ahora, ninguno.

**2. ¿Qué diferencia hay entre marcar un objetivo con una regla y con `doneWhen`?**

La regla se dispara una vez, al hacer algo, y deja el objetivo marcado para siempre. `doneWhen` se vuelve a calcular después de cada acción con el estado real, así que si deshaces algo, se desmarca. Es más honesto con el jugador.

**3. ¿Por qué hay objetivos que no se ven al principio?**

Porque enseñarlos desde el principio daría pistas («tu PC tiene un virus» antes de abrir nada) o confundiría («devuelve la cuenta a Lucía» cuando nadie la ha tocado). Aparecen cuando la situación lo pide y ya no se van, para que el jugador vea qué ha provocado.

## Un caso que pasa en el grupo

### Decisiones importantes, explicadas

- **Todo en el mismo sitio.** En el nivel del gusano la introducción ya era en el grupo de la oficina, pero los objetivos, los puntos y las pistas estaban en el chat privado de Paco. Para verlos había que salir del grupo y te perdías lo que decían los compañeros, que es justo de donde salen las pistas de qué equipo está infectado.
- **Lo decide el caso, no la pantalla.** El motor manda al grupo las guías, las pistas y los avisos del jefe cuando el caso tiene `briefingStyle: "group"`. La interfaz solo pinta los mensajes donde dicen que van.
- **El chat de Paco no desaparece.** Queda para los mensajes privados y, en este nivel, ofrece un botón para volver al grupo.

### Preguntas

**1. ¿Por qué no basta con mover el panel de objetivos al grupo en la interfaz?**

Porque las pistas y las guías son mensajes que crea el motor, y cada mensaje dice si es del grupo o privado. Si solo movía el panel, al pedir una pista la respuesta habría llegado al chat de Paco y el jugador no la vería. Por eso el cambio empieza en el motor.

**2. ¿Cómo compruebas que en ese nivel no se escapa nada por privado?**

Con un test que juega el nivel entero hasta ganar y comprueba que ningún mensaje es privado. Al escribirlo salieron siete reacciones de Paco en el caso que seguían yendo al chat privado. Las cambié de sitio.

**3. ¿Y en los demás niveles?**

No cambia nada: Paco explica el caso por su chat (o por teléfono), así que los objetivos y las pistas siguen ahí, y el grupo es para lo que comentan los compañeros.

## Portada por tomos

### Decisiones importantes, explicadas

- **Un carril que se desliza.** Los tomos están uno al lado del otro en una fila, y se ve uno cada vez. El botón «Tomo 2 ›» mueve la fila con una transición CSS (`transform`), que es suave y no recoloca la página entera en cada fotograma.
- **Lo que no se ve no se puede pulsar.** El tomo escondido lleva el atributo `inert`: el tabulador y los lectores de pantalla se lo saltan. Así nadie acaba pulsando un nivel que está fuera de la pantalla.
- **Accesible.** Con «reducir movimiento» activado, el cambio es instantáneo y la flecha que invita a pulsar se queda quieta.

### Preguntas

**1. ¿Por qué el tomo 2 no ocupa lo mismo que el tomo 1 en el móvil?**

Porque en el móvil los seis niveles van uno debajo de otro y la fila mediría lo que el más alto. El tomo que no se ve tiene alto cero (su contenido se sale y la fila lo recorta), así la página mide lo que el tomo que estás viendo.

**2. ¿Por qué el tomo 2 no cuenta todavía de qué va?**

Porque es «Próximamente» y la gracia de la historia es descubrirla jugando. La tarjeta solo enseña un interrogante: el personaje nuevo se descubre al empezar el nivel 7.

**3. ¿Cómo sabes que funciona en todas las pantallas?**

Con una prueba automática en el navegador, en ordenador, en móvil y con «reducir movimiento». Comprueba que el tomo 2 entra en la pantalla al pulsar el botón, que se vuelve al tomo 1 y que la página no se desborda hacia los lados.

## Nivel 7: Antivirus nuevo, vida nueva

### Decisiones importantes, explicadas

- **Un SMS, no un correo.** El tomo 2 empieza con *smishing* (phishing por SMS) porque mucha gente desconfía del correo, pero no del móvil. El truco para descubrirlo es el mismo del nivel 1: mirar cómo TERMINA la dirección del enlace. Además, hay un SMS auténtico de la misma empresa para compararlo.
- **Nombres inventados.** El SMS es de «PaqueXpress», una mensajería que no existe, aunque en la vida real suelen hacerse pasar por empresas de paquetería conocidas. Así se cumplen las reglas del proyecto y la lección es la misma.
- **Contestar en el chat.** Lucía pregunta en el grupo si paga, y el jugador elige qué decirle. Una respuesta mala resta; decirle que pague, o no contestar a tiempo, hace perder. Así se practica avisar a los compañeros, que es parte de la respuesta a un incidente.
- **El antivirus acierta… pero algo no cuadra.** TortillaGuard bloquea la página falsa, pero su análisis «encuentra» 347 amenazas en 2 segundos y no dice cuáles. Paco no hace caso («mi cuñado es un sabio»). Es la primera pista de la historia del tomo.

### Preguntas

**1. ¿Por qué el nivel enseña a no fiarse del antivirus si en este nivel funciona bien?**

Porque ninguna herramienta acierta siempre. Si una respuesta del chat es «tranquila, el antivirus lo bloquea», resta puntos: la decisión es de la persona. Y la rareza del análisis prepara la historia: en los siguientes niveles el antivirus empieza a fallar.

**2. ¿Cómo se pierde por tiempo sin que el servidor y el navegador den resultados distintos?**

La pregunta de Lucía guarda cuándo apareció. Cada acción lleva su momento (`at`), y el motor comprueba si ya pasó el plazo. Como el motor es una función pura, el servidor repite las mismas acciones y llega al mismo final.

**3. ¿Qué tomo es cada nivel y dónde se guarda?**

No se guarda: sale del número de nivel (del 7 al 12, tomo 2). Así no hace falta cambiar la base de datos ni los casos que ya existen, y la portada solo agrupa.

## Portada más clara y atajo de pruebas

**1. ¿Qué cambió en la portada y por qué?**

Arriba hay una barra con el jugador, los niveles superados y el ranking. Hay un solo botón grande para jugar, con el nombre del siguiente nivel debajo. Cada tarjeta muestra su estado: Sin jugar, Siguiente, A medias, Superado o Bloqueado. Así el jugador sabe de un vistazo por dónde va. El aviso legal pasa al pie para no robar atención.

**2. ¿Cómo pruebas el tomo 2 sin superar los seis primeros niveles?**

En modo desarrollo sale el botón «Abrir tomos» en la barra de opciones. Abre todos los tomos y se guarda en el navegador. Solo existe si `import.meta.env.DEV` es verdadero, y Vite quita ese código al compilar para producción: el jugador nunca lo ve.

**3. ¿Ese atajo no deja hacer trampas en el ranking?**

No. Solo cambia lo que enseña la portada. El servidor vuelve a jugar cada partida con el motor antes de aceptar la puntuación, y en la web publicada el botón ni siquiera existe.

**Extra. ¿Por qué el PIN del tomo 2 es 4321?**

Es un chiste con lección: en la oficina «por fin» cambiaron el PIN, pero solo le dieron la vuelta y lo volvieron a pegar en el pósit. Cambiar una contraseña no sirve de nada si la nueva es igual de fácil y sigue a la vista.

## Portada: barra de opciones y cuadro de progreso

**1. ¿Por qué las opciones van en una barra a la derecha (y abajo en el móvil)?**

Es el patrón de las apps: una barra fija con icono y nombre, siempre en el mismo sitio. En el móvil va abajo, al alcance del pulgar; en PC, a la derecha, para dejar el centro libre al logo y a los niveles.

**2. ¿Qué enseña el cuadro de progreso?**

Cuántos niveles llevas, el porcentaje y una barra con un tramo por nivel: verde si está superado, con borde que parpadea suave si es el que toca, y un hueco entre tomos. Así se ve de un vistazo cuánto falta.

**3. ¿Dónde está la lógica de la portada?**

En el hook `useLobby`: carga los niveles, decide qué tomos están abiertos y cuál es el siguiente, y empieza o continúa partidas. `LobbyScreen` solo pinta. Llegamos a probar una segunda portada con la misma lógica y la descartamos: bastó con borrar sus archivos.

**Extra. ¿Qué es unslop-ui y qué cogiste de ahí?**

Es una guía con licencia MIT para quitar a las interfaces el «aspecto de hecho con IA». De ella saqué cinco cambios: iconos SVG propios en lugar de emojis en botones y etiquetas; botón grande de color sólido y sin resplandor; sombras neutras en las tarjetas; las cápsulas de arriba sin efecto cristal, y nada de animaciones dobles al pasar el ratón. No apliqué la regla de «nada de iconos dentro de cuadros de color»: los banners de cada nivel son la personalidad del juego.

## Niveles en orden y reiniciar con aviso

**1. ¿Por qué los niveles van en orden?**

Cada nivel se apoya en lo que enseñó el anterior, y la historia sigue un orden. Un nivel se abre al superar el anterior; uno ya superado sigue abierto siempre, para poder repetirlo. La tarjeta cerrada dice qué nivel falta («Supera el nivel 3»).

**2. ¿Por qué empezar de cero pregunta antes y repetir no?**

Empezar de cero un nivel a medias borra lo que llevabas: es una acción que no se deshace, así que el botón es rojo y abre un aviso. Repetir un nivel superado no pierde nada (la mejor puntuación se guarda), así que entra directo.

**3. ¿Dónde está la regla del orden y se puede saltar?**

En `useLobby`, que decide qué niveles se pueden jugar. Es una ayuda de la portada, no una barrera de seguridad: el servidor valida cada partida igual, juegue el nivel que juegue.

## TortillaGuard se queda con Seguridad

**1. ¿Por qué en el tomo 2 desaparece la app Seguridad?**

Es la historia del tomo: el antivirus nuevo «lo hace todo él» y te quita el control de la seguridad sin que nadie se dé cuenta. Es lo que hacen los antivirus falsos de verdad. En los últimos niveles habrá que encontrar la app de verdad y recuperarla.

**2. ¿Hubo que cambiar el motor del juego?**

No. Las pestañas de TortillaGuard lanzan las mismas acciones que Seguridad (analizar, aislar, cuarentena, restaurar, notificar). Las reglas, la puntuación y la validación del servidor no cambian. Solo cambia dónde están los botones. Cada caso lo activa con `antivirus.takesOverSecurity`.

**3. ¿Cómo evitas duplicar código entre las dos apps?**

La lógica (equipo, amenazas detectadas, copias, plan de rescate) está en el hook `useSecurityModel`. Seguridad y TortillaGuard lo usan y cada una la pinta con su estilo. Además, el esquema no deja que la guía señale Seguridad en un caso donde está oculta.

## Chat que «escribe», avisos con foto y sonido

**1. ¿Cómo se consigue que se vea «Lucía está escribiendo…» sin tocar el motor?**

El motor guarda cuándo llega cada mensaje. La pantalla añade un retraso de «escritura» según lo largo que sea el texto (entre 1,2 y 3,5 segundos) y enseña los mensajes uno detrás de otro. Mientras falta alguno, sale la burbuja con los tres puntos y no se ofrecen respuestas. Es solo presentación: la puntuación y la validación del servidor no cambian.

**2. ¿De dónde sale el sonido de los avisos? ¿Se puede quitar?**

Se genera en el navegador con Web Audio: dos notas cortas, sin archivos de audio. El altavoz de la barra de tareas lo silencia, y es el mismo ajuste que ya usaban la llamada y Ajustes, así que se recuerda al recargar. Con el sonido quitado, el aviso sigue saliendo con la foto y el texto.

**3. ¿Por qué el nivel 7 va más despacio y los demás no?**

El ritmo es un dato de cada caso (`afterMs`, plazo de Lucía), no del código. En el nivel 7 Lucía pregunta a los 2 minutos y da minuto y medio, para que dé tiempo a leer el SMS en el móvil antes. La burbuja de «escribiendo», las fotos y el sonido sí valen para todos los niveles, porque son parte de la interfaz.

## Nivel 8: el QR de la cafetería

**1. ¿Los QR de la foto se pueden escanear con un móvil de verdad?**

No deberían: la foto está hecha con IA y sus QR son parte del dibujo. Antes de publicarla hay que escanearlos con un móvil para comprobar que no abren nada. En el juego, Lucía manda la foto al grupo y cada QR es un botón encima de ella: al tocarlo, se ve a dónde lleva, que es siempre un dominio inventado `.example`. Además, el caso no puede traer la dirección de una imagen: solo elige una foto de una lista cerrada que está en la web.

**2. ¿Por qué aquí equivocarse con Lucía no hace perder, y en el nivel 7 sí?**

Porque enseña lo que pasa después. Si Lucía da la contraseña, en Cuentas aparece alguien entrando desde otro país y hay que bloquear su cuenta y protegerla. Es lo que se hace en una empresa de verdad: el daño no se deshace, pero se corta a tiempo. Cuesta 200 puntos, y el objetivo «que Lucía no dé su contraseña» se cambia por el de proteger su cuenta. (Más tarde le puse reloj: si la cuenta sigue abierta minuto y medio, el intruso se lleva los datos y sí se pierde).

**3. ¿Qué tuviste que añadir al motor?**

Poco, y todo es genérico, para que lo puedan usar otros niveles. Dos acciones para cualquier enlace (reportarlo y pasarlo por el antivirus), un efecto que marca una cuenta como robada a mitad de partida, `hideWhen` para quitar un objetivo que ya no se puede cumplir y `ends` para que una mala respuesta cierre la conversación. Con los tests salió un fallo: como avisar a Lucía era opcional, se podía ganar antes de que ella preguntara. Por eso ahora es obligatorio, y si Lucía da la contraseña se cambia por el otro objetivo.

## Nivel 9: el USB del aparcamiento

**1. ¿Qué es el *baiting* y por qué un USB?**

Es dejar un cebo para que alguien pique por curiosidad. Un USB «confidencial» tirado en el aparcamiento es el ejemplo clásico: quien lo encuentra quiere saber qué hay dentro. Al abrirlo, el archivo `Nominas_2027.pdf.exe` parece un PDF, pero es un programa. Lo correcto es no enchufarlo nunca y entregarlo a quien lleve la seguridad.

**2. ¿Cómo se arregla el PC de Marta desde el tuyo sin tocar el motor?**

El motor ya sabía aislar, analizar y poner en cuarentena cualquier equipo de la oficina, siempre que el tuyo tenga red (lo usaba el nivel del gusano). Lo nuevo es solo de pantalla: TortillaGuard enseña una tarjeta por equipo en las pestañas «Red» y «Amenazas». Si el PC de Marta sigue conectado 75 segundos, el virus salta a la carpeta compartida, se lleva las nóminas y se pierde.

**3. ¿Qué pinta la cuarentena llena de archivos buenos?**

Es el fallo del antivirus en este nivel, y prepara el siguiente: ha escondido la receta y las nóminas «por seguridad», y para sacarlas pide pagar el Premium. Un antivirus que te quita tus archivos y te cobra por devolverlos se comporta como un programa malicioso. Paco, como siempre, lo defiende porque se lo recomendó su cuñado.

## Más dificultad en el tomo 2

**1. ¿Por qué el tomo 2 era más fácil que el 1 y qué cambiaste?**

Porque Paco decía en cada paso qué pestaña abrir y qué botón pulsar, y la respuesta buena del chat era siempre la más larga. Cambié tres cosas en los niveles 7 a 10. Paco ya no sabe de seguridad: cuenta lo que pasa, pero no dónde tocar (eso queda para las pistas, que cuestan 75 puntos). Las respuestas salen barajadas y las malas suenan razonables y miden parecido. Y los errores tienen reloj: si una cuenta robada o un PC infectado no se arreglan a tiempo, se pierde.

**2. ¿Cómo barajas las respuestas sin que cambien al recargar?**

Con un número sacado del texto de cada respuesta (un *hash*), y se ordenan por ese número. Siempre sale el mismo orden para las mismas respuestas, así que al recargar o al volver a pintar la pantalla no se mueven. No uso `Math.random`, que haría que la partida no se pudiera repetir igual. Al principio el número salía de la pregunta y del identificador, y la buena caía siempre la segunda; con una mezcla mejor la posición varía de una pregunta a otra.

**3. ¿El reloj de los errores no hace el juego injusto?**

No, porque siempre hay tiempo para arreglarlo: minuto y medio para bloquear una cuenta robada y 75 segundos para aislar un PC infectado. Lo que enseña es que en un incidente real el tiempo cuenta: cuanto más tarda uno en reaccionar, más datos se lleva el intruso. Lo comprueban los tests del motor: bloqueada a tiempo no se pierde, y si no, sí.

## Nivel 10: ¿Eres tú?

**1. ¿Qué es la fatiga de MFA?**

El intruso ya tiene la contraseña y solo le falta que el dueño apruebe el «¿Eres tú?» del móvil. Así que lo pide una y otra vez, esperando que alguien diga «Sí» por cansancio o por error. Si te llega uno y no estás iniciando sesión, la respuesta es «No», y además hay que cambiar la contraseña: alguien la tiene.

**2. ¿Por qué no se puede ganar nada más empezar?**

Porque en un caso, los objetivos que aún no han aparecido no cuentan. Al principio solo se veía «Notifica el incidente», y notificar a los 2 segundos ganaba la partida. Un test lo detectó. Ahora ese objetivo no cuenta como hecho hasta que llega el cobro de TortillaGuard, y para entonces ya están a la vista los demás.

**3. ¿La foto de las croquetas es real?**

Es una imagen hecha con IA de un bar inventado, El Rincón de Manoli. Como las demás fotos, está en la web, y el caso solo elige su nombre de una lista cerrada. No lleva ningún QR ni enlace: está para que las croquetas sigan siendo protagonistas.

## Nivel 11: La licencia Premium

**1. ¿El vídeo que no se deja cerrar no rompe la regla de no bloquear al jugador?**

No bloquea el navegador: es una ventana del PC del juego (un reproductor falso) que no se cierra ni se pausa durante 31 segundos, como hace el *scareware* de verdad, y luego se cierra sola. No fuerza pantalla completa, dice «Simulación», enseña cuánto falta y la pestaña se puede cerrar siempre. Cada vez que se entra en el nivel sale un aviso de fotosensibilidad y de sonido fuerte, con tres opciones: jugar entero, sin sonido o sin vídeo. Además, el vídeo se recodificó para suavizar los destellos (en los 31 segundos que se usan, los cambios bruscos de brillo bajaron de 74 a 11), el sonido va al 40 % y, con «reducir movimiento», el vídeo no se ve.

**2. ¿Qué enseña la cuenta atrás si al llegar a cero no pasa nada?**

Justo eso: que es mentira. Los antivirus falsos meten prisa con alarmas y relojes para que pagues sin pensar. En el nivel, la cuenta llega a cero, no pasa nada y empieza otra con «¡ÚLTIMO AVISO!». El reloj de verdad es otro: la paciencia de Paco. Si nadie le convence a tiempo, paga y se pierde.

**3. ¿Cómo evitas que el informe de pruebas se gane adivinando?**

Las pruebas falsas se parecen mucho a las buenas: cambian el dominio, el usuario que lo instaló o si las nóminas están borradas o solo escondidas. Para distinguirlas hay que haber mirado la pestaña Red, la cuarentena y Ajustes. Cada prueba falsa resta 50 puntos y una denuncia con menos de 3 buenas también resta, sin decir cuáles fallan. Además, no se puede denunciar hasta que Paco esté frenado y el cobro rechazado.

**4. ¿Explicar dónde denunciar no hace el nivel demasiado fácil?**

No, porque lo difícil no es encontrar el botón, sino distinguir las pruebas buenas de las falsas, y eso el juego nunca lo dice. La denuncia era una mecánica nueva que nadie presentaba, y con el vídeo, la alarma, el cobro y Paco a la vez, la gente se perdía. Ahora Paco la presenta al empezar, los objetivos van por orden de urgencia y, al frenarle, Paco dice dónde denunciar. Además, el chat ya no se queda en una línea cuando hay respuestas que elegir: la conversación tiene un alto mínimo y son las respuestas las que se desplazan.

## Nivel 12: La tortilla al descubierto

**1. ¿Qué es la doble extorsión y por qué no basta con tener copias?**

El atacante cifra los archivos y, además, se lleva una copia antes de cifrar. Las copias de seguridad devuelven los archivos, pero no deshacen el robo: la información sigue en sus manos. Por eso el nivel no se gana con restaurar. Hay que avisar del incidente y también de la fuga de datos, que en la vida real se comunica a la autoridad de protección de datos y a las personas afectadas. Pagar tampoco sirve: no hay forma de comprobar que borra su copia, y suele pedir más.

**2. ¿Cómo se esconde la app Seguridad sin que el juego haga trampas?**

El programa existe siempre, pero apagado y con otro nombre: «Optimizador Croquetil». Su ventana no hace nada y dice «Estado del servicio: detenido». La pista está donde estaría en un PC de verdad: en Ajustes → Programas instalados, su fabricante es CroquetOS Security. Todos los programas apagados tienen el botón «Activar», para que el botón no delate cuál es; la nube caducada lo rechaza y explica por qué. Todo son datos del caso (`disguise`, `app`), no código especial para este nivel.

**3. ¿El enlace a Ko-fi del final no rompe la regla de no salir del navegador simulado?**

No. Esa regla es para los enlaces de dentro del juego, como los de los correos, que nunca salen del PC simulado. El Ko-fi está en los créditos, fuera de la simulación: es un enlace normal del autor, que solo se abre si el jugador lo pulsa, en otra pestaña y con `rel="noopener noreferrer"`. El juego no manda nada ni guarda nada al pulsarlo.

## Fase 9A: Fallos y sugerencias (botón 🐞)

**1. ¿Por qué el correo con el aviso va solo en texto y no en HTML?**

Porque lo escribe cualquiera. Si el mensaje se metiera en un correo HTML, alguien podría colar enlaces disfrazados, imágenes que avisan de cuándo se abre el correo o código. En texto plano, lo que llega es exactamente lo que se escribió. Además, el asunto se deja en una sola línea: así nadie puede meter saltos de línea para intentar añadir cabeceras al correo. El correo del código de las cuentas sí lleva HTML, porque no tiene nada escrito por el jugador: lo único que cambia son las 6 cifras, y se comprueba que solo sean cifras antes de meterlas.

**2. ¿Cómo se evita que un bot llene el correo de basura?**

Con tres barreras. El formulario tiene un campo trampa escondido para las personas: los bots rellenan todos los campos, así que si llega relleno se le responde que todo ha ido bien, pero no se envía nada. Además, cada IP puede mandar 5 avisos por hora y hay un tope de 50 al día en total, que deja sitio en el plan gratuito de Resend (100 correos al día) para otros correos. Y el esquema limita el tamaño: entre 10 y 2000 caracteres.

**3. ¿Por qué llamar a Resend con `fetch` y no instalar su librería?**

Solo hace falta una llamada: enviar un correo. Con `fetch` son unas pocas líneas, sin una dependencia más que mantener y revisar. Además, el envío está detrás de una función (`mailer`) que se le pasa a la ruta: en los tests se usa una falsa y no se manda nada, y en local, sin clave de Resend, el correo se escribe en la consola del servidor.

## Fase 9B: Cuentas opcionales sin contraseña

**1. ¿Por qué entrar con un código por correo y no con contraseña?**

Porque no hay contraseña que robar, olvidar o repetir en otras webs. Para entrar hace falta tener acceso al correo en ese momento. El código es de un solo uso, caduca a los 10 minutos, admite 3 intentos y en la base de datos se guarda con hash: quien la leyera no podría usarlo. Además, hay un límite de 3 códigos y 5 intentos por minuto e IP, para que nadie pueda probar códigos a lo bestia. Y el correo con el código recuerda lo mismo que enseña el juego: no le des el código a nadie.

**2. ¿Cómo se evita que alguien averigüe qué correos tienen cuenta?**

Pedir un código responde siempre lo mismo, exista o no la cuenta, y el correo se envía sin esperar, para que la respuesta tarde igual en los dos casos. Solo quien mete un código correcto (es decir, quien tiene acceso a ese correo) se entera de si había cuenta. El nombre de usuario sí se comprueba antes de pedir el código, pero eso es público igualmente: sale en el ranking.

**3. ¿Qué pasa con el progreso si alguien juega sin cuenta y luego la crea, o entra desde otro dispositivo?**

No se pierde nada. Al entrar, el progreso del navegador se junta con el de la cuenta, nivel a nivel, quedándose con la mejor puntuación y con si se superó alguna vez. La cuenta guarda también el código de jugador del navegador donde se creó; al entrar desde otro dispositivo, ese navegador lo adopta, así que en el ranking sigue siendo la misma persona. Al cerrar sesión, el navegador olvida la cuenta por si es un ordenador compartido, pero todo sigue guardado en ella. Y quien no quiera cuenta puede seguir jugando como siempre.

## Nivel 13: Paco en la playa (tomo 3)

**1. ¿Por qué Vigía no guarda los cientos de intentos del ataque y los calcula cada vez?**

Porque el motor es una función pura que el servidor repite para comprobar la puntuación. Guardar cientos de filas en el estado haría la partida más pesada y no aportaría nada: los intentos se deducen siempre igual de los datos del caso (cuándo empezó el ataque, cada cuánto prueba y qué cuentas) y del estado (cuándo se bloqueó la dirección). `siemEvents` los genera en el momento: con los mismos datos salen exactamente los mismos eventos, en el navegador y en el servidor.

**2. ¿Por qué no deja «Forzar cambio» en la cuenta de Lucía y obliga a bloquearla antes?**

Porque es lo que pasa de verdad: cambiar la contraseña no cierra la sesión que el atacante ya tiene abierta. Si el juego lo dejara, el jugador creería que ha echado al intruso y no sería así. Por eso el motor rechaza la acción y explica el motivo, y el camino correcto es el de siempre: bloquear la cuenta (se cierran todas las sesiones) y luego protegerla, que pone contraseña nueva y verificación en dos pasos.

**3. ¿Por qué los tickets se cierran con condiciones y no con un botón que siempre funciona?**

Para que el jugador tenga que arreglar el problema y no solo decir que lo ha arreglado, como en un soporte de verdad. Cada ticket lleva en el caso las condiciones que tienen que cumplirse (por ejemplo, dirección bloqueada y contraseña de Marta cambiada). Si no se cumplen, quien lo abrió contesta con lo que le sigue pasando, que hace de pista sin decir la solución. Los tickets que piden una decisión, como el de Diego, se contestan eligiendo respuesta, y el esquema no deja mezclar las dos formas en el mismo ticket.

### Nivel 13: la reforma de Vigía

**1. ¿Por qué Vigía pasó de una sola lista de eventos a tres pestañas?**

Porque al probarlo, hasta el autor se perdía. Las pestañas siguen el orden del trabajo de verdad: primero ver quién intenta entrar y cortarlo en el cortafuegos («Direcciones»), luego devolver el acceso a la gente («Cuentas bloqueadas») y, si hace falta investigar más, el «Registro» completo. La dificultad está en decidir qué IP bloquear, no en encontrar los botones.

**2. ¿Por qué no se puede quitar el bloqueo de una cuenta mientras la IP sigue atacando?**

Porque en la realidad la cuenta se volvería a bloquear con el siguiente intento fallido, y Marta seguiría igual. El motor calcula cuándo acaba el bloqueo a partir del último intento del ataque contra esa cuenta: mientras la dirección siga abierta, la cuenta atrás vuelve a empezar. Si el jugador lo intenta, el juego lo rechaza y le explica por qué, así aprende el orden: primero cortar el ataque y después desbloquear.

**3. ¿Dónde se guarda la cuenta atrás de cada cuenta bloqueada?**

En ningún sitio: se calcula. El estado solo guarda cuándo se bloqueó la IP y cuándo se desbloqueó cada cuenta. La función `accountLock` deduce el resto a partir de los datos del caso (`lockouts` y `spray`) y del tiempo de la partida. Así el servidor, al repetir las acciones para comprobar la puntuación, llega exactamente al mismo resultado.

## Nivel 14: El wifi del bar (tomo 3)

**1. ¿Cómo se enseña a distinguir la red falsa sin decir cuál es?**

La app enseña lo mismo que enseñaría un portátil de verdad: el nombre, la señal, si pide clave y, en los detalles, el aparato que la emite. La falsa tiene más señal y no pide clave, que es justo lo que la hace atractiva, pero la emite un aparato que no es el router del bar y, al conectarse, pide la cuenta del trabajo. El jugador tiene que juntar esas pistas. Si se equivoca, resta, y la VPN no le deja seguir hasta que salga de ahí.

**2. ¿Por qué el portal falso no tiene campos para escribir?**

Porque el juego no debe pedir contraseñas, ni de mentira: un jugador podría escribir la suya de verdad. Los campos salen ya rellenos, como si lo hubiera hecho el navegador, y solo hay un botón. La lección es la misma, porque iniciar sesión entrega la cuenta de Alex y hay que recuperarla.

**3. ¿Por qué cambiar de red apaga la VPN?**

Porque una VPN de verdad va unida a la conexión: si cambias de red, se corta y hay que volver a conectarla. Así el jugador aprende a comprobar la VPN cada vez que cambia de red y no a darla por hecha. Además, el juego no deja activarla en una red que tiene pendiente su página de inicio de sesión, que es lo que pasa en la realidad con los portales de los wifis públicos.

## Nivel 15: La air fryer conectada (tomo 3)

**1. ¿Por qué los aparatos se pueden mover arrastrando y también con un botón?**

Arrastrar es lo natural en un mapa y es lo que pedía el plan del tomo, pero no sirve a quien usa teclado ni funciona bien con el dedo en el móvil. Por eso cada aparato es un botón que abre su ficha, y en la ficha está «Mover a la red de invitados». Las dos formas mandan la misma acción al motor, así que el resultado y la puntuación son idénticos.

**2. ¿Qué enseña separar la red de la oficina y la de invitados?**

Que no todo lo que tiene wifi debe ver los ordenadores. Si alguien controla la air fryer y está en la red de invitados, solo sale a Internet: no llega al servidor. Por eso el juego no castiga que la air fryer tenga un fallo, sino que siga en la red de la oficina: ahí es donde entra en el servidor. También hay una trampa al revés: pasar a invitados la impresora o el servidor resta, porque la gente se queda sin poder trabajar.

**3. ¿Por qué el nivel tiene un correo del fabricante que dice que no cambies la contraseña?**

Porque es un engaño típico: «déjala así para que soporte pueda entrar». La contraseña de fábrica la conoce cualquiera, porque viene en el manual y en Internet, así que dejarla es dejar la puerta abierta a todo el mundo, no solo a soporte. El correo llega de madrugada, a las 03:12, la hora de siempre del villano, y es una pista más de quién está detrás.

## Nivel 16: Los registros no mienten (tomo 3)

**1. ¿Por qué las tarjetas de la línea de tiempo no llevan la hora?**

Porque entonces ordenar sería trivial y no se aprendería a leer registros. La hora está en Vigía: el jugador tiene que buscar cada tarjeta en el registro, con el filtro de archivos o buscando por cuenta o IP, y así descubre por sí mismo qué pasó y en qué orden. Además hay tarjetas de relleno que sí pasaron pero no son de la intrusión, como la copia de seguridad, para que tenga que pensar qué es parte del ataque.

**2. ¿Cómo encaja arrastrar una tarjeta a cualquier puesto con un motor que solo guarda acciones sencillas?**

El motor solo conoce acciones de un paso: añadir al final, descartar, devolver, subir y bajar. Cuando el jugador suelta una tarjeta encima de otra, la app calcula cuántos puestos tiene que subir o bajar y manda esas acciones una tras otra. Así el servidor puede repetir la partida y comprobar la puntuación sin saber nada de ratones, y quien juega con teclado usa los mismos botones de subir y bajar.

**3. ¿Por qué al comprobar una línea mal hecha solo se dice cuántas tarjetas fallan?**

Si dijera cuáles, bastaría con probar y corregir sin mirar los registros. Diciendo solo cuántas, el jugador sabe si va cerca, pero tiene que volver a Vigía a comprobar las horas. Y cada comprobación fallida resta un poco, para que no compense probar al azar.

## Nivel 17: Desde el chiringuito (tomo 3)

**1. ¿Por qué notas de voz y no una videollamada, como decía el plan?**

Porque el nivel 6 ya era una llamada de «Paco» pidiendo un pago urgente, en secreto y sin que le llamaras. Una videollamada con la misma petición habría sido el mismo nivel con otra imagen. Con notas de voz desde un número nuevo se enseña otro timo muy real («se me ha roto el móvil, este es mi número nuevo»), y la petición también cambia: ya no es dinero, sino que soporte le quite la verificación en dos pasos al jefe. Además, los generadores de vídeo gratuitos solo daban clips de pocos segundos y bloqueaban el guion por parecer una estafa de verdad.

**2. Si el audio suena igual que Paco, ¿cómo se supone que el jugador lo descubre?**

Precisamente no se descubre por la voz: esa es la lección. Las pistas son el número desconocido (el chat avisa de que no está en tus contactos), que pida no llamarle al de siempre, la prisa y que pida quitar una protección. La forma segura es comprobarlo por otro camino: llamar al número de Contactos. Pedir la palabra clave también sirve: el falso se escaquea. Y como cada nota tiene su transcripción, se puede jugar igual sin sonido.

Además, el caso no acaba al bloquear el número: el estafador cambia de disfraz y llama haciéndose pasar por la operadora para que le leas el código de un duplicado de SIM. Así se ve que un ataque de ingeniería social no es un solo mensaje, sino un plan con varios intentos que se apoyan en lo que ya sabe.

**3. ¿Cómo se añadió una tercera conversación al chat sin romper los niveles anteriores?**

Antes un mensaje solo podía ir al chat del jefe o al grupo. Ahora puede llevar además el id de un personaje con número propio, y la web enseña una pestaña por cada número que ha escrito. Todo lo que ya existía (preguntas del chat, mensajes que mandan las reglas) acepta ese campo de forma opcional, así que los casos viejos siguen igual. Bloquear el número es una acción del motor como cualquier otra, de modo que el servidor puede repetir la partida y comprobar la puntuación.
