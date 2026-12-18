# Arquitectura

Resumen técnico de cómo está montado el juego. El plan completo está en [PLAN.md](../PLAN.md).

## Piezas

```text
cases/*.json  ──►  packages/shared (esquema Zod)  ──►  packages/engine (reduce, replay)
                                                          │
                                   apps/web (React) ◄─────┘──────► apps/api (Hono)
```

- **`packages/shared`**: esquemas Zod y tipos comunes. `case.ts` define qué es un caso válido.
- **`packages/engine`**: el motor. TypeScript puro, sin React, red, reloj ni base de datos.
- **`apps/web`**: el PC simulado. Pinta el estado del motor y traduce sus efectos en ventanas, avisos y mensajes.
- **`apps/api`**: servidor Hono. Cuentas, partidas, ranking y validación de puntuaciones. También sirve la web compilada.

## El motor

```ts
reduce(caseData, state, action) -> { state, effects }
```

1. Comprueba que la partida sigue en juego y que la acción no viaja hacia atrás en el tiempo.
2. Avanza el reloj interno hasta `action.at`: síntomas de la infección, cifrado si se acaba el tiempo y salto a otro equipo si no se ha cortado la red.
3. Aplica el comportamiento fijo de la acción (analizar, cuarentena, restaurar copia, pagar...). Si la acción no es posible, devuelve un efecto `REJECTED` y no cambia nada.
4. Aplica las reglas del caso cuyo `when` coincide y cuyo `if` se cumple (o su `else`).
5. Busca señales detectadas, comprueba si la partida ha terminado y calcula la puntuación.

`replay(caseData, actions)` repite una partida entera desde el estado inicial. Los `TICK` solo se guardan si cambian algo (un síntoma, el cifrado) o al hacer una pausa; los demás solo mueven el reloj.

## La web y el motor

`apps/web/src/game/store.ts` (Zustand) guarda el estado del motor y la lista de acciones. Cada clic que importa llama a `dispatch`, que ejecuta `reduce` y reparte los efectos:

| Efecto | Qué ve el jugador |
|---|---|
| `NOTIFY` | Aviso en la esquina |
| `MESSAGE` | Mensaje en el chat (y aviso si el chat no está delante) |
| `SCAN_RESULT` | Resultado del análisis |
| `ENCRYPTED` | Se abre la nota de rescate y cambia el fondo |
| `RECOVERED` | Aviso de equipo recuperado |
| `CASE_ENDED` | Se abre el informe final |

Las ventanas falsas del virus (`game/FakePopups.tsx`) son solo decoración: aparecen mientras el equipo está infectado y no cambian la puntuación.

La introducción puede ser un chat o una llamada (`briefingStyle` en el caso). La llamada (`game/CallScreen.tsx`) deja el reloj parado hasta colgar. `user` indica de quién es el PC: en el nivel 2 es el de Lucía.

## Red y terminal

Solo aparecen en los casos con `network`. Todo es simulado: son datos del caso y no se abre ninguna conexión.

- `packages/engine/src/network.ts`: dice si la dirección de un aparato está bien, repetida, fuera de su sitio o en otra red, y quién contesta a un ping.
- `packages/engine/src/terminal.ts`: el intérprete. Recibe el texto, lo compara con una lista cerrada de comandos y devuelve líneas de texto y las acciones que hay que enviar al motor. No ejecuta nada.
- `apps/web/src/apps/TerminalApp.tsx` y `NetworkApp.tsx`: solo pintan y envían acciones.

## Registro de accesos

Solo aparece en los casos con `access`. No tiene que ver con las cuentas reales de los jugadores: son datos del caso.

- `packages/engine/src/access.ts`: dice si el intruso sigue dentro, si cada cuenta ha quedado como debe y qué líneas del registro se ven ya. Algunas aparecen con el tiempo o un rato después de bloquear una cuenta.
- `packages/engine/src/reduce.ts`: acciones `BLOCK_ACCOUNT` y `SECURE_ACCOUNT`, avisos mientras el intruso sigue dentro y robo de datos al acabarse el tiempo.
- `apps/web/src/apps/AccountsApp.tsx`: pinta el registro y las cuentas. No indica cuál es sospechosa.

## Gusano y chat de grupo

- `packages/engine/src/worm.ts`: elige el siguiente equipo que se contagia. Hace falta uno infectado y conectado, y otro conectado y sin actualizar. No hay azar: con las mismas acciones salta siempre igual.
- `apps/web/src/apps/MachineControls.tsx`: controles de cada equipo en la app Red. Solo se hace una tarea a la vez.
- `groupChat` en el caso: con `locked`, el grupo sale con candado y una excusa (niveles 1 a 4). Con `script`, la conversación llega sola con el tiempo.
- `briefingStyle: "group"`: la introducción ocurre en el grupo y el reloj no corre hasta que termina.
- `doneWhen` en un objetivo: se marca y se desmarca solo, según el estado de los equipos.
- `hackerTrace`: la firma del hacker que sale en el informe y une los niveles.

## Llamadas, pagos y final

- `packages/engine/src/calls.ts`: las llamadas. Cada una tiene pasos, con frases y respuestas para elegir. Una respuesta mala resta puntos, queda tachada y se puede probar otra.
- Las llamadas entrantes suenan con el tiempo o al cumplirse una condición. Emiten el efecto `CALL_IN` para que ese momento quede guardado y el servidor pueda repetir la partida.
- `payments` en el caso: cada pago está pendiente, enviado, rechazado o parado. El efecto `STOP_PAYMENTS` para los pagos falsos ya enviados. Es lo que hace el banco cuando se le llama.
- `apps/web/src/apps/BankApp.tsx` y `PhoneApp.tsx`: solo pintan y envían acciones. No indican qué pago es falso. No hay dinero ni llamadas reales.
- `guide` en un objetivo: mensaje que llega al chat cuando ese objetivo pasa a ser el siguiente. Así el nivel se explica paso a paso.
- `finale` en el caso: al ganar se abre `apps/web/src/game/Finale.tsx` con el vídeo. Se puede saltar con el botón o con Escape. Si el sistema pide menos movimiento, pregunta antes de reproducirlo.

## Cuentas y partidas

```text
Sin cuenta: elegir caso ─► PC simulado (la partida se guarda en el navegador, game/guest.ts)

Cuenta (Better Auth) ─► elegir caso ─► POST /api/runs ─► PC simulado
                                                         │  PUT  /api/runs/:id         guardar acciones
                                                         └► POST /api/runs/:id/finish  validar y puntuar
```

- `apps/api/src/routes.ts`: rutas del juego. Solo conocen la interfaz `GameStore`, así que se prueban sin base de datos.
- `apps/api/src/store.ts`: esa interfaz con PostgreSQL y Drizzle. `schema.ts` define las tablas y `drizzle/` tiene las migraciones.
- `packages/engine/src/verify.ts`: repite la partida y decide si es creíble.
- `apps/web/src/game/sync.ts`: cola de guardado automático.

Al arrancar, la API aplica las migraciones pendientes y carga los casos de `cases/`. Cada jugador tiene como mucho una partida a medias: empezar otra abandona la anterior.

## Pendiente para el despliegue

- Definir `BETTER_AUTH_SECRET` (nuevo, no el de desarrollo) y `BETTER_AUTH_URL` (la URL pública).
- La IP del jugador se lee de `X-Forwarded-For`, que es lo que Better Auth usa por defecto. Solo se fía si trae una única IP. Probado en local con la imagen de producción: cada IP tiene su propio límite de intentos. Si se pone otro proxy delante (por ejemplo, Cloudflare), hay que revisarlo.

## Seguridad

- Todo es simulado: no hay cifrado real, ni red, ni acceso a archivos del jugador.
- El contenido de los casos se pinta siempre como texto.
- El esquema solo acepta dominios `.example`/`.test` e IP privadas o de documentación.
- Cabeceras de seguridad (CSP) y límite de 100 KB en las peticiones a la API.
- Límite de peticiones (`apps/api/src/rateLimit.ts`): 300 por minuto e IP en toda la API y 90 guardados por minuto y jugador, porque cada guardado repite la partida entera. El login y el registro los limita Better Auth. Si se pasa, la API responde 429 y la web lo vuelve a intentar a los 5 segundos.

## Limitaciones asumidas

- **Los datos del caso están en el navegador.** Alguien podría abrir las herramientas de desarrollo y ver qué correo es el malo. Para un juego educativo es aceptable: quien hace eso ya está investigando.
- **Los tiempos los envía el cliente.** El servidor rechaza tiempos que retroceden o duraciones imposibles, pero un jugador decidido podría ajustar los tiempos dentro de esos márgenes.
- **La puntuación del navegador no es la oficial.** La oficial la calcula el servidor al repetir la partida; hasta que llega, el informe lo indica.
