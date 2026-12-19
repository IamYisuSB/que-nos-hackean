# Tomo 2: El antivirus tortilla (hoja de ruta)

Plan del tomo 2, nivel a nivel. Se hace **un nivel por fase**, como el tomo 1: se plantea, se programa, se prueba y se espera el visto bueno antes del siguiente. Este documento es una propuesta: cada nivel se puede cambiar antes de empezarlo.

Todo sigue los límites de seguridad de [CLAUDE.md](../CLAUDE.md): todo es simulado, los nombres son inventados, los dominios son `.example` o `.test` y no hay pagos reales.

## La historia en una frase

Después de que la croqueta explotara, la empresa estrena un antivirus «súper novedoso», **TortillaGuard**. Parece el mejor amigo de la oficina, pero es la **tortilla** disfrazada: un antivirus falso. Nivel a nivel deja fallos que lo delatan. Cuando se descubre, la tortilla se quita el disfraz. Cuando el jugador cree que lo ha limpiado todo, vuelve la **croqueta de boletus**: «¡HE VUELTO!».

## Lo que aprende el jugador en este tomo

- Un programa que dice protegerte puede ser la amenaza: antivirus falsos y *scareware*.
- Un «✔ seguro» no te exime de pensar.
- Amenazas nuevas: SMS falsos, códigos QR trucados, USB desconocidos, avalanchas de «¿eres tú?» y doble extorsión.

## Cómo sube la dificultad

| | Tomo 1 | Tomo 2 |
|---|---|---|
| Ayuda | Paco guía cada paso | Paco solo cuenta lo que pasa, no dónde tocar; las pistas (−75) sí lo dicen |
| Respuestas | La buena suele destacar | Orden barajado y respuestas malas que suenan razonables |
| Engaño | El peligro viene de fuera | El peligro está **dentro**, en una herramienta «de confianza» |
| Presión | Un reloj por nivel | Reloj, avisos falsos que meten prisa, decisiones que no se pueden deshacer y errores con su propio reloj (cuenta robada o PC infectado sin arreglar = se pierde) |
| Pruebas | Una pista clara | Hay que juntar pruebas de varias apps |

## Los niveles

### Nivel 7: Antivirus nuevo, vida nueva

- **Historia:** lunes. Paco anuncia que una empresa de seguridad nueva, **recomendada por su cuñado** («que es un sabio»), ha instalado durante el fin de semana TortillaGuard en todos los equipos, «porque protege mejor». Paco está encantado. Cada vez que alguien sospeche del antivirus en el tomo, Paco tirará del cuñado: «¡Qué va! Mi cuñado sabe mucho de esto». En el móvil de la empresa hay un SMS de «PaqueXpress», una mensajería inventada (las reglas piden nombres inventados): «Tu paquete está retenido, paga 1,99 € aquí». Más tarde, Lucía dice en el grupo que va a pagarlo.
- **Amenaza:** *smishing* (SMS falso con enlace).
- **Qué hace el jugador:** compara el SMS con el aviso auténtico de PaqueXpress del jueves, mira a dónde lleva el enlace sin abrirlo (termina en «entregas-pago.example», no en «paquexpress.example»), lo reporta, contesta a Lucía en el grupo antes de que pague y notifica el incidente. **Hecho.**
- **El antivirus:** bloquea el enlace y presume: «¡Amenaza bloqueada! TortillaGuard te protege 🛡️». Esta vez acierta.
- **Fallo que lo delata (pequeño):** el primer análisis encuentra «347 amenazas» en dos segundos y todas desaparecen sin hacer nada.
- **Pista de Diego (muy escondida):** Diego dice en el grupo «yo ese antivirus ya lo tengo en casa, es buenísimo».
- **TortillaGuard sustituye a Seguridad** en todo el tomo: Seguridad desaparece del escritorio y TortillaGuard tiene sus funciones en pestañas (Amenazas, Red, Copias, Incidente). Paco lo vende como una ventaja: «lo hace todo él». Así la tortilla te quita la gestión de la seguridad, que es la idea del tomo. **Hecho.**
- **Piezas nuevas:**
  - App **Móvil** con SMS. Ahora mismo el teléfono solo hace llamadas.
  - App **TortillaGuard**, por ahora en modo «bueno»: análisis, avisos y un historial.
- **Cómo debe verse TortillaGuard:** muy estética y profesional, como un antivirus de marca, pero con un toque raro que no encaja del todo: colores cálidos dorados, un escudo con forma un pelín triangular y textos demasiado alegres («¡Todo jugosito! 🛡️»). Y fácil de usar: un estado grande, un botón de analizar y un historial.

### Nivel 8: El QR de la cafetería

- **Historia:** en el cartel de la wifi de la cafetería de abajo alguien ha pegado otro QR encima. Lucía lo ha escaneado y le pide «la contraseña del correo para conectarse».
- **Amenaza:** *quishing* (QR trampa) y página falsa de inicio de sesión.
- **Qué hace el jugador:** compara los dos QR del cartel (el de abajo asoma), lee a dónde lleva cada uno, impide que Lucía escriba la contraseña y, si ya lo ha hecho, le cambia la contraseña desde Cuentas.
- **El antivirus:** analiza el QR falso y dice «✔ QR seguro». **Primer fallo de verdad:** da por bueno algo malo.
- **Lección extra:** una marca verde no sustituye a mirar el enlace.
- **Piezas nuevas:** ver un QR (imagen y dirección a la que lleva) y la página falsa en el navegador simulado. Se reutiliza la app Cuentas.
- **Cómo quedó:** Lucía manda al grupo de la oficina una foto del cartel (`cartel-cafeteria.webp`). Cada QR de la foto se toca para «escanearlo» desde el propio chat. Si Lucía da la contraseña (por mala respuesta o porque se acaba el tiempo), **no se pierde**: cuesta 200 puntos, aparece un acceso desde otro país en Cuentas y el objetivo cambia a «protege su cuenta». **Hecho.**

### Nivel 9: El USB del aparcamiento

- **Historia:** aparece un USB en el aparcamiento con una etiqueta: «Nóminas 2027 — CONFIDENCIAL». Marta lo quiere enchufar «para ver de quién es».
- **Amenaza:** dispositivos de origen desconocido (*baiting*).
- **Qué hace el jugador:** convence a Marta de no enchufarlo y lo entrega a Paco. Si alguien llega a enchufarlo, tiene que aislar el equipo, limpiarlo y revisar qué se ha ejecutado.
- **El antivirus:** ofrece «Analizar USB con TortillaGuard: limpio ✔, ya puedes abrirlo». Mientras, **su cuarentena se llena de archivos buenos** de la empresa (`receta_croquetas_v3.docx`) «por seguridad».
- **Fallo que lo delata:** la app Seguridad de verdad sale **desactivada** y nadie recuerda haberla apagado.
- **Pista de Diego:** el USB tiene un logo de una agencia de marketing.
- **Piezas nuevas:** el evento «USB conectado» y la cuarentena de TortillaGuard, que se ve en Archivos.
- **Cómo quedó:** Marta manda al grupo la foto del USB (`usb-aparcamiento.webp`), con el logo de «Pixel & Croissant · Agencia creativa». Si se lo enchufa (por mala respuesta o porque se acaba el tiempo), **no se pierde**: su PC se infecta con `Nominas_2027.pdf.exe` y hay que aislarlo, analizarlo y ponerlo en cuarentena desde TortillaGuard, que ahora enseña cada equipo de la oficina. Si sigue conectado 75 segundos, el virus salta, se lleva las nóminas y se pierde el nivel. La cuarentena de TortillaGuard está en su pestaña «Amenazas», no en Archivos, y sacar los archivos «solo es Premium». La pista de **Seguridad desactivada** pasa al nivel 10, con «Ajustes → Programas», porque desde el nivel 7 Seguridad ya no está en el escritorio. **Hecho.**

### Nivel 10: ¿Eres tú?

- **Historia:** el móvil de Paco no para de pedir «¿Estás intentando iniciar sesión? Sí / No», veinte veces seguidas. Paco, harto, está a punto de pulsar «Sí» para que se calle.
- **Amenaza:** fatiga de MFA (avalancha de peticiones de aprobación).
- **Qué hace el jugador:** dice que no, explica a Paco por qué, cambia la contraseña robada y cierra las sesiones abiertas desde Cuentas.
- **El antivirus:** salta un aviso: «Tu cuenta está en peligro. Protégela con **TortillaGuard Premium** por solo 49,99 €». Es el primer intento de **cobrar**.
- **Fallo que lo delata:** el fabricante en «Ajustes → Programas» se llama «CroquetOS **Securty**».
- **Piezas nuevas:**
  - Peticiones de aprobación en el móvil, que se pueden aceptar o rechazar.
  - «Programas instalados» en Ajustes.
  - El pago se rechaza con la app Banco que ya existe.
- **Cómo quedó:** jueves a mediodía. Paco manda al grupo la foto de las croquetas del bar El Rincón de Manoli (`croquetas-bar.webp`) y deja el móvil en tu mesa. A los 40 segundos empiezan las peticiones «¿Eres tú?», una cada 8 segundos, mientras su cuenta siga abierta. En Cuentas se ve el intento: contraseña correcta desde otro país, esperando la confirmación. Paco pide en el chat que le des a «Sí»; si nadie le convence en minuto y medio, lo hace él desde el reloj. Aprobar le roba la cuenta, y si no se bloquea en minuto y medio, se pierde. A los 80 segundos TortillaGuard deja un cobro de 49,99 € en el Banco. En Ajustes → Programas instalados, el fabricante es «CroquetOS Securty» y la Seguridad de verdad se apagó el sábado a las 03:12, la misma hora a la que se instaló TortillaGuard (opcional). **Hecho.**

### Nivel 11: La licencia premium (se descubre la tortilla)

- **Historia:** TortillaGuard se vuelve loco: «¡1.204 amenazas! ¡Tu PC morirá en 05:00 si no activas Premium!». Paco quiere pagar ya. El jugador tiene que demostrar que el problema es el propio antivirus.
- **Amenaza:** *scareware* y antivirus falso (*rogue antivirus*).
- **Qué hace el jugador:** junta pruebas en varias apps y las presenta en un informe:
  - En Red, el antivirus habla con `tortillaguard-update.test`.
  - Su cuarentena tiene los archivos buenos.
  - El fabricante está mal escrito.
  - Apagó la app Seguridad.
  - En Ajustes → Programas consta que lo instaló el usuario **«dsanz»**, un domingo a las 03:12 (pista de Diego).

  Con tres pruebas o más, puede pulsar «Denunciar programa sospechoso».
- **El giro:** al denunciarlo, la tortilla **se quita el disfraz**. El icono y la app cambian a la tortilla hacker, con una transición suave y sin destellos. Dice: «¿De verdad pensabas que una tortilla venía a ayudar? 😈». El nivel acaba ahí, con el jugador a punto de perder el control.
- **No pagar es obligatorio:** si se paga, se pierde el nivel y se explica por qué.
- **Piezas nuevas:** un informe de pruebas (marcar qué has encontrado) y el cambio de aspecto de la app y del icono.

- **Cómo quedó:** viernes por la mañana. A los 25 segundos se abre solo «CroqPlayer — OIIAOIIA.mp4»: un reproductor que no se deja cerrar, minimizar ni pausar (los botones contestan «CroqPlayer no responde») y tapa el PC del juego durante 31 segundos con el vídeo al 40 % de volumen. Debajo lleva los créditos del vídeo (Handsome Pol, YouTube). Luego se cierra de golpe con un pedo con eco (`fart-echo.mp3`, también al 40 %), el fondo de pantalla se pone rojo con 4 cuentas atrás repartidas (cada una a su ritmo, latiendo despacio cada 2 segundos, detrás de iconos y ventanas) y TortillaGuard se abre con la alarma y una cuenta atrás de 2 minutos; cuando llega a cero no pasa nada y empieza otra («¡ÚLTIMO AVISO!»). El vídeo (`oiia.webm`, 640×360, 2,1 MB) son los primeros 31 segundos del original, cortado justo cuando acaba el gato del tocadiscos, recodificado en el navegador mezclando cada fotograma con el anterior y bajando brillo y contraste: los cambios bruscos de brillo (en ventanas de 1/3 s) pasaron de 74 a 11 y el salto máximo de 142 a 43. Cada vez que se entra en el nivel sale un aviso de fotosensibilidad y de sonido con tres opciones (entero, sin sonido o sin vídeo); con «reducir movimiento» el vídeo no se ve. Al denunciarlo, TortillaGuard se quita el disfraz: pasa a «TortillaHacker», en verde terminal sobre negro, con la mascota hacker en el anillo, «¡Todo mío! 😈», «Protección: Ninguna 💀» y un consejo del día que esta vez sí es verdad. Para que el caos no despiste, Paco presenta en el briefing la denuncia de programas (Ajustes → Programas instalados), los objetivos van por orden de urgencia (frenar a Paco, rechazar el cobro y denunciar con 3 pruebas) y Paco escribe 10 segundos después de que se cierre el vídeo. Paco pide pagar los 199 €; si nadie le convence en minuto y medio, paga y se pierde; al frenarle, dice dónde denunciar, pero no qué pruebas valen. Las pruebas están en la pestaña «Red» (gigas a `tortillaguard-update.test`), en la cuarentena (la receta nueva), en Ajustes → Programas (fabricante mal escrito, Seguridad apagada a la misma hora e instalado por «dsanz») y se presentan en un informe con 5 pruebas buenas y 4 falsas muy parecidas. Hacen falta 3 buenas (el informe lo dice); cada falsa resta 50 y una denuncia floja también, y el propio informe avisa de que se ha rechazado. La instalación queda en sábado, como en el nivel 10. **Hecho.**

### Nivel 12: La tortilla al descubierto (final del tomo)

- **Historia:** la tortilla hacker ha tomado el PC. Ha escondido la app Seguridad de verdad: le ha cambiado el nombre y el icono. Además ha copiado la receta secreta y amenaza con **publicarla** si no le pagan.
- **Amenaza:** doble extorsión (cifrar y amenazar con publicar).
- **Qué hace el jugador:**
  1. Aísla el equipo para que no siga enviando datos.
  2. **Encuentra el antivirus de verdad**: en Ajustes → Programas o en la terminal, por su fabricante real. Lo vuelve a activar.
  3. Desinstala TortillaGuard y saca de la cuarentena los archivos buenos.
  4. Restaura lo que haga falta desde la copia buena.
  5. No paga y notifica el incidente. Copias y aviso no bastan solos: también hay que avisar de la fuga de datos.
- **Cómo quedó:** sábado a las 10:00. El PC empieza cifrado y con la nota de rescate de «TortillaHacker 😈»: 5.000 € o publica la receta, las nóminas y los clientes en `croquetas-filtradas.test`, con una cuenta atrás de 10 minutos que solo mete prisa. Seguridad sale en el escritorio como «Optimizador Croquetil» (otro icono, ninguna función, «Estado del servicio: detenido»). En Ajustes → Programas instalados todos los desactivados tienen «Activar», para no señalar cuál es: la nube caducada lo rechaza y el optimizador, cuyo fabricante es CroquetOS Security, vuelve a ser Seguridad. TortillaGuard ya empieza en modo hacker y no se deja desinstalar hasta que hay un antivirus de verdad. Si el equipo sigue conectado 2,5 minutos, la tortilla termina de llevarse los datos y se pierde. A los 50 segundos Paco quiere pagar; si nadie le frena en minuto y medio, paga y se pierde. Hay dos copias: la del sábado a las 04:00 ya está cifrada y la buena es la del viernes. Las copias no deshacen el robo: hay que avisar del incidente y de la fuga (tarjeta nueva en Seguridad). Al desinstalar TortillaGuard, la tortilla escribe en el grupo de la oficina («Yo solo era la pinche. Saludos a mi jefe… el de verdad»), Diego contesta con el sticker «YO NO HE SIDO» y la Croqueta de Boletus se cuela en el grupo para anunciar que ha vuelto: era la croqueta de tinta de calamar del tomo 1, que acabó quemada de verdad al explotar y se ha vuelto a rellenar. Las dos tienen foto de perfil (la de la croqueta sale de un fotograma del vídeo final) y, como la croqueta del tomo 1, su nombre sale en mayúsculas y de color (verde la tortilla, dorado la boletus) con el bocadillo teñido. La nota de rescate no se deja cerrar mientras el PC siga cifrado («No puedes cerrarme…»): se puede minimizar y se va sola al recuperar los archivos; el botón para salir del juego sigue a la vista. En el final, «¡HE VUELTO!» va firmado «— la Croqueta de Boletus 🍄», y la pantalla de cierre dice que el proyecto está hecho al 100 % con apoyo de la IA y que la parte creativa es del autor. **Hecho.**
- **Final:** cuando todo sale limpio y Paco celebra… se va la luz de la pantalla y se reproduce el vídeo de la **croqueta de boletus** (`croqueta-tomo2.mp4`), con el texto «¡HE VUELTO!». El tomo se queda en el limbo hasta el tomo 3.
- **El final, como quedó:** Paco lo celebra en un bocadillo, la pantalla se oscurece despacio («…¿Y la luz?»), suena el vídeo de 4 segundos y, cuando la croqueta mira a cámara, sale «¡HE VUELTO!». Luego: «Fin del tomo 2», un agradecimiento, el Ko-fi del autor (se abre en otra pestaña) y «¿Continuará…? Puede que sí… o puede que no». Se puede saltar siempre, y la portada deja volver a verlo.
- **Piezas nuevas:**
  - La app escondida que hay que encontrar.
  - La amenaza de publicar.
  - La escena final con el vídeo. Se reutiliza la del final del tomo 1, que ya cumple las reglas: botón para salir y sin pantalla completa forzada.

## Las pistas de Diego en el tomo 2

Más visibles que en el tomo 1, pero sin señalarlo todavía:

| Nivel | Pista | Qué tan obvia |
|---|---|---|
| 7 | «Ese antivirus ya lo tengo en casa, es buenísimo» | Casi invisible |
| 9 | El USB lleva el logo de una agencia de marketing | Baja |
| 11 | El antivirus lo instaló «dsanz» un domingo de madrugada | Media: Diego lo justifica («¡me pidieron que lo instalara!») y nadie le da más vueltas |
| 12 | La tortilla se despide: «Saludos a mi jefe… el de verdad» | Media |

## Piezas técnicas, en el orden en que se necesitan

1. **Tomos en los casos:** un campo `volume` en el caso para que la portada ponga cada nivel en su tomo. El tomo 2 se desbloquea al acabar el 1.
2. **App Móvil:** SMS (nivel 7) y peticiones de aprobación (10). Los QR (8) se escanean desde la foto del chat.
3. **App TortillaGuard:** análisis, avisos, cuarentena y modo hacker.
4. **Ajustes → Programas instalados:** fabricante, fecha y quién lo instaló.
5. **Informe de pruebas** (nivel 11).
6. **Final del tomo 2** con el vídeo de la croqueta de boletus.

Cada pieza se hace dentro del primer nivel que la necesita, con sus tests, igual que en el tomo 1.

## Decisiones pendientes

- ¿Se juega el tomo 2 sin haber acabado el tomo 1? Propuesta: se puede ver, pero se desbloquea al acabar el nivel 6.
- ¿El ranking separa los tomos o suma todo? Propuesta: un ranking por tomo y otro general.
- Nombre del antivirus: «TortillaGuard» es provisional.
