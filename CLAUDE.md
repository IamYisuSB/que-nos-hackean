# CLAUDE.md

Juego web educativo de ciberseguridad: un PC simulado en el navegador (Croquetas Digitales S.L.). El plan completo y la fuente de verdad es [PLAN.md](PLAN.md). Léelo antes de cada fase.

**Objetivo principal:** que parezca y se comporte como un PC de verdad, y que el jugador aprenda a reconocer amenazas tomando decisiones y viendo sus consecuencias. Las fases [ENTREGA] son para el certificado (2 semanas); las [PORTFOLIO] siguen siendo parte del producto y se hacen después.

## Reglas

1. Una sola fase cada vez. Al terminarla, para y espera el visto bueno.
2. Antes de programar una fase, explica en pocas líneas qué harás y qué archivos tocarás.
3. Al acabar, explica las decisiones en lenguaje sencillo y añade 3 preguntas de profesor con respuesta a `docs/DEFENSA.md`.
4. Consulta la documentación actual de cada librería antes de usarla.
5. No añadas dependencias ni funciones fuera del plan sin preguntar.
6. Código y nombres en inglés; textos del juego y documentación en español.
7. Fase terminada = pasan `bun run typecheck`, `bun run test` y `bun run build`, y se cumplen sus criterios.
8. Commits pequeños y descriptivos. Nunca subas `.env` ni secretos.
9. Versiones exactas (sin `^` ni `~`), `bun.lock` en el repo e imágenes Docker con etiqueta concreta.

## Límites de seguridad (no negociables)

- Todo es simulado: nada de malware real, exploits, cifrado real ni escaneo de redes.
- La terminal es un intérprete propio con comandos cerrados. Prohibido `eval`, `new Function`, `child_process` o pasar texto del jugador a una shell.
- Sin acceso a archivos, cámara, portapapeles ni red del jugador.
- Nombres inventados; dominios `.example`/`.test`; IP privadas o de documentación.
- Los enlaces de los correos no salen del navegador simulado.
- La pantalla de rescate no fuerza pantalla completa ni bloquea la pestaña; siempre muestra "Simulación" y un botón para salir.
- El contenido de los casos se pinta como texto, nunca como HTML sin sanear.

## Comandos

```sh
bun install              # instalar dependencias
docker compose up -d     # PostgreSQL local
bun run dev              # API y web en modo desarrollo
bun run typecheck        # comprobar tipos en todo el monorepo
bun run test             # tests
bun run build            # compilar la web
```

## Estructura

```text
apps/web/         React + Vite: escritorio, apps del juego, login y panel
apps/api/         Hono: API, autenticación y archivos estáticos de la web
packages/engine/  Motor del juego: TypeScript puro, sin React ni base de datos
packages/shared/  Esquemas Zod y tipos comunes
cases/            Casos en JSON
docs/             DEFENSA.md, ARQUITECTURA.md, MANUAL.md
```
