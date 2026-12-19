<div align="center">

<img src="apps/web/src/assets/logo.webp" alt="¡Que nos hackean!" width="300">

# ¡Que nos hackean!

**Un ordenador de oficina simulado en el navegador donde aprendes ciberseguridad equivocándote sin consecuencias reales.**

Abres el correo, llega una factura «urgente», alguien llama con prisa para un pago… ¿Te la juegas o lo compruebas?

![React](https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript_7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Bun](https://img.shields.io/badge/Bun-000000?style=for-the-badge&logo=bun&logoColor=white)
![Hono](https://img.shields.io/badge/Hono-E36002?style=for-the-badge&logo=hono&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL_18-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Hecho con IA](https://img.shields.io/badge/Hecho_con_IA-Claude_Code-D97757?style=for-the-badge&logo=anthropic&logoColor=white)

### [🎮 Jugar ahora · que-nos-hackean.jesusgs.es](https://que-nos-hackean.jesusgs.es)

</div>

<p align="center">
  <img src="docs/capturas/portada.webp" alt="Portada del juego con los seis niveles" width="900">
</p>

---

## 🥐 De qué va

Eres Alex, el nuevo técnico de **Croquetas Digitales S.L.**, una empresa que guarda como oro su receta secreta de croquetas. Alguien quiere robarla: un hacker que firma como **Croqueta Quemada**.

Todo ocurre dentro de **CroquetOS**, un PC que se comporta como uno de verdad. Tiene escritorio, ventanas que se arrastran, correo, archivos, chat con los compañeros, terminal, mapa de red, banco y teléfono. Nadie te dice qué es peligroso: tienes que fijarte, investigar y decidir.

Si aciertas, salvas la empresa. Si te equivocas, lo ves pasar: archivos cifrados, un virus que salta de un equipo a otro o 18.000 € camino de una cuenta desconocida. Al final, un informe te explica qué señales había y qué deberías haber hecho.

> **Todo es simulado.** No hay virus reales, nada se cifra de verdad y el juego no toca tus archivos ni tu red.

## 🎮 Los seis niveles

| | Nivel | Qué pasa | Qué aprendes |
|:-:|---|---|---|
| 📧 | **El correo sospechoso** | Tu primer día. Entre los correos de la mañana hay una trampa. | Reconocer el *phishing*: dominios falsos, prisas y adjuntos que no son lo que parecen. |
| 🔒 | **Lunes negro** | El PC de Lucía ha amanecido cifrado y el virus puede saltar al servidor. | Reaccionar ante un *ransomware*: aislar, limpiar y restaurar la copia buena. No pagar. |
| 🖨️ | **La impresora desaparecida** | Nadie puede imprimir y Paco jura que es un ataque. | Investigar con la terminal y el mapa de red. No todo fallo es un hackeo. |
| 🕵️ | **Alguien ha entrado** | A las 3:12 alguien copió la receta con la cuenta de un compañero. | Leer registros, cruzar datos y cerrar las puertas traseras. |
| 🐛 | **El gusano** | Un virus salta solo de un ordenador a otro. | Priorizar bajo presión y por qué actualizar importa. |
| 📞 | **La voz del jefe** | Paco te llama con mucha prisa: hay que pagar 18.000 € ya. | El fraude del CEO y las voces clonadas: cuelga y llama tú. |

Al acabar el último nivel, la historia tiene un final en vídeo. 🎬

## 📸 Capturas

<table>
  <tr>
    <td width="50%"><img src="docs/capturas/correo-trampa.webp" alt="Correo de phishing con el remitente desplegado"><br><sub><b>Nivel 1.</b> ¿«croquetas-digitales-seguridad»? La dirección completa delata el engaño.</sub></td>
    <td width="50%"><img src="docs/capturas/rescate.webp" alt="Nota de rescate sobre el escritorio cifrado"><br><sub><b>Nivel 2.</b> La nota de rescate. Siempre indica que es una simulación y se puede cerrar.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/capturas/propiedades.webp" alt="Propiedades de un archivo que en realidad es un programa"><br><sub><b>Nivel 2.</b> Las propiedades del archivo dicen la verdad: «etiqueta_envio.pdf.exe».</sub></td>
    <td><img src="docs/capturas/terminal.webp" alt="Terminal simulada con ping y grep"><br><sub><b>Nivel 3.</b> Una terminal propia con órdenes como <code>ping</code>, <code>ipconfig</code> o <code>grep</code>.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/capturas/gusano.webp" alt="Mapa de red con un equipo infectado y aislado"><br><sub><b>Nivel 5.</b> El mapa de red: analiza, aísla, limpia y actualiza antes de que el gusano llegue al servidor.</sub></td>
    <td><img src="docs/capturas/grupo-hacker.webp" alt="Chat de grupo de la oficina donde se cuela el hacker"><br><sub><b>Nivel 5.</b> El chat de la oficina da pistas… y el hacker se cuela.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/capturas/llamada.webp" alt="Llamada entrante de Paco, el jefe"><br><sub>Llamadas con tono y transcripción en directo.</sub></td>
    <td><img src="docs/capturas/banco.webp" alt="App del banco con pagos pendientes"><br><sub><b>Nivel 6.</b> Tres pagos pendientes. Uno es bueno; los otros dos, no.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/capturas/video.webp" alt="Fotograma del vídeo final con Croqueta Quemada"><br><sub>El vídeo final.</sub></td>
    <td><img src="docs/capturas/final.webp" alt="Pantalla de fin: Croqueta Quemada está fuera de servicio"><br><sub>Fin de la historia.</sub></td>
  </tr>
</table>

## ✨ Lo que lo hace distinto

- **Parece un PC de verdad.** Arranque con PIN, ventanas que se mueven y redimensionan, barra de tareas, notificaciones, fondo de pantalla, tema claro y oscuro. Funciona también en el móvil.
- **Aprendes decidiendo.** No hay preguntas tipo test: hay correos, archivos y llamadas. Cada decisión tiene consecuencias que ves en pantalla.
- **Un jefe que te guía.** Paco explica cada caso por chat o por teléfono, y tus compañeros comentan en el grupo de la oficina, con stickers incluidos.
- **Una historia que une los niveles.** Croqueta Quemada deja su firma en cada caso hasta el enfrentamiento final.
- **Un informe que enseña.** Al terminar ves tu puntuación paso a paso, qué señales viste, cuáles se te escaparon y qué hacer en un caso real.
- **Cuenta opcional, sin contraseña.** Puedes jugar sin cuenta, con un nombre opcional, o crear una con tu correo: entras con un código que te llega al correo y tu progreso te sigue a cualquier dispositivo. La portada marca los niveles superados y un ranking general suma tu mejor puntuación de cada nivel, con la media de cada uno.
- **Se instala como una app.** Es una PWA: en el móvil o el ordenador se puede añadir a la pantalla de inicio, con su icono y a pantalla completa.
- **Accesible.** Se juega con teclado, respeta la opción de «reducir movimiento» y nunca usa el color como única señal de peligro.

## 🛠️ Cómo está hecho

```mermaid
flowchart LR
    C["📄 cases/*.json<br/>niveles como datos"] --> S["🧩 shared<br/>esquemas Zod"]
    S --> E["⚙️ engine<br/>motor puro"]
    E --> W["🖥️ web<br/>React · CroquetOS"]
    E --> A["🛡️ api<br/>Hono · repite la partida"]
    W -- "solo acciones" --> A
    A --> D[("🐘 PostgreSQL")]
```

- **Los niveles son datos, no código.** Cada caso es un JSON con correos, archivos, reglas, objetivos y puntuación, validado con Zod. Para crear un nivel nuevo no hace falta tocar el motor.
- **Un motor puro y determinista.** `reduce(caso, estado, acción)` no usa React, ni red, ni reloj, ni azar. Con las mismas acciones da siempre el mismo resultado, incluido el gusano que salta solo.
- **El servidor no se fía del navegador.** El navegador solo envía la lista de acciones. El servidor repite la partida con el mismo motor, calcula los puntos y rechaza tiempos imposibles. Inventarse una puntuación no sirve.
- **Sin contraseñas.** Cada partida tiene un código secreto aleatorio que solo conoce tu navegador; el servidor guarda únicamente su hash. Las cuentas son opcionales y se entra con un código de un solo uso que llega al correo (también guardado con hash). Con cuenta se guardan solo el correo, el nombre de usuario y los niveles superados, y se puede borrar desde el juego.
- **Una terminal que no ejecuta nada.** Es un intérprete propio con una lista cerrada de órdenes. Nada de `eval` ni de pasar texto a una shell.
- **Protegido para publicarse.** Cabeceras CSP, límite de tamaño y de peticiones por IP y por partida, y contenedor Docker sin privilegios con comprobación de salud.
- **Probado.** Más de 130 tests del motor, la API y la web, además de partidas completas en un navegador automático en tamaño PC y móvil.

### Tecnologías

| Parte | Con qué |
|---|---|
| Interfaz | React 19, Vite 8, Tailwind CSS 4, Zustand, shadcn/ui |
| Motor | TypeScript puro, sin dependencias |
| Servidor | Bun, Hono, Drizzle ORM |
| Datos | PostgreSQL 18 y esquemas Zod compartidos entre web y servidor |
| Despliegue | Docker multietapa en Coolify |

### Organización

```text
apps/web/         CroquetOS: escritorio, apps del juego y portada
apps/api/         API: partidas, ranking y validación de puntuaciones
packages/engine/  El motor del juego
packages/shared/  Esquemas y tipos comunes
cases/            Los seis niveles en JSON
docs/             Arquitectura, manual y defensa del proyecto
```

Más detalles en [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md).

## 🎓 Sobre el proyecto

Nació como proyecto final de un certificado de profesionalidad. La idea es que entender un ataque no debería dar miedo: es mejor caer en una trampa aquí que en el correo del trabajo.

### 🤖 Hecho con IA

El proyecto está desarrollado con ayuda de inteligencia artificial, usando [Claude Code](https://claude.com/claude-code). La idea, la dirección y las decisiones son mías: qué se cuenta, cómo debe sentirse y qué se cambia tras probarlo. La IA escribió el código y propuso detalles de los niveles bajo mi supervisión, con un plan por fases, revisión de cada paso y pruebas automáticas en cada cambio. Las normas que seguía están en [CLAUDE.md](CLAUDE.md) y el plan completo, en [PLAN.md](PLAN.md).

Los nombres, empresas, dominios (`.example`) y direcciones IP son inventados o de documentación.

## 🙏 Créditos de terceros

- **Vídeo del nivel 11:** «[OIIAOIIA (EXTENDED) Reupload*](https://www.youtube.com/watch?v=kqH2HjArurQ)», de Handsome Pol (YouTube). Se usan sus primeros 31 segundos, recodificados para suavizar los destellos. La marca de agua del vídeo es de su publicación original en Bilibili.
- El resto (personajes, empresa, casos, iconos y sonidos generados en el navegador) es propio o está hecho con IA para este proyecto.

<div align="center">

Hecho con 🥐 por [IamYisuSB](https://github.com/IamYisuSB)

</div>
