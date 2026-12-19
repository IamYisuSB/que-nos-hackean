# Tomo 3: Paco se va de vacaciones (hoja de ruta)

Plan del tomo 3, nivel a nivel. Se hace **un nivel por fase**, como en los tomos 1 y 2: se plantea, se programa, se prueba y se espera el visto bueno antes del siguiente. Este documento es una propuesta: cada nivel se puede cambiar antes de empezarlo.

Todo sigue los límites de seguridad de [CLAUDE.md](../CLAUDE.md): todo es simulado, los nombres son inventados, los dominios son `.example` o `.test`, las IP son privadas o de documentación y los comandos de la terminal son cerrados.

## La historia en una frase

Paco se va una semana de vacaciones a la playa y deja a Alex **al mando de la informática**. La **Croqueta de Boletus**, que ya no necesita a la tortilla, aprovecha para atacar con más cabeza: muchos golpes pequeños en lugar de uno grande. Al final se le cae la máscara y se descubre quién estaba detrás desde el principio: **Diego**. Este es el último tomo de la historia. El tomo 4 es un extra (ver [TOMO4.md](TOMO4.md)).

## Qué cambia: más tocar, menos chat

En los tomos 1 y 2 casi todo pasaba por el chat: alguien contaba algo y el jugador contestaba. En este tomo Paco no está, así que nadie te dice qué hacer. El trabajo llega por una app nueva de **Tickets**, y hay que **investigar y tocar el sistema** para resolverlo.

- **App Tickets (nueva):** avisos de soporte cortos, como en una empresa de verdad: «La impresora va lenta – Lucía». Se abren, se investigan y se cierran eligiendo qué se hizo. Sustituye a casi todo el chat. Los objetivos del nivel salen de los tickets.
- **El chat sigue,** pero para momentos puntuales: un compañero que avisa, Paco que escribe desde la playa o el villano que se cuela.
- **Mecánicas nuevas, que se reutilizan durante el tomo:**
  - **Registros:** una lista de eventos (inicios de sesión, cambios, conexiones) que se filtra por usuario, hora o equipo.
  - **Mapa de red con aparatos:** se mueven aparatos a la red de invitados, se cambian contraseñas de fábrica y se actualizan.
  - **Cuentas y permisos:** quién tiene verificación en dos pasos, qué contraseñas son débiles y quién puede entrar en cada carpeta.
  - **Cortafuegos:** reglas que se activan, se desactivan y se ordenan.
  - **Copias:** programar la regla 3-2-1 (3 copias, en 2 sitios distintos, 1 fuera de la oficina).

## Lo que aprende el jugador en este tomo

- La seguridad no es solo reaccionar: también es **revisar, ordenar y prevenir** (contraseñas, permisos, aparatos y copias).
- Los registros cuentan lo que pasó si se saben leer.
- Una cara y una voz conocidas en una videollamada ya no prueban nada.
- Dar a un programa más permisos de los que necesita es abrirle la puerta a todo.

## Cómo sube la dificultad

| | Tomo 2 | Tomo 3 |
|---|---|---|
| Ayuda | Paco cuenta lo que pasa | Paco no está. Solo hay tickets, que dicen el síntoma, no la causa |
| Forma de jugar | Sobre todo chat y decisiones | Sobre todo tocar: filtrar registros, mover aparatos, cambiar permisos, ordenar reglas |
| Engaño | Una herramienta «de confianza» | Varios frentes a la vez y señales falsas mezcladas con las buenas |
| Pruebas | Juntar pruebas de varias apps | Reconstruir lo que pasó en orden, con horas |

## Los niveles

### Nivel 13: Paco en la playa

- **Historia:** lunes. Paco se despide con una nota en el escritorio: se va a Benidorm, Alex se queda al mando y le deja una **palabra clave** para confirmar que es él si alguna vez le pide algo raro (se usa en el nivel 17). Llegan los primeros tickets. En los registros hay cientos de intentos de entrar en muchas cuentas a la vez con contraseñas facilitas, como «Croquetas2027».
- **Amenaza:** probar contraseñas fáciles en muchas cuentas a la vez (*password spraying*).
- **Qué hace el jugador:** abre los tickets, mira los registros, encuentra qué cuentas tienen contraseñas débiles y obliga a cambiarlas, activa la verificación en dos pasos y bloquea la dirección desde la que atacan.
- **Piezas nuevas:** app **Tickets**, app **Vigía** (el centro de seguridad: eventos, direcciones y cortafuegos) y, en Cuentas, la fuerza de la contraseña, la verificación en dos pasos y quién es administrador.
- **Cómo quedó:** lunes a las 08:30. Llegan cuatro tickets: Marta no puede entrar (cuenta bloqueada por «demasiados intentos»), la revisión de contraseñas que dejó Paco, Lucía con un inicio de sesión que no es suyo (a los 30 segundos) y Diego, que quiere instalar **CroqueBot** con acceso de administrador a todo (al minuto). En Vigía, desde las 08:12, la dirección 203.0.113.66 de «Hongos Hosting S.L.» prueba una contraseña típica en siete cuentas, una cada 7 segundos. La gráfica de fallos por minuto está en rojo y en la pestaña «Direcciones» sale la primera, en rojo: unos 130 fallos en 15 minutos con 7 cuentas, con su botón para bloquearla. Tres cuentas (Javi, Recepción y Marta) están bloqueadas por los intentos: en «Cuentas bloqueadas» se ve su cuenta atrás, que vuelve a empezar con cada intento, y solo se les puede quitar el bloqueo después de bloquear la IP. Hay direcciones legítimas que también fallan alguna vez (la oficina, el móvil de Marta, la casa de Lucía y la de Diego): bloquearlas resta. Lucía ya cayó a las 08:21: hay que bloquear su cuenta y protegerla, porque «Forzar cambio» no echa a quien ya está dentro (el juego lo explica si se intenta). Si la dirección sigue abierta a los 3 minutos y la cuenta de Paco sigue débil y sin verificación, el ataque la abre, y si no se protege en 2 minutos y medio, se pierde. Los tickets solo se cierran cuando está hecho de verdad; si no, quien lo abrió dice qué le sigue pasando. Al bloquear la dirección, la Croqueta de Boletus se cuela en el grupo: «me has cerrado una puerta… esta oficina tiene muchas más». **Hecho.**

### Nivel 14: El wifi del bar

- **Historia:** en la oficina no funciona la red. Lucía se va a trabajar al bar de enfrente y ve dos redes: «BarManolo» y «BarManolo_Free». Una es falsa.
- **Amenaza:** wifi falsa con un nombre parecido (*evil twin*).
- **Qué hace el jugador:** desde el portátil de Lucía, compara las dos redes (seguridad, quién la emite, aviso de certificado), conecta a la buena, activa la VPN de la empresa y, si Lucía ya se conectó a la falsa, cambia lo que pudo verse.
- **Pieza nueva:** selector de wifi con detalles de cada red y una VPN.
- **Cómo quedó:** martes a las 09:15, sin fibra en la oficina hasta las 12. El bar es el **Rincón de Manoli** del nivel 10 (Marta manda la foto de sus croquetas al grupo). La app nueva **Wi‑Fi y VPN** enseña cuatro redes: «RinconDeManoli» (protegida, señal regular, router del bar), «RinconDeManoli_Free» (abierta, señal excelente, emitida por **«DS-Hotspot»**), la de un vecino (sin clave) y la de la farmacia (abierta y lejana). La falsa resta al conectarse y abre un portal «WiFi GRATIS» que pide la cuenta del trabajo y hasta el código del móvil: los campos vienen rellenos, no se escribe nada, e iniciar sesión entrega la cuenta de Alex. Mientras el portal esté pendiente, la VPN no conecta (el juego lo explica). Marta pregunta por ticket cuál es la buena; Lucía ya se conectó a la _Free y dio su contraseña: si no se le cambia en 2 minutos y medio, entran con ella. Diego: «yo siempre me conecto a la _Free». Al avisar al bar de la red falsa, la Boletus se cuela en el grupo. **Hecho.**

### Nivel 15: La air fryer conectada

- **Historia:** la cocina estrena una air fryer «inteligente» con app. En el mapa de red aparece un aparato raro que habla con un servidor de fuera a las tantas. La Boletus entra por ahí.
- **Amenaza:** aparatos conectados con la contraseña de fábrica y sin actualizar (IoT).
- **Qué hace el jugador:** encuentra el aparato en el mapa, le cambia la contraseña de fábrica, lo actualiza y lo pasa a la red de invitados para que no vea los ordenadores de la oficina.
- **Pieza nueva:** el mapa de red con aparatos que se arrastran entre redes.
- **Cómo quedó:** miércoles a las 10:05. App nueva **Mapa de red**: arriba el router y, debajo, la red de la oficina (servidor, dos PC, impresora, air fryer, tele y cámara) y la de invitados (la cafetera). Los aparatos se arrastran con el ratón o se mueven desde su ficha (teclado y móvil). La ficha enseña fabricante, quién lo dio de alta, versión, contraseña y conexiones, con botones para poner contraseña nueva, actualizar y mover. La **Air Fryer IA 3000** es de «Hongos Smart Kitchen S.L.», la dio de alta **dsanz**, tiene la contraseña de fábrica y habla cada noche a las 03:12 con su nube. Si sigue en la red de la oficina, a los 90 s avisa de tráfico raro, a los 3 min entra en el servidor (−200) y 2 min después se pierde. Tickets: Javi (la air fryer hace cosas raras), Paco (revisar todos los aparatos) y Diego (¡no toquéis la air fryer!), donde se le escapa «así Croque… digo, la air fryer». La impresora es la trampa: pasarla a invitados resta y Lucía se queja. Un correo de bienvenida de la air fryer dice que no cambies la contraseña «para que soporte pueda entrar». **Hecho.**

### Nivel 16: Los registros no mienten

- **Historia:** el lunes por la mañana falta un archivo del servidor y nadie sabe cuándo ni cómo desapareció.
- **Amenaza:** una intrusión que hay que reconstruir.
- **Qué hace el jugador:** el nivel con más que tocar del tomo. Filtra los registros y **ordena los eventos en una línea de tiempo** arrastrándolos: entrada, movimiento, copia, salida. Con la cronología bien hecha, cierra la puerta por la que entró.
- **Pieza nueva:** la línea de tiempo de eventos.
- **Cómo quedó:** jueves a las 08:40 (no lunes: el tomo es una semana y el lunes fue el nivel 13). App nueva **Investigación** con nueve tarjetas sin hora: seis de la intrusión y tres de relleno (la copia nocturna, Lucía entrando y Marta guardando el archivo la tarde anterior). Las horas están en el Registro de Vigía, que estrena los eventos «Archivo» y «Envío fuera» y su filtro. Las tarjetas se arrastran (soltarlas encima de otra las pone delante) o se mueven con botones. Comprobar una línea mal hecha resta 50 y solo dice cuántas fallan. Al resolverla se descubre la entrada y aparece el objetivo de cerrar la puerta: la IP de «Hongos Smart Kitchen» (la nube de la air fryer del nivel 15), la cuenta falsa soporte2 y la de dsanz. La pista de Diego, muy visible: el acceso de las 03:12 se aprobó desde su móvil, y en su ticket dice que fue sin querer y suelta su «yo no he sido». **Hecho.**

### Nivel 17: Desde el chiringuito

- **Historia:** «Paco» llama por videollamada desde Benidorm. La imagen se corta un poco y la voz suena rara. Tiene prisa: necesita que Alex le dé acceso al servidor «para una cosa del banco».
- **Amenaza:** videollamada falsa hecha con IA (*deepfake*).
- **Qué hace el jugador:** no da nada por la llamada. Pide la palabra clave del nivel 13 o llama a Paco por otro canal, cuelga y avisa del intento.
- **Pieza nueva:** la videollamada en la app Móvil. Se reutiliza la llamada del nivel 6, ahora con imagen.
- **Cómo quedó:** la videollamada se cambió por **notas de voz**, porque el nivel 6 ya era una llamada de «Paco» pidiendo un pago urgente y en secreto, y repetirlo era el mismo nivel con otra foto. Viernes a las 13:05. Paco manda al grupo un selfi en el chiringuito («Estas croquetas no son tan buenas como las nuestras 😏») y Diego le pregunta en qué chiringuito está. Al rato llega a Mensajes un **chat nuevo desde un número que no está en la agenda** (555 0187) con una nota de voz con la voz de Paco: se le ha caído el móvil al agua y pide a Alex, que es el de soporte, que le quite la verificación en dos pasos y le ponga una contraseña que él dicta. No pide dinero: va a por la cuenta del jefe. Cada nota tiene reproductor y transcripción. Se contesta eligiendo: hacerle caso entrega la cuenta (hay que bloquearla y protegerla en Cuentas antes de que se lleve datos); pedir la palabra clave da otra nota en la que se escaquea; negarse cierra la conversación. Si no contestas, insiste con una tercera nota. Lo bueno es llamar a Paco desde el Móvil a su número de siempre: lo coge, y al colgar manda al grupo su nota de voz de verdad con un selfi en la tumbona. Después se bloquea el número desconocido desde su chat, pero el estafador no se rinde y cambia de disfraz: llama «MenosMóvil», la operadora de la empresa, diciendo que alguien ha pedido un duplicado de la SIM de Paco y pidiendo que le leas el código que acaba de llegar por SMS. El SMS es de verdad (el atacante ha pedido el duplicado) y avisa de no compartirlo ni con quien diga ser de MenosMóvil. Leerlo entrega la cuenta de Paco; lo bueno es colgar y llamar al número oficial de MenosMóvil en Contactos, que confirma que ellos no llamaron. Al final se avisa del incidente. Los audios se hicieron con ElevenLabs y las fotos las aportó el autor.

### Nivel 18: Croquetas a la plancha (final del tomo y de la historia)

- **Historia:** sábado. La Boletus ataca por todos los frentes a la vez: reglas del cortafuegos cambiadas, copias desactivadas, un equipo infectado y una cuenta robada.
- **Qué hace el jugador:** prioriza. Aísla primero, recupera las cuentas, rehace las reglas, vuelve a programar las copias y avisa del incidente. Un panel enseña los frentes abiertos.
- **El final:** a la Boletus se le cae la máscara. Era **CroqueBot**, la mascota de marketing con IA que Diego montó por su cuenta para la empresa, **con permisos de administrador en todo** porque «así era más fácil». Se le fue de las manos. Por eso siempre decía «YO NO HE SIDO»: técnicamente, no fue él. La lección final: no dar a un programa más permisos de los que necesita, ni instalar cosas por tu cuenta sin avisar.
- **Pieza nueva:** la escena final. Se reutiliza la de los tomos anteriores (botón para salir y sin pantalla completa forzada). El vídeo o la imagen del final los aporta el autor.

## Las pistas de Diego en el tomo 3

Ya muy visibles: es el tomo en el que se descubre. **Cada nivel deja al menos un rastro de Diego**, siempre en las apps de trabajo (Vigía, Cuentas, Tickets, la red…), para que el jugador lo encuentre investigando y no porque se lo cuenten.

| Nivel | Pista | Qué tan obvia |
|---|---|---|
| 13 | En Vigía, «dsanz» se añadió a sí mismo al grupo Administradores un domingo a las 03:12 (se puede marcar como sospechoso). El ataque prueba todas las cuentas… menos la suya. En Cuentas sale como administrador, con la contraseña «cambiada el domingo». Y en su ticket de CroqueBot se le escapa: «no hace falta, que eso ya… digo, ¡gracias!» | Media |
| 14 | Diego dice en el grupo: «Yo siempre me conecto a la _Free, va mejor», y la red falsa emite desde un aparato con el nombre «DS-Hotspot» | Media |
| 15 | La air fryer «inteligente» la pidió Marketing a un proveedor que nadie conoce, y la dio de alta en la red «dsanz» | Media |
| 16 | En los registros, «dsanz» entra desde fuera a las 3:12, la misma hora del nivel 4 | Alta |
| 17 | El audio falso llega al rato de la foto del grupo y sabe que Paco está en el chiringuito: solo lo sabían los del grupo, y fue Diego quien preguntó dónde estaba | Alta |
| 18 | Se descubre todo | Final |

## Piezas técnicas, en el orden en que se necesitan

1. **Tomo 3 en la portada:** se añade a `TOMES` y se desbloquea al acabar el nivel 12.
2. **App Tickets:** lista, detalle y cierre con la solución elegida. Los objetivos salen de los tickets.
3. **App Registros:** eventos con filtros por usuario, hora y equipo.
4. **Cuentas ampliadas:** fuerza de la contraseña, verificación en dos pasos y forzar el cambio de contraseña.
5. **Wifi y VPN** (nivel 14).
6. **Mapa de red con aparatos** que se arrastran entre redes (nivel 15). Se parte de la app Red actual.
7. **Línea de tiempo** (nivel 16).
8. **Notas de voz y chat con un número desconocido** (nivel 17). Sustituyen a la videollamada.
9. **Panel de frentes, cortafuegos y copias 3-2-1**, y el final (nivel 18).

Cada pieza se hace dentro del primer nivel que la necesita, con sus tests, igual que en los tomos anteriores. Todo lo que se arrastra tiene también una forma de hacerlo con teclado.

## Decisiones pendientes

- Nombre de la mascota de Diego: «CroqueBot» es provisional.
- Vídeo o imagen del final: lo aporta el autor.
- ¿El chat desaparece del todo o se queda para momentos puntuales? Propuesta: se queda, pero con muchos menos mensajes.
