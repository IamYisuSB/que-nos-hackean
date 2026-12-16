# Arquitectura

Resumen técnico de cómo está montado el juego. El plan completo está en [PLAN.md](../PLAN.md).

## Piezas

```text
cases/*.json  ──►  packages/shared (esquema Zod)  ──►  packages/engine (reduce, replay)
                                                          │
                                   apps/web (React) ◄─────┘──────► apps/api (Hono, Fase 3)
```

- **`packages/shared`**: esquemas Zod y tipos comunes. `case.ts` define qué es un caso válido.
- **`packages/engine`**: el motor. TypeScript puro, sin React, red, reloj ni base de datos.
- **`apps/web`**: el PC simulado. Pinta el estado del motor y traduce sus efectos en ventanas, avisos y mensajes.
- **`apps/api`**: servidor Hono. Sirve la web compilada y, desde la Fase 3, guardará partidas y validará puntuaciones.

## El motor

```ts
reduce(caseData, state, action) -> { state, effects }
```

1. Comprueba que la partida sigue en juego y que la acción no viaja hacia atrás en el tiempo.
2. Avanza el reloj interno hasta `action.at`: síntomas de la infección y cifrado si se acaba el tiempo.
3. Aplica el comportamiento fijo de la acción (analizar, cuarentena, restaurar copia, pagar...). Si la acción no es posible, devuelve un efecto `REJECTED` y no cambia nada.
4. Aplica las reglas del caso cuyo `when` coincide y cuyo `if` se cumple (o su `else`).
5. Busca señales detectadas, comprueba si la partida ha terminado y calcula la puntuación.

`replay(caseData, actions)` repite una partida entera desde el estado inicial. Los `TICK` no hace falta guardarlos: cada acción lleva su `at`, y el motor calcula el tiempo que ha pasado.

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

## Seguridad

- Todo es simulado: no hay cifrado real, ni red, ni acceso a archivos del jugador.
- El contenido de los casos se pinta siempre como texto.
- El esquema solo acepta dominios `.example`/`.test` e IP privadas o de documentación.
- Cabeceras de seguridad (CSP) y límite de 100 KB en las peticiones a la API.

## Limitaciones asumidas

- **Los datos del caso están en el navegador.** Alguien podría abrir las herramientas de desarrollo y ver qué correo es el malo. Para un juego educativo es aceptable: quien hace eso ya está investigando.
- **Los tiempos los envía el cliente.** El servidor (Fase 3) rechazará tiempos que retroceden o duraciones imposibles, pero un jugador decidido podría ajustar los tiempos dentro de esos márgenes.
- **La puntuación del navegador no es la oficial.** La oficial será la que calcule el servidor repitiendo la partida con `replay`.
