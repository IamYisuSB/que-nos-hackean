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
- **`apps/api`**: servidor Hono. Partidas, ranking y validación de puntuaciones. También sirve la web compilada.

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

La introducción puede ser un chat o una llamada (`briefingStyle` en el caso). El chat se escribe solo, mensaje a mensaje; si el jugador se pone a trabajar antes de que acabe, se da por leída para que no se crucen los mensajes. La llamada (`game/CallScreen.tsx`) deja el reloj parado hasta colgar. `user` indica de quién es el PC: en el nivel 2 es el de Lucía.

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
- `briefingStyle: "group"`: la introducción ocurre en el grupo y el reloj no corre hasta que termina. Todo el caso pasa allí: los objetivos, los puntos, las pistas, las guías y los avisos de Paco salen en el grupo (`inGroup` en el motor), y su chat privado solo ofrece volver al grupo. Así el jugador no se pierde la conversación de la oficina, que es justo donde están las pistas del gusano.
- `doneWhen` en un objetivo: se marca y se desmarca solo, según el estado de los equipos.
- `hackerTrace`: la firma del hacker que sale en el informe y une los niveles.

## Llamadas, pagos y final

- `packages/engine/src/calls.ts`: las llamadas. Cada una tiene pasos, con frases y respuestas para elegir. Una respuesta mala resta puntos, queda tachada y se puede probar otra.
- Las llamadas entrantes suenan con el tiempo o al cumplirse una condición. Emiten el efecto `CALL_IN` para que ese momento quede guardado y el servidor pueda repetir la partida.
- `payments` en el caso: cada pago está pendiente, enviado, rechazado o parado. El efecto `STOP_PAYMENTS` para los pagos falsos ya enviados. Es lo que hace el banco cuando se le llama.
- `apps/web/src/apps/BankApp.tsx` y `PhoneApp.tsx`: solo pintan y envían acciones. No indican qué pago es falso. No hay dinero ni llamadas reales.
- `guide` en un objetivo: mensaje que llega al chat cuando ese objetivo pasa a ser el primero que falta. Sale del estado, no del orden de las acciones: si alguien se salta un paso, la guía le devuelve a él; un objetivo opcional se da por saltado si ya se hizo uno posterior; y al terminar la partida no llega ninguna más. Por eso las reacciones de las reglas no dicen «ahora haz X».
- **Regla de oro: si todos los objetivos están marcados, la partida se acaba.** Los objetivos se diseñan para cubrir todo lo que hace falta para ganar, y casi todos usan `doneWhen` (se marcan y desmarcan según el estado). Si alguien deshace algo, por ejemplo protege la cuenta falsa que había bloqueado, la casilla se desmarca.
- `showWhen` en un objetivo: aparece solo cuando hace falta, y ya no se va. Por ejemplo «Tu PC tiene un virus…» si se abrió el adjunto, o «Devuélvele la cuenta a Lucía» si se bloqueó por error. Mientras no aparece, no cuenta para ganar.
- `engine/src/safety.ts` dice qué no está a salvo (equipos, red y cuentas) con nombres concretos. Es una red de seguridad: si todo estuviera marcado y aun así faltara algo, el jefe lo explica en el chat y la lista lo enseña.
- `engine/src/objectives.test.ts` juega cientos de partidas al azar en cada nivel y comprueba que nunca se queda «todo marcado» sin terminar. Con los objetivos de antes fallaba en los niveles 1, 3 y 4.
- `clock` en el caso: día de la semana y hora a la que empieza. El reloj del PC arranca ahí y avanza con el tiempo real (como mucho 2 horas), para que cuadre con las horas de correos, archivos y copias.
- `finale` en el caso: al ganar se abre `apps/web/src/game/Finale.tsx` con el vídeo. Se puede saltar con el botón o con Escape. Si el sistema pide menos movimiento, pregunta antes de reproducirlo.

## Tomo 2: SMS, preguntas en el chat y antivirus

- **Tomos:** el tomo de un nivel sale de su número (`volumeOf` en `packages/shared/src/case.ts`: del 1 al 6, tomo 1; del 7 al 12, tomo 2). No hace falta ningún campo nuevo ni tocar la base de datos. La portada pone cada nivel en su tomo y abre un tomo al superar el último nivel del anterior. En modo desarrollo, el botón «Abrir tomos» de la barra de opciones los abre todos para probar (se guarda en `localStorage` con la clave `hle-dev-unlock-all`); depende de `import.meta.env.DEV`, así que no llega a la web publicada.
- **`sms` en el caso:** SMS del móvil de la empresa (app Móvil, `PhoneApp.tsx`). Acciones `OPEN_SMS`, `REPORT_SMS` y `DELETE_SMS`; su enlace usa `INSPECT_LINK` y `CLICK_LINK`, como los de los correos. Con `afterMs`, el SMS llega durante la partida con un aviso. El enlace nunca sale del juego: enseña una página simulada (`page`) o el bloqueo del antivirus (`blocked`).
- **`chatPrompts` en el caso:** preguntas en el chat (del jefe o del grupo) que el jugador contesta eligiendo una respuesta, como en las llamadas. Acción `CHAT_REPLY`. Aparecen con el tiempo o con condiciones, cada respuesta puede tener efectos y, con `deadline`, pasa algo si no se contesta bien a tiempo. La condición `promptDone` dice si se contestó bien.
- **Efecto `LOSE`:** la partida se pierde y su `reason` sale en el informe («Caso perdido: …»). En el nivel 7, si Lucía paga.
- **`antivirus` en el caso:** TortillaGuard (`apps/web/src/apps/AntivirusApp.tsx`). Acción `AV_SCAN` y efecto `AV_LOG` (apunte en su historial). Es todo de mentira: el análisis «encuentra» siempre las mismas amenazas en el mismo tiempo, que es justo la pista de que algo no cuadra. Con `antivirus.takesOverSecurity`, TortillaGuard se queda además con las funciones de Seguridad (pestañas Amenazas, Red, Copias e Incidente) y Seguridad desaparece del escritorio. No hay acciones nuevas: los botones lanzan `SCAN`, `ISOLATE`, `QUARANTINE`, `RESTORE_BACKUP` y `REPORT_INCIDENT`, como en Seguridad. Las dos apps leen el estado con el mismo hook, `useSecurityModel` (`apps/web/src/apps/SecurityApp.tsx`).
- **Fotos con QR (nivel 8):** un mensaje del guion del grupo (`groupChat.script`) puede traer `photo`: qué imagen es (una lista cerrada, `PHOTOS`; el caso nunca trae la dirección de una imagen) y sus `qrs`, cada uno con su zona en la foto (en %) y su enlace. La foto sale en la burbuja del chat (`apps/web/src/apps/QrPhoto.tsx`) y sus QR solo se pueden tocar cuando el mensaje ya ha llegado. Tocar un QR lanza `INSPECT_LINK`, como «¿A dónde lleva?», y «Abrir» enseña la página simulada dentro de la burbuja. Los QR son parte de la foto y no llevan a ninguna web real. Acciones nuevas para cualquier enlace: `REPORT_LINK` (reportarlo como trampa) y `AV_CHECK_LINK` (pasarlo por el antivirus, que contesta lo que diga `link.av`, aunque se equivoque). Condiciones `linkReported` y `linkAvChecked`.
- **Varios equipos en TortillaGuard (nivel 9):** si el caso tiene más de un equipo, las pestañas «Red» y «Amenazas» enseñan una tarjeta por equipo, con las mismas acciones de siempre (`ISOLATE`, `RECONNECT`, `SCAN`, `QUARANTINE`). El motor ya permitía actuar sobre otro equipo siempre que el tuyo tenga red. `antivirus.quarantine` es la lista de archivos buenos que el antivirus ha escondido «por seguridad»: solo se enseña, y el botón de sacarlos está desactivado («solo Premium»).
- **«¿Eres tú?» (nivel 10):** `mfa` en el caso lanza peticiones de aprobación cada `everyMs` mientras la cuenta siga abierta (aviso y tarjeta en el Móvil). Acciones `MFA_APPROVE` y `MFA_DENY`; aprobar es un `COMPROMISE_ACCOUNT`. Condiciones `mfaPushes` y `mfaDenied`. Los pagos con `afterMs` aparecen a mitad de partida (con `notice`, un aviso), y el Banco solo enseña los que ya han llegado (condición `paymentArrived`). `programs` es la lista de «Programas instalados» de Ajustes; ver los detalles lanza `INSPECT_PROGRAM`.
- **Nivel 11 (scareware):** `antivirus.alarm` pone TortillaGuard en rojo desde `afterMs`, con una cuenta atrás que vuelve a empezar al llegar a cero (solo es pantalla: se calcula con el tiempo de la partida). `antivirus.connections` sale en su pestaña «Red». `scares` son sustos de lista cerrada (`SCARES`; el vídeo está en `apps/web/src/game/scares.ts`, el caso nunca trae direcciones): un reproductor falso que no se cierra ni se pausa y, mientras dura, deja el escritorio `inert`. Cada vez que se entra en un caso con sustos sale un aviso de fotosensibilidad y sonido; lo elegido (`scareMode`: entero, sin sonido o sin vídeo) vive en el store de la partida y se borra al cargar otra. `evidence` es el informe de pruebas: acciones `MARK_EVIDENCE` (marca o desmarca) y `DENOUNCE_PROGRAM`, que necesita `min` pruebas buenas y que se cumpla `requires`; condición `programDenounced`. Al ganar así, sale la tortilla hacker (`game/Unmask.tsx`) antes del informe; su icono cambia y la app entera pasa a modo hacker (clase `tg-hacker`: colores, mascota y frases). En el chat, la conversación conserva siempre un alto mínimo y son las respuestas las que se desplazan si no caben.
- **Nivel 12 (doble extorsión):** cada programa puede ser una app del escritorio (`app`: `security` o `antivirus`), llevar un nombre falso mientras está apagado (`disguise`) y desinstalarse (`removable`, con `uninstallRequires`). Acciones `ENABLE_PROGRAM` y `UNINSTALL_PROGRAM`, y condiciones `programActive` y `programRemoved`; el estado va en `state.programs`. La web saca el título y el icono de cada app de `game/programs.ts`: Seguridad disfrazada no funciona y TortillaGuard desinstalado desaparece del escritorio. `ransomNote` cambia la nota de rescate (autor, importe, texto y cuenta atrás para «publicar»); con `leak`, Seguridad deja avisar de la fuga (`REPORT_DATA_LEAK`, condición `leakReported`). `antivirus.unmasked` hace que TortillaGuard empiece en modo hacker. `finale` ya no es sí o no: dice qué final se ve (`FINALES`); el del tomo 2 está en `game/FinaleBoletus.tsx`.
- **Errores con reloj (tomo 2):** `COMPROMISE_ACCOUNT` y `mfa` aceptan `loseAfterMs`: si la cuenta sigue abierta pasado ese tiempo, se pierde. `threats[].spread.loseReason` hace lo mismo con un virus que salta. El chat baraja las respuestas con un número fijo sacado de su texto, así que el orden no cambia al recargar y no hace falta `Math.random`.
- **Contraseña dada:** el efecto `COMPROMISE_ACCOUNT` marca una cuenta como robada a mitad de partida (resta `cost`). Desde ahí cuenta como robada: hay que bloquearla y protegerla para ganar, y las líneas del registro con `afterCompromised` aparecen un rato después. Condición `accountCompromised`.
- **Objetivos que se cambian:** `hideWhen` quita un objetivo que ya no se puede cumplir, y `showWhen` pone el que ocupa su sitio. En el nivel 8, «que Lucía no dé su contraseña» se cambia por «protege su cuenta». Una respuesta del chat con `ends` cierra la pregunta: ya no hay vuelta atrás.

## Tomo 3: tickets, Vigía y cuentas endurecidas

- **Tomo 3:** del nivel 13 al 18 (`volumeOf`). Se añade a `TOMES` en `apps/web/src/account/useLobby.tsx` y se abre al superar el nivel 12.
- **`tickets` en el caso:** la app Tickets (`apps/web/src/apps/TicketsApp.tsx`) sustituye a casi todo el chat. Un ticket llega al empezar o con `afterMs` (con un aviso) y se cierra de una de dos formas. Con `doneWhen`, la acción `CLOSE_TICKET` solo funciona si se cumplen esas condiciones; si no, se rechaza con `pending`, que es lo que dice quien lo abrió. Con `replies`, se contesta con `TICKET_REPLY`, como en el chat: la buena lo cierra y las malas restan. El esquema no deja mezclar las dos formas. Condiciones `ticketArrived` y `ticketClosed`; los objetivos del nivel son los propios tickets. El estado va en `state.tickets`.
- **Notas de voz y números desconocidos (nivel 17):** un personaje con `number` escribe desde un número que no está en la agenda y tiene su propia conversación en Mensajes, además de la del jefe y la del grupo. Los mensajes del estado llevan `thread` con el id de ese personaje; una pregunta del chat (`chatPrompts`) o un efecto `MESSAGE` con `thread` van a esa conversación. La acción `BLOCK_CHAT` bloquea el número: lo que quedaba por contestar se cierra y ya no le llegan mensajes (si se bloquea antes de que escriba, su pregunta llega cerrada y en silencio). Una pregunta puede llevar `nudge`: si sigue sin contestar pasado ese tiempo, insisten una vez. Cualquier línea del chat puede llevar `voice`, una nota de voz de una lista cerrada (`VOICE_NOTES`, con los audios en `apps/web/src/game/voices.ts`); su `text` es la transcripción, que se ve siempre debajo del reproductor y es lo que comprueban los tests. El audio solo suena al pulsar. Un efecto `MESSAGE` puede llevar también una foto (`photo`) y un retraso (`delayMs`): se guarda en `scheduledMessages` y llega cuando toca, como si la persona tardara en contestar. Condiciones nuevas: `chatBlocked` y `promptArrived`. Un SMS puede llevar `when`: llega cuando se cumplen esas condiciones (en el nivel 17, el código del duplicado de SIM llega al bloquear el número, a la vez que la llamada de la falsa operadora). Las notas de voz suenan al 50 % y en silencio si el sonido del sistema está apagado.
- **`timeline` en el caso:** la app Investigación (`apps/web/src/apps/TimelineApp.tsx`). `cards` son tarjetas sin hora: las que tienen `step` son la intrusión y van en ese orden; las demás se descartan. El estado guarda la línea (`order`), las descartadas y si está resuelta; las sin colocar se deducen. Acciones `TIMELINE_ADD`, `TIMELINE_DISCARD`, `TIMELINE_REMOVE`, `TIMELINE_UP`, `TIMELINE_DOWN` y `TIMELINE_CHECK` (con tarjetas sin colocar se rechaza; si no cuadra resta `checkCost` y dice cuántas fallan con `timelineMistakes`). Arrastrar una tarjeta encima de otra se traduce en varias subidas o bajadas, así el motor solo conoce acciones de un paso. Condición `timelineSolved`. Las horas salen del visor de registros, que para esto tiene los tipos de evento `file` y `upload`.
- **`lan` en el caso:** la app Mapa de red (`apps/web/src/apps/LanApp.tsx`). `gadgets` son los aparatos: tipo, red de partida (`office` o `guest`), si es un aparato conectado (`iot`, debe ir a invitados), fabricante, quién lo dio de alta, versión (`firmware` y, si hay una nueva, `latest`), si tiene la contraseña de fábrica y con qué habla. `guestCost` resta si se pasa a invitados algo que la oficina necesita. `intrusion` es el aparato del atacante: mientras siga en la red de la oficina, avisa, entra en el servidor y acaba perdiendo la partida. Acciones `INSPECT_DEVICE`, `MOVE_TO_GUEST`, `MOVE_TO_OFFICE` (el router no se mueve), `CHANGE_DEVICE_PASSWORD` y `UPDATE_DEVICE`. Condiciones `deviceInGuest`, `devicePasswordChanged`, `deviceUpdated`, `deviceInspected`, `defaultPasswordsLeft`, `outdatedDevicesLeft` e `iotInOfficeLeft` (usan la clave `gadget` para no chocar con los `device` de la app Red). El arrastre usa el arrastrar y soltar nativo del navegador y, como no sirve con teclado ni en el móvil, la ficha tiene el mismo botón. Las funciones de lectura están en `packages/engine/src/lan.ts`.
- **`wifi` en el caso:** la app Wi‑Fi y VPN (`apps/web/src/apps/WifiApp.tsx`). `networks` son las redes que ve el portátil: nombre, seguridad (`wpa2` u `open`), señal, aparato que la emite y si es buena (`legit`). Una red falsa puede restar al conectarse (`cost`) y tener `portal`, una página que pide la cuenta del trabajo: `PORTAL_LOGIN` compromete esa cuenta. `leaked` es una cuenta que alguien ya dio en el portal: si a `afterMs` no se ha cambiado su contraseña, el atacante entra. Acciones `INSPECT_NETWORK`, `WIFI_CONNECT` (cambiar de red apaga la VPN), `WIFI_DISCONNECT`, `REPORT_NETWORK` (avisar de una buena resta `reportCost`), `VPN_ON` (sin conexión o con un portal pendiente se rechaza) y `VPN_OFF`. Condiciones `wifiConnected`, `vpnOn` y `networkReported`. Acabar en la red falsa, sin conexión o sin VPN impide ganar (`safety.ts`). Las funciones de lectura están en `packages/engine/src/wifi.ts`.
- **`siem` en el caso:** Vigía, el centro de seguridad (`apps/web/src/apps/SiemApp.tsx`), con indicadores, gráfica de fallos por minuto y tres pestañas: «Direcciones» (cada IP con sus fallos de los últimos 15 minutos, su ficha con el historial completo y el botón del cortafuegos), «Cuentas bloqueadas» (con su cuenta atrás) y «Registro» (todos los eventos con filtros). `addresses` son las direcciones que aparecen (IP privadas o de documentación), con quién es su dueño y si son maliciosas. `events` son eventos con `atMs` (negativo: antes de empezar, hasta una semana; positivo: aparecen al llegar su hora). `spray` genera el ataque que prueba contraseñas: un fallo cada `everyMs`, cuenta tras cuenta, hasta que se bloquea su dirección. `lockouts` son las cuentas bloqueadas por intentos fallidos: el bloqueo dura `lockMs` desde el último intento del ataque contra esa cuenta, así que se renueva solo mientras su dirección siga abierta; `accountLock` lo calcula y la acción `UNLOCK_ACCOUNT` se rechaza hasta que la dirección está bloqueada (condiciones `accountLocked` y `lockedAccountsLeft`). `breaches` son las cuentas que el ataque abre a su hora si su dirección sigue abierta y la cuenta sigue con contraseña débil y sin verificación en dos pasos. Los eventos los calcula `siemEvents` en `packages/engine/src/siem.ts`: el motor no guarda cientos de filas, las deduce del caso y del estado. Acciones `BLOCK_ADDRESS`, `UNBLOCK_ADDRESS` (bloquear una dirección legítima resta su `cost`) y `FLAG_EVENT` (marcar un evento normal resta `flagCost`). Condiciones `addressBlocked` y `eventFlagged`. Una dirección maliciosa abierta o una legítima bloqueada impiden ganar (`safety.ts`).
- **Cuentas endurecidas:** cada cuenta de `access` puede llevar `password` (`weak` o `strong`), `mfa`, `admin` y `passwordAge`. Acciones `FORCE_PASSWORD_RESET` (se rechaza en una cuenta robada que sigue abierta: cambiar la contraseña no echa a quien ya está dentro) y `ENABLE_MFA`. `SECURE_ACCOUNT` también cuenta como contraseña nueva y verificación. Condiciones `passwordReset`, `mfaEnabled`, `weakPasswordsLeft` y `mfaMissing`. Si `access.log` está vacío, Cuentas solo enseña las cuentas: los accesos están en Vigía.

## Partidas y ranking

Las cuentas son opcionales (ver «Cuentas»). Cada partida tiene un código secreto que solo conoce el navegador que la empezó.

```text
elegir caso ─► POST /api/runs ─► { partida, código } ─► PC simulado
                                    │  PUT  /api/runs/:id          guardar acciones   (cabecera X-Run-Token)
                                    ├► POST /api/runs/:id/finish   validar y puntuar
                                    └► PUT  /api/runs/:id/alias    nombre y código del jugador para el ranking
portada ─► GET /api/ranking/overview   ranking general, media y mejores de cada nivel
```

- El servidor solo guarda el hash SHA-256 del código. Si alguien copia la base de datos, no puede tocar las partidas.
- Sin el código correcto, la API responde 404, como si la partida no existiera.
- `apps/web/src/game/savedRun.ts`: guarda la partida a medias en el navegador, con su código, para seguirla al volver.
- `packages/shared/src/api.ts`: `aliasSchema` comprueba el nombre del ranking (longitud, caracteres y palabras ofensivas, aunque vayan disfrazadas con números). Lo usan la web y la API.
- `apps/web/src/account/player.ts`: el jugador vive en el navegador. El nombre es opcional y se pregunta una vez, al empezar. Guarda también un código al azar (`playerId`, 16 bytes) y los niveles superados con su mejor puntuación. Al terminar un nivel, el resultado oficial se apunta y, si hay nombre, se envía al ranking solo.
- El ranking agrupa por ese código: dos jugadores que se llamen igual salen por separado, y quien cambia de nombre no pierde lo ganado (se enseña el último nombre). Las partidas antiguas, sin código, se agrupan por nombre.
- Ranking general: la suma de la mejor puntuación de cada nivel, con niveles superados y media. Cada nivel tiene su media y sus mejores. Todo sale de una consulta con `DISTINCT ON` (mejor partida por jugador y nivel).
- «Empezar todo de cero» solo borra el progreso de este navegador; el ranking del servidor no cambia.

- `apps/api/src/routes.ts`: rutas del juego. Solo conocen la interfaz `GameStore`, así que se prueban sin base de datos.
- `apps/api/src/store.ts`: esa interfaz con PostgreSQL y Drizzle. `schema.ts` define las tablas y `drizzle/` tiene las migraciones.
- `packages/engine/src/verify.ts`: repite la partida y decide si es creíble.
- `apps/web/src/game/sync.ts`: cola de guardado automático.

Al arrancar, la API aplica las migraciones pendientes y carga los casos de `cases/`. Cada 6 horas borra las partidas sin terminar, o terminadas sin nombre, que llevan una semana sin tocarse.

## Cuentas (opcionales, sin contraseña)

Se puede jugar sin cuenta, como siempre, pero la portada recomienda crear una. Con Better Auth y su plugin de códigos por correo:

```text
crear cuenta ─► GET /api/account/username?name=   ¿nombre libre? (antes de gastar un código)
            ─► POST /api/auth/email-otp/send-verification-otp { email }   ─► Resend ─► código de 6 cifras
            ─► POST /api/auth/sign-in/email-otp { email, otp, name, playerId }   ─► cuenta + cookie de sesión
entrar      ─► lo mismo, sin name (si el correo no tiene cuenta: «No hay ninguna cuenta con ese correo»)
portada     ─► GET /api/me   cuenta y progreso · PUT /api/me/progress   juntar progreso · DELETE /api/me   borrar
```

- `apps/api/src/auth.ts`: el código caduca a los 10 minutos, admite 3 intentos y se guarda con hash. Límites en la base de datos (tabla `rate_limit`): 3 códigos y 5 intentos de entrar por minuto e IP. El correo con el código se envía sin esperar, para que la respuesta tarde lo mismo exista o no la cuenta. Al entrar con el código, el correo queda verificado.
- El nombre de usuario sigue las reglas del nombre del ranking (`usernameSchema` = `aliasSchema`) y es único sin distinguir mayúsculas (índice sobre `lower(name)`). Se comprueba en un hook de Better Auth al crear la cuenta; el nombre y el código de jugador no se pueden cambiar después desde fuera.
- `playerId`: la cuenta se queda con el código de jugador del navegador donde se creó. Al entrar desde otro dispositivo, ese navegador lo adopta: el ranking no se parte.
- `progress` (tabla propia): niveles superados y mejor puntuación. Al entrar se junta con lo del navegador (`mergeProgress`, siempre lo mejor de los dos) y se sube cada vez que cambia.
- Cerrar sesión hace que el navegador olvide la cuenta (por si es un ordenador compartido). Borrar la cuenta borra usuario, sesiones y progreso, y quita su nombre de las partidas del ranking.
- `apps/api/src/account.ts`: las rutas propias. Solo conocen interfaces, así que se prueban sin base de datos; `accountStore.ts` las implementa con Drizzle. Migración `0004_optional_accounts`.
- `apps/web/src/account/account.ts` (estado de la cuenta) y `AccountDialog.tsx` (crear cuenta, entrar y «Mi cuenta»).
- Sin `BETTER_AUTH_SECRET` y `BETTER_AUTH_URL`, las rutas no existen y la web no ofrece cuentas.

## Fallos y sugerencias (botón 🐞)

Desde la portada («Fallos e ideas») y desde la barra de tareas del PC simulado se abre un formulario para avisar de un fallo o mandar una sugerencia. Llega por correo al autor.

```text
formulario ─► POST /api/feedback { kind, message, email?, level?, website } ─► mailer ─► Resend ─► correo del autor
web ─► GET /api/feedback   ¿está activado? (si no hay FEEDBACK_TO, la ruta no existe y el botón no sale)
```

- `apps/api/src/feedback.ts`: valida con `feedbackSchema` (10 a 2000 caracteres, correo opcional), descarta en silencio a los bots que rellenan el campo trampa `website` y limita a 5 avisos por IP y hora y 50 al día en total, para no gastar el plan gratuito de Resend (100 correos al día).
- `apps/api/src/mailer.ts`: llama a la API de Resend con `fetch`, sin su librería. Los avisos del botón van **solo en texto**: lo que escribe el jugador nunca se convierte en HTML. El correo del código de las cuentas lleva además una versión HTML sencilla (estilos en línea, sin imágenes ni enlaces), porque lo escribe entero el servidor y lo único que cambia son las cifras, que se comprueban antes. El asunto se deja en una sola línea. Sin `RESEND_API_KEY`, el correo se escribe en la consola del servidor y no sale a ningún sitio (así se prueba en local).
- Se añade el nivel en el que está el jugador (si está jugando) y el navegador, para poder reproducir el fallo. Si deja su correo, va como `reply_to`, para contestarle con «Responder».
- `apps/web/src/account/FeedbackDialog.tsx`: el formulario, en una ventana de la web (`<dialog>`), no del PC simulado.

## Aplicación instalable (PWA)

El juego se puede instalar en el móvil o el ordenador (icono propio y ventana sin barra del navegador). Lo hace `vite-plugin-pwa` en `apps/web/vite.config.ts`:

- Genera el `manifest.webmanifest` (nombre, colores e iconos de `apps/web/public/icons`, hechos a partir del logo) y un service worker con Workbox.
- El service worker guarda en caché el código, los estilos y las imágenes, así la web carga al momento. El vídeo final no: pesa casi 4 MB y se pide al verlo.
- La API nunca pasa por la caché (`navigateFallbackDenylist`). Sin conexión no se puede jugar: las partidas las valida el servidor, y la portada avisa de que no hay conexión.
- Se registra desde el código de la web (`apps/web/src/pwa.ts`, con la API del navegador y sin dependencias), no con un script en línea, así la CSP sigue igual de estricta.
- `apps/api/src/app.ts`: lo de `/assets` lleva un hash en el nombre y se guarda un año; `index.html`, `sw.js` y el manifest van con `no-cache`, para que cada despliegue llegue enseguida.
- **Versiones nuevas:** el service worker nuevo se activa solo al instalarse (`skipWaiting` y `clientsClaim`). Antes se quedaba esperando un mensaje que nadie enviaba, y quien tenía el juego abierto seguía con la versión vieja hasta cerrar todas las pestañas. Cuando entra la versión nueva (`controllerchange`), `pwa.ts` recarga la página si se está en la portada; si se está jugando, espera a volver a ella. Además mira si hay versión nueva cada hora.

## Pendiente para el despliegue

- Hace falta `DATABASE_URL`. Para las cuentas, `BETTER_AUTH_SECRET` (32 caracteres o más al azar) y `BETTER_AUTH_URL` (la dirección pública). Opcionales: `RESEND_API_KEY` y `MAIL_FROM` (remitente de un dominio verificado en Resend) y `FEEDBACK_TO` (quién recibe los avisos del botón 🐞; sin ella, el botón no sale).
- La IP del jugador se lee de `X-Forwarded-For` y solo se usa si trae una única IP, que es lo que pone el proxy de Coolify. Si se pone otro proxy delante (por ejemplo, Cloudflare), hay que revisarlo.

## Seguridad

- Todo es simulado: no hay cifrado real, ni red, ni acceso a archivos del jugador.
- El contenido de los casos se pinta siempre como texto.
- El esquema solo acepta dominios `.example`/`.test` e IP privadas o de documentación.
- Cabeceras de seguridad (CSP) y límite de 100 KB en las peticiones a la API.
- Límite de peticiones (`apps/api/src/rateLimit.ts`): 300 por minuto e IP en toda la API, 15 partidas nuevas por minuto e IP y 90 guardados por minuto y partida, porque cada guardado repite la partida entera. Si se pasa, la API responde 429 y la web lo vuelve a intentar a los 5 segundos.

## Limitaciones asumidas

- **Los datos del caso están en el navegador.** Alguien podría abrir las herramientas de desarrollo y ver qué correo es el malo. Para un juego educativo es aceptable: quien hace eso ya está investigando.
- **Los tiempos los envía el cliente.** El servidor rechaza tiempos que retroceden o duraciones imposibles, pero un jugador decidido podría ajustar los tiempos dentro de esos márgenes.
- **La puntuación del navegador no es la oficial.** La oficial la calcula el servidor al repetir la partida; hasta que llega, el informe lo indica.
