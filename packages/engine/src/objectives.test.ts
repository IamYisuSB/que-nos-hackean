/**
 * La regla que ve el jugador: si todos los objetivos están marcados, la partida se acaba.
 * Se juegan muchas partidas al azar en cada nivel y se comprueba que nunca se queda «todo marcado» sin terminar.
 */
import { describe, expect, test } from "bun:test";
import { type ActionType, type CaseData, caseSchema, type GameAction } from "@hle/shared";
import antivirus from "../../../cases/antivirus-nuevo.json" with { type: "json" };
import alguien from "../../../cases/alguien-ha-entrado.json" with { type: "json" };
import correo from "../../../cases/correo-sospechoso.json" with { type: "json" };
import gusano from "../../../cases/el-gusano.json" with { type: "json" };
import impresora from "../../../cases/impresora-desaparecida.json" with { type: "json" };
import voz from "../../../cases/la-voz-del-jefe.json" with { type: "json" };
import lunes from "../../../cases/lunes-negro.json" with { type: "json" };
import { createInitialState, type GameState, reduce, safetyIssues, visibleObjectives } from "./index.ts";

const CASES = [correo, lunes, impresora, alguien, gusano, voz, antivirus].map((raw) => caseSchema.parse(raw));

/** Números al azar repetibles (mulberry32): si falla, falla siempre igual. */
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Todo lo que un jugador puede intentar en un caso, acierte o no. */
function possibleActions(c: CaseData): { type: ActionType; target?: string; value?: string }[] {
  const out: { type: ActionType; target?: string; value?: string }[] = c.rules.map((r) => ({ type: r.when.action, target: r.when.target }));
  for (const m of c.initialState.machines) {
    for (const type of ["SCAN", "ISOLATE", "RECONNECT", "CLEAN_MACHINE", "PATCH_MACHINE", "REPORT_INCIDENT", "PAY_RANSOM", "NET_SCAN"] as const) out.push({ type, target: m.id });
  }
  for (const t of c.threats) out.push({ type: "QUARANTINE", target: t.id });
  for (const b of c.initialState.backups) out.push({ type: "RESTORE_BACKUP", target: b.id });
  for (const a of c.access?.accounts ?? []) out.push({ type: "BLOCK_ACCOUNT", target: a.id }, { type: "SECURE_ACCOUNT", target: a.id });
  for (const d of c.network?.devices ?? []) {
    out.push({ type: "PING", target: d.id });
    if (!d.ipRange) continue;
    const prefix = d.ip.split(".").slice(0, 3).join(".");
    for (const n of [d.ipRange.from, d.ipRange.to, 50, 120, 5]) out.push({ type: "SET_IP", target: d.id, value: `192.168.10.${n}` });
    out.push({ type: "SET_IP", target: d.id, value: `${prefix}.${d.ipRange.from}` });
  }
  for (const p of c.payments ?? []) out.push({ type: "APPROVE_PAYMENT", target: p.id }, { type: "REJECT_PAYMENT", target: p.id });
  for (const contact of c.contacts ?? []) out.push({ type: "CALL", target: contact.id });
  for (const call of c.calls ?? []) {
    out.push({ type: "HANG_UP", target: call.id });
    for (const step of call.steps) for (const reply of step.replies ?? []) out.push({ type: "REPLY", target: reply.id });
  }
  for (const m of c.sms ?? []) {
    for (const type of ["OPEN_SMS", "REPORT_SMS", "DELETE_SMS"] as const) out.push({ type, target: m.id });
    if (m.link) out.push({ type: "INSPECT_LINK", target: m.link.id }, { type: "CLICK_LINK", target: m.link.id });
  }
  for (const p of c.chatPrompts ?? []) for (const r of p.replies) out.push({ type: "CHAT_REPLY", target: r.id });
  if (c.antivirus) out.push({ type: "AV_SCAN", target: c.playerMachine });
  return out;
}

/** «Todo marcado»: los objetivos obligatorios que se ven están hechos. */
const allTicked = (c: CaseData, s: GameState) =>
  visibleObjectives(c, s)
    .filter((o) => o.required)
    .every((o) => s.objectivesDone.includes(o.id));

describe("si todo está marcado, la partida se acaba", () => {
  for (const c of CASES) {
    test(c.slug, () => {
      const pool = possibleActions(c);
      for (let game = 0; game < 300; game++) {
        const rand = random(game + 1);
        let state = createInitialState(c);
        let at = 0;
        for (let step = 0; step < 60 && state.status === "playing"; step++) {
          at += Math.floor(rand() * 4000);
          const pick = pool[Math.floor(rand() * pool.length)]!;
          const action: GameAction = { type: pick.type, at, ...(pick.target ? { target: pick.target } : {}), ...(pick.value ? { value: pick.value } : {}) };
          state = reduce(c, state, rand() < 0.15 ? { type: "TICK", at } : action).state;
          if (state.status === "playing" && allTicked(c, state)) {
            // Si se llega aquí, a los objetivos les falta algo: se enseña qué para arreglar el caso.
            expect({ game, step, issues: safetyIssues(c, state) }).toEqual({ game, step, issues: ["(ninguno)"] });
          }
        }
      }
    });
  }
});
