/**
 * El motor del juego: reduce(caso, estado, acción) -> { estado, efectos }.
 *
 * Es una función pura: no conoce React, la red ni el reloj. El tiempo llega dentro de cada acción (`at`).
 * Con los mismos datos devuelve siempre lo mismo; por eso el servidor puede repetir la partida y comprobar la puntuación.
 */
import { type CaseData, type Condition, type Effect, type GameAction, type PhotoId, type StickerId, type VoiceId, scriptLinks } from "@hle/shared";
import { isAccountStolen, isIntruderInside } from "./access.ts";
import { portalPending, wifiState } from "./wifi.ts";
import { timelineMistakes, unplacedCards } from "./timeline.ts";
import { gadgetsWithDefaultPassword, gadgetZone, hasDefaultPassword, iotInOffice, isOutdated, outdatedGadgets } from "./lan.ts";
import { accountLock, accountsWithoutMfa, hasMfa, hasWeakPassword, isAddressBlocked, lockedAccounts, weakAccounts } from "./siem.ts";
import { joinIssues, safetyIssues } from "./safety.ts";
import { pendingReplies } from "./calls.ts";
import { ipStatus, isPlayerOnline } from "./network.ts";
import { type GameState, SAFE_STATUSES } from "./state.ts";
import { nextWormTarget } from "./worm.ts";

export type GameEffect =
  | { type: "NOTIFY"; title: string; text: string }
  | { type: "MESSAGE"; from: string; text: string; sticker?: StickerId; group?: true; photo?: PhotoId; thread?: string; voice?: VoiceId }
  | { type: "INFECTED"; machine: string }
  | { type: "ENCRYPTED"; machine: string }
  | { type: "SCAN_RESULT"; machine: string; threats: string[] }
  | { type: "RECOVERED"; machine: string }
  | { type: "CALL_IN"; call: string }
  | { type: "REJECTED"; reason: string }
  | { type: "CASE_ENDED"; outcome: "won" | "lost" };

export interface ReduceResult {
  state: GameState;
  effects: GameEffect[];
}

/** Contexto de una ejecución: el estado copiado (se modifica libremente) y los efectos acumulados. */
interface Ctx {
  c: CaseData;
  s: GameState;
  effects: GameEffect[];
  at: number;
}

/** El jugador en los chats y las llamadas. */
const PLAYER = "alex";

class Rejection extends Error {}
const reject = (reason: string): never => {
  throw new Rejection(reason);
};

export function reduce(caseData: CaseData, state: GameState, action: GameAction): ReduceResult {
  if (state.status !== "playing") return { state, effects: [{ type: "REJECTED", reason: "La partida ya ha terminado." }] };
  if (action.at < state.elapsedMs) return { state, effects: [{ type: "REJECTED", reason: "Acción fuera de orden." }] };

  // Trabajamos sobre una copia: el estado recibido nunca se modifica.
  const ctx: Ctx = { c: caseData, s: structuredClone(state), effects: [], at: action.at };
  ctx.s.elapsedMs = action.at;

  advanceTime(ctx);

  try {
    applyAction(ctx, action);
  } catch (err) {
    if (!(err instanceof Rejection)) throw err;
    // Una acción rechazada no cambia nada salvo el paso del tiempo.
    ctx.effects.push({ type: "REJECTED", reason: err.message });
    checkEnd(ctx, false);
    return { state: ctx.s, effects: ctx.effects };
  }

  if (action.target !== undefined) {
    applyRules(ctx, action.type, action.target);
    findSignals(ctx, action.type, action.target);
  }
  checkEnd(ctx, action.type === "FINISH");
  return { state: ctx.s, effects: ctx.effects };
}

// ---------- Tiempo: síntomas y cifrado ----------

function advanceIntruder(ctx: Ctx) {
  const { c, s, at } = ctx;
  if (!c.access || !isIntruderInside(c, s)) return;
  const { warnings, theft } = c.access;
  while (s.intruderWarnings < warnings.length && warnings[s.intruderWarnings]!.afterMs <= at) {
    const w = warnings[s.intruderWarnings]!;
    say(ctx, w.from, w.text, w.sticker);
    s.intruderWarnings++;
  }
  if (theft && !s.dataStolen && at >= theft.afterMs) {
    s.dataStolen = true;
    ctx.effects.push({ type: "NOTIFY", title: theft.title, text: theft.text });
    addScore(ctx, "El intruso se llevó datos", c.scoring.theft ?? 0);
  }
}

function advanceGroupChat(ctx: Ctx) {
  const script = ctx.c.groupChat?.script ?? [];
  while (ctx.s.groupScriptShown < script.length && script[ctx.s.groupScriptShown]!.afterMs <= ctx.at) {
    const m = script[ctx.s.groupScriptShown]!;
    say(ctx, m.from, m.text, m.sticker, true, { photo: m.photo?.image, voice: m.voice });
    ctx.s.groupScriptShown++;
  }
}

/** Entrega, en orden, los mensajes con retraso a los que ya les toca. */
function advanceScheduledMessages(ctx: Ctx) {
  const queue = ctx.s.scheduledMessages;
  if (!queue) return;
  while (queue.length > 0) {
    const i = queue.reduce((best, m, j) => (m.due < queue[best]!.due ? j : best), 0);
    const m = queue[i]!;
    if (m.due > ctx.at) return;
    queue.splice(i, 1);
    say(ctx, m.from, m.text, m.sticker, m.group ?? false, { photo: m.photo, thread: m.thread, voice: m.voice });
  }
}

function advanceWorm(ctx: Ctx) {
  const { c, s, at } = ctx;
  if (!c.worm) return;
  while (s.wormNextAt !== null && s.wormNextAt <= at) {
    s.wormNextAt += c.worm.everyMs;
    const target = nextWormTarget(c, s);
    if (!target) continue;
    s.machines[target.machine]!.status = "infected";
    s.wormJumps.push(target.machine);
    const name = c.network?.devices.find((d) => d.id === target.machine)?.name ?? target.machine;
    addScore(ctx, `El gusano saltó: ${name}`, target.cost);
    // No se dice qué equipo es: se nota porque alguien se queja en el grupo.
    say(ctx, target.from, target.text, target.sticker, true);
  }
}

/** Llegan los SMS que tocan, con su aviso. */
function advanceSms(ctx: Ctx) {
  for (const m of ctx.c.sms ?? []) {
    if (m.afterMs === undefined && m.when === undefined) continue;
    if ((m.afterMs ?? 0) > ctx.at || ctx.s.smsArrived.includes(m.id) || !conditionsHold(ctx, m.when ?? [])) continue;
    ctx.s.smsArrived.push(m.id);
    ctx.effects.push({ type: "NOTIFY", title: `📱 SMS de ${m.from}`, text: m.body.length > 90 ? `${m.body.slice(0, 90)}…` : m.body });
  }
}

/** Llegan los pagos que tocan, con su aviso. */
function advancePayments(ctx: Ctx) {
  for (const p of ctx.c.payments ?? []) {
    if (p.afterMs === undefined || p.afterMs > ctx.at || ctx.s.paymentsArrived.includes(p.id)) continue;
    ctx.s.paymentsArrived.push(p.id);
    if (p.notice) ctx.effects.push({ type: "NOTIFY", title: p.notice.title, text: p.notice.text });
  }
}

/** ¿Siguen llegando peticiones de «¿Eres tú?»? Paran si la cuenta se bloquea o si alguien ya ha dejado entrar al intruso. */
function mfaRunning(c: CaseData, s: GameState): boolean {
  if (!c.mfa) return false;
  const account = s.accounts[c.mfa.account];
  return account !== undefined && account.status === "active" && account.compromisedAt === null;
}

/** Llega otra petición de «¿Eres tú?» al móvil. */
function advanceMfa(ctx: Ctx) {
  const { c, s, at } = ctx;
  const mfa = c.mfa;
  if (!mfa) return;
  while (s.mfa.shown < mfa.max && mfa.startAfterMs + s.mfa.shown * mfa.everyMs <= at && mfaRunning(c, s)) {
    s.mfa.shown++;
    ctx.effects.push({ type: "NOTIFY", title: "🔐 ¿Eres tú?", text: `Alguien intenta iniciar sesión como «${mfa.account}» desde ${mfa.place}. Contesta en el móvil.` });
  }
}

/** Preguntas del chat a las que se les acaba el tiempo. */
function advancePrompts(ctx: Ctx) {
  for (const p of ctx.c.chatPrompts ?? []) {
    const state = ctx.s.prompts[p.id];
    if (!p.deadline || !state || state.done || state.expired || ctx.at - state.openedAt < p.deadline.afterMs) continue;
    state.expired = true;
    for (const line of p.deadline.lines) sayInPrompt(ctx, p, line);
    for (const effect of p.deadline.effects) applyEffect(ctx, effect);
  }
  // Si siguen sin contestar, insisten una vez.
  for (const p of ctx.c.chatPrompts ?? []) {
    const state = ctx.s.prompts[p.id];
    if (!p.nudge || !state || state.done || state.expired || state.nudged || ctx.at - state.openedAt < p.nudge.afterMs) continue;
    state.nudged = true;
    for (const line of p.nudge.lines) sayInPrompt(ctx, p, line);
  }
}

/** Una cuenta robada que sigue abierta cuando se acaba su plazo: el intruso se lleva los datos y se pierde. */
function advanceStolenAccounts(ctx: Ctx) {
  for (const [id, account] of Object.entries(ctx.s.accounts)) {
    if (account.loseAt === null || account.loseAt > ctx.at) continue;
    account.loseAt = null;
    if (account.status !== "active") continue;
    const name = ctx.c.access?.accounts.find((a) => a.id === id)?.name ?? id;
    ctx.s.failReason ??= `el intruso entró con la cuenta de ${name} y se llevó datos de la empresa`;
  }
}

/**
 * El ataque que prueba contraseñas (tomo 3) abre una cuenta si, al llegar su hora, la dirección sigue sin bloquear
 * y la cuenta sigue con la contraseña débil y sin verificación en dos pasos.
 */
function advanceBreaches(ctx: Ctx) {
  const { c, s, at } = ctx;
  const spray = c.siem?.spray;
  if (!spray) return;
  for (const b of c.siem?.breaches ?? []) {
    if (b.afterMs > at || s.breaches.some((x) => x.account === b.account)) continue;
    const blockedAt = s.addressesBlocked[spray.address];
    const account = s.accounts[b.account];
    if ((blockedAt !== undefined && blockedAt <= b.afterMs) || !account || account.status !== "active" || account.compromisedAt !== null) continue;
    if (!hasWeakPassword(c, s, b.account) || hasMfa(s, b.account)) continue;
    s.breaches.push({ account: b.account, at: b.afterMs });
    compromise(ctx, b.account, b.cost, "El ataque adivinó la contraseña de", b.loseAfterMs);
    const name = c.access?.accounts.find((a) => a.id === b.account)?.name ?? b.account;
    ctx.effects.push({ type: "NOTIFY", title: `⚠ ${c.siem!.name}: acceso sospechoso`, text: `Inicio de sesión correcto en la cuenta de ${name} desde una dirección nueva.` });
  }
}

/** La contraseña que alguien dio en la wifi falsa: si a su hora sigue sin cambiar, el atacante entra con ella. */
function advanceLeak(ctx: Ctx) {
  const { c, s, at } = ctx;
  const leak = c.wifi?.leaked;
  const w = s.wifi;
  if (!leak || !w || w.leakUsed || leak.afterMs > at) return;
  w.leakUsed = true;
  const account = s.accounts[leak.account];
  if (!account || account.status !== "active" || account.compromisedAt !== null || s.passwordsReset.includes(leak.account)) return;
  compromise(ctx, leak.account, leak.cost, "Usaron la contraseña que dio en la wifi falsa", leak.loseAfterMs);
  const name = c.access?.accounts.find((a) => a.id === leak.account)?.name ?? leak.account;
  ctx.effects.push({ type: "NOTIFY", title: "⚠ Inicio de sesión nuevo", text: `Alguien ha entrado en la cuenta de ${name} desde fuera de la oficina.` });
}

/**
 * El aparato del atacante (mapa de red): mientras siga en la red de la oficina, avisa de tráfico raro, luego entra en el
 * servidor y, si aún no se ha sacado de ahí, se lleva los datos.
 */
function advanceIntrusion(ctx: Ctx) {
  const { c, s, at } = ctx;
  const intrusion = c.lan?.intrusion;
  const l = s.lan;
  if (!intrusion || !l) return;
  const g = c.lan!.gadgets.find((x) => x.id === intrusion.gadget)!;
  if (gadgetZone(s, g) !== "office") return;
  if (!l.warned && at >= intrusion.warnMs) {
    l.warned = true;
    ctx.effects.push({ type: "NOTIFY", title: "⚠ Tráfico raro en la red", text: intrusion.warning });
  }
  if (l.breachedAt === null && at >= intrusion.afterMs) {
    l.breachedAt = intrusion.afterMs;
    ctx.effects.push({ type: "NOTIFY", title: `⚠ ${g.name} ha entrado en el servidor`, text: intrusion.breach });
    addScore(ctx, `${g.name} entró en el servidor desde la red de la oficina`, intrusion.cost);
  }
  if (l.breachedAt !== null && at >= l.breachedAt + intrusion.loseAfterMs) {
    s.failReason ??= `${g.name} siguió en la red de la oficina y se llevó los datos del servidor`;
  }
}

function advanceTime(ctx: Ctx) {
  advanceStolenAccounts(ctx);
  advanceIntrusion(ctx);
  advanceBreaches(ctx);
  advanceLeak(ctx);
  advanceSms(ctx);
  advancePayments(ctx);
  advanceMfa(ctx);
  advancePrompts(ctx);
  advanceGroupChat(ctx);
  advanceScheduledMessages(ctx);
  advanceWorm(ctx);
  advanceIntruder(ctx);
  const { c, s, at } = ctx;
  for (const def of c.threats) {
    const t = s.threats[def.id];
    if (!t || t.machine === null || t.infectedAt === null || t.removed) continue;
    const sinceInfection = at - t.infectedAt;

    const symptoms = def.symptoms ?? [];
    while (t.symptomsShown < symptoms.length && symptoms[t.symptomsShown]!.afterMs <= sinceInfection) {
      const sym = symptoms[t.symptomsShown]!;
      const skip = sym.whileConnected && s.machines[t.machine]?.isolated;
      if (skip) {
        // El equipo está aislado: este síntoma ya no tiene sentido.
      } else if (sym.from) say(ctx, sym.from, sym.text, sym.sticker, sym.group);
      else ctx.effects.push({ type: "NOTIFY", title: sym.title ?? def.name, text: sym.text });
      t.symptomsShown++;
    }

    const machine = s.machines[t.machine];
    if (def.spread && !t.spread && !machine?.isolated && sinceInfection >= def.spread.afterMs) {
      t.spread = true;
      ctx.effects.push({ type: "NOTIFY", title: def.spread.title, text: def.spread.text });
      addScore(ctx, "El virus saltó a otro equipo", c.scoring.spread ?? 0);
      if (def.spread.loseReason) s.failReason ??= def.spread.loseReason;
    }

    if (def.type === "ransomware" && def.encryptAfterMs !== undefined && machine?.status === "infected" && sinceInfection >= def.encryptAfterMs) {
      machine.status = "encrypted";
      ctx.effects.push({ type: "ENCRYPTED", machine: t.machine });
      if (!s.everEncrypted) addScore(ctx, "Los archivos se cifraron", c.scoring.encrypted);
      s.everEncrypted = true;
    }
  }
}

// ---------- Acciones del jugador ----------

function applyAction(ctx: Ctx, action: GameAction) {
  const { c, s } = ctx;
  const target = action.target;
  const need = <T>(value: T | undefined, what: string): T => value ?? reject(`${what} no existe.`);
  /** Equipo sobre el que se actúa. Para tocar el de otra persona hace falta tener red. */
  const needMachine = () => {
    const machine = need(s.machines[target ?? ""], "El equipo");
    if (target !== c.playerMachine && !isPlayerOnline(c, s)) reject("Tu equipo está aislado: no llegas a los demás.");
    return machine;
  };

  switch (action.type) {
    case "TICK":
      return;

    case "OPEN_EMAIL":
    case "INSPECT_SENDER": {
      const email = need(s.emails[target ?? ""], "El correo");
      if (email.deleted) reject("El correo está borrado.");
      if (action.type === "OPEN_EMAIL") email.read = true;
      return;
    }

    case "REPORT_EMAIL": {
      const email = need(s.emails[target ?? ""], "El correo");
      if (email.reported) reject("Ya lo has reportado.");
      email.reported = true;
      return;
    }

    case "DELETE_EMAIL": {
      const email = need(s.emails[target ?? ""], "El correo");
      email.deleted = true;
      return;
    }

    case "INSPECT_LINK":
    case "CLICK_LINK":
    case "REPORT_LINK":
    case "AV_CHECK_LINK": {
      const inSms = c.sms?.find((m) => m.link?.id === target);
      if (inSms && !s.smsArrived.includes(inSms.id)) reject("El enlace no existe.");
      // Un QR de una foto del grupo solo se puede tocar cuando la foto ya ha llegado.
      const script = c.groupChat?.script ?? [];
      const inPhoto = script.findIndex((m) => scriptLinks(m).some((l) => l.id === target));
      if (inPhoto >= s.groupScriptShown) reject("El enlace no existe.");
      const link = need(
        [...c.emails.flatMap((e) => e.links ?? []), ...(inSms?.link ? [inSms.link] : []), ...(inPhoto >= 0 ? scriptLinks(script[inPhoto]!) : [])].find((l) => l.id === target),
        "El enlace",
      );
      if (action.type === "REPORT_LINK") {
        if (s.linksReported.includes(link.id)) reject("Ya lo has reportado.");
        s.linksReported.push(link.id);
      }
      if (action.type === "AV_CHECK_LINK") {
        const av = need(c.antivirus, "El antivirus");
        if (!s.linksAvChecked.includes(link.id)) s.linksAvChecked.push(link.id);
        s.avLog.push({ at: ctx.at, text: `Analizado ${new URL(link.href).hostname}: ${("av" in link && link.av) || `sin amenazas (${av.vendor})`}` });
      }
      return;
    }

    case "OPEN_SMS":
    case "REPORT_SMS":
    case "DELETE_SMS": {
      const sms = s.smsArrived.includes(target ?? "") ? s.sms[target ?? ""] : undefined;
      const message = need(sms, "El SMS");
      if (message.deleted) reject("El SMS está borrado.");
      if (action.type === "OPEN_SMS") message.read = true;
      if (action.type === "REPORT_SMS") {
        if (message.reported) reject("Ya lo has reportado.");
        message.reported = true;
      }
      if (action.type === "DELETE_SMS") message.deleted = true;
      return;
    }

    case "BLOCK_CHAT": {
      const who = need(
        c.characters.find((ch) => ch.id === target && ch.number !== undefined),
        "El número",
      );
      const blocked = s.chatsBlocked ?? reject("Aquí no hay números que bloquear.");
      if (blocked.includes(who.id)) reject("Ese número ya está bloqueado.");
      blocked.push(who.id);
      // Lo que quedaba por contestar en ese chat se cierra: ya no puede escribirte.
      for (const p of c.chatPrompts ?? []) {
        const state = s.prompts[p.id];
        if (p.thread === who.id && state && !state.done) state.expired = true;
      }
      return;
    }

    case "CHAT_REPLY": {
      const prompt = c.chatPrompts?.find((p) => p.replies.some((r) => r.id === target));
      const state = prompt ? s.prompts[prompt.id] : undefined;
      if (!prompt || !state || state.done || state.expired) reject("Esa respuesta no toca ahora.");
      const reply = prompt!.replies.find((r) => r.id === target)!;
      if (state!.replies.includes(reply.id)) reject("Eso ya lo has dicho.");
      state!.replies.push(reply.id);
      sayInPrompt(ctx, prompt!, { from: PLAYER, text: reply.text });
      for (const line of reply.lines) sayInPrompt(ctx, prompt!, line);
      if (reply.ok) state!.done = true;
      else addScore(ctx, reply.reason ?? "Respuesta equivocada", reply.cost ?? 0);
      if (!reply.ok && reply.ends) state!.expired = true;
      for (const effect of reply.effects ?? []) applyEffect(ctx, effect);
      return;
    }

    case "MFA_APPROVE":
    case "MFA_DENY": {
      const mfa = need(c.mfa, "La petición");
      if (target !== mfa.account || s.mfa.answered >= s.mfa.shown) reject("No hay ninguna petición por contestar.");
      if (s.accounts[mfa.account]!.compromisedAt !== null) reject("Ya se ha dejado entrar a alguien con esta cuenta.");
      // Una respuesta contesta todas las que estaban esperando.
      s.mfa.answered = s.mfa.shown;
      if (action.type === "MFA_DENY") s.mfa.denied++;
      else compromise(ctx, mfa.account, mfa.cost, "Aprobaste un inicio de sesión que no era de", mfa.loseAfterMs);
      return;
    }

    case "INSPECT_PROGRAM":
      need(
        c.programs?.find((p) => p.id === target),
        "El programa",
      );
      return;

    case "MARK_EVIDENCE": {
      const evidence = need(c.evidence, "El informe");
      const item = need(
        evidence.items.find((e) => e.id === target),
        "La prueba",
      );
      if (s.programDenounced) reject("La denuncia ya está enviada.");
      s.evidenceMarked = s.evidenceMarked.includes(item.id) ? s.evidenceMarked.filter((e) => e !== item.id) : [...s.evidenceMarked, item.id];
      return;
    }

    case "DENOUNCE_PROGRAM": {
      const evidence = need(c.evidence, "El informe");
      if (target !== evidence.program) reject("Ese programa no está en el informe.");
      if (s.programDenounced) reject("La denuncia ya está enviada.");
      if (evidence.requires && !conditionsHold(ctx, evidence.requires)) reject(evidence.requiresText ?? "Aún no puedes denunciarlo.");
      const marked = evidence.items.filter((e) => s.evidenceMarked.includes(e.id));
      // Una denuncia floja no dice qué pruebas fallan: solo que no basta, y cuesta.
      if (marked.filter((e) => e.valid).length < evidence.min) {
        addScore(ctx, "Denuncia sin pruebas suficientes", evidence.failCost);
        return;
      }
      for (const wrong of marked.filter((e) => !e.valid)) addScore(ctx, `Prueba falsa en la denuncia: «${wrong.text}»`, evidence.wrongCost);
      s.programDenounced = true;
      return;
    }

    case "ENABLE_PROGRAM":
    case "UNINSTALL_PROGRAM": {
      const def = need(
        c.programs?.find((p) => p.id === target),
        "El programa",
      );
      // Partidas guardadas antes de que existieran los programas: se crean al vuelo.
      s.programs ??= {};
      const program = (s.programs[def.id] ??= { active: def.active, removed: false });
      if (program.removed) reject(`${def.name} ya está desinstalado.`);
      if (action.type === "ENABLE_PROGRAM") {
        if (program.active) reject(`${def.name} ya está activo.`);
        if (!def.app) reject(`${def.disguise ?? def.name}: no se puede activar.${def.note ? ` ${def.note}.` : ""}`);
        program.active = true;
        return;
      }
      if (!def.removable) reject(`${def.name} es parte del sistema: no se puede desinstalar.`);
      if (def.uninstallRequires && !conditionsHold(ctx, def.uninstallRequires)) reject(def.uninstallRequiresText ?? `${def.name} no se deja desinstalar.`);
      program.removed = true;
      program.active = false;
      return;
    }

    case "REPORT_DATA_LEAK":
      need(s.machines[target ?? ""], "El equipo");
      if (!c.ransomNote?.leak) reject("No hay ninguna fuga de datos de la que avisar.");
      if (s.leakReported) reject("Ya has avisado de la fuga de datos.");
      s.leakReported = true;
      return;

    case "AV_SCAN": {
      const av = need(c.antivirus, "El antivirus");
      if (target !== c.playerMachine) reject("El antivirus solo analiza este equipo.");
      s.avScans++;
      s.avLog.push({ at: ctx.at, text: `Análisis completo: ${av.scan.found} amenazas eliminadas` });
      return;
    }

    case "OPEN_FILE":
    case "VIEW_FILE_PROPERTIES": {
      const file = need(
        c.files.find((f) => f.id === target),
        "El archivo",
      );
      // En cuarentena no se puede ejecutar, pero sus propiedades se pueden seguir consultando.
      if (action.type === "OPEN_FILE" && file.threat && s.threats[file.threat]?.removed) reject("El archivo está en cuarentena.");
      if (action.type === "OPEN_FILE" && !file.threat && isPlayerEncrypted(ctx)) {
        reject("No se puede abrir: el archivo está cifrado.");
      }
      return;
    }

    case "SCAN": {
      const scanned = needMachine();
      scanned.scanned = true;
      const found = Object.entries(s.threats)
        .filter(([, t]) => t.machine === target && !t.removed)
        .map(([threatId, t]) => {
          t.detected = true;
          return threatId;
        });
      if (c.worm && scanned.status === "infected") found.push(c.worm.name);
      ctx.effects.push({ type: "SCAN_RESULT", machine: target!, threats: found });
      return;
    }

    case "ISOLATE": {
      const machine = needMachine();
      if (machine.isolated) reject("El equipo ya está aislado.");
      machine.isolated = true;
      return;
    }

    case "QUARANTINE": {
      const threat = need(s.threats[target ?? ""], "La amenaza");
      if (!threat.detected || threat.removed) reject("Primero analiza el equipo para encontrar la amenaza.");
      threat.removed = true;
      const machine = threat.machine ? s.machines[threat.machine] : undefined;
      if (machine?.status === "infected") machine.status = "contained";
      return;
    }

    case "RESTORE_BACKUP": {
      const def = need(
        c.initialState.backups.find((b) => b.id === target),
        "La copia",
      );
      const backup = s.backups[def.id]!;
      const machine = s.machines[def.machine]!;
      if (backup.corrupted) reject("Esa copia ya no se puede usar.");
      if (machine.status !== "encrypted") reject("No hace falta restaurar: los archivos no están cifrados.");

      if (!backup.valid) {
        backup.corrupted = true;
        ctx.effects.push({ type: "NOTIFY", title: "Restauración fallida", text: `«${def.label}» también estaba cifrada.` });
        addScore(ctx, "Restauraste una copia infectada", c.scoring.dangerous);
        return;
      }
      const activeThreat = Object.values(s.threats).some((t) => t.machine === def.machine && !t.removed);
      if (activeThreat) {
        backup.corrupted = true;
        ctx.effects.push({
          type: "NOTIFY",
          title: "Restauración fallida",
          text: "La amenaza seguía activa y ha cifrado también la copia.",
        });
        addScore(ctx, "Restauraste sin eliminar antes la amenaza", c.scoring.dangerous);
        return;
      }
      machine.status = "recovered";
      ctx.effects.push({ type: "RECOVERED", machine: def.machine });
      return;
    }

    case "PAY_RANSOM": {
      const machine = need(s.machines[target ?? ""], "El equipo");
      if (machine.status !== "encrypted") reject("No hay ningún rescate que pagar.");
      if (s.paidRansom) reject("Ya has pagado una vez.");
      s.paidRansom = true;
      addScore(ctx, "Pagaste el rescate", c.scoring.paidRansom);
      ctx.effects.push({
        type: "NOTIFY",
        title: "Pago enviado (simulado)",
        text: "Han pasado los minutos... y los delincuentes no han enviado ninguna clave. Los archivos siguen cifrados.",
      });
      return;
    }

    case "REPORT_INCIDENT":
      need(s.machines[target ?? ""], "El equipo");
      markReported(ctx);
      return;

    case "CLEAN_MACHINE": {
      const machine = needMachine();
      if (!c.worm || !machine.scanned) reject("Primero analiza el equipo.");
      if (machine.status !== "infected") reject("Ese equipo está limpio.");
      machine.status = "contained";
      return;
    }

    case "PATCH_MACHINE": {
      const machine = needMachine();
      if (machine.patched) reject("Ese equipo ya está actualizado.");
      if (machine.status === "infected") reject("Algo bloquea la actualización. Analiza y limpia antes el equipo.");
      machine.patched = true;
      return;
    }

    case "RECONNECT": {
      const machine = needMachine();
      if (!machine.isolated) reject("El equipo ya está conectado.");
      if (machine.status === "infected" || Object.values(s.threats).some((t) => t.machine === target && !t.removed)) reject("Hay una amenaza activa. Elimínala antes de conectar el equipo.");
      machine.isolated = false;
      return;
    }

    case "NET_SCAN":
      need(c.network, "La red");
      if (!isPlayerOnline(c, s)) reject("Este equipo está aislado de la red.");
      s.networkScanned = true;
      return;

    case "PING":
      need(s.deviceIps[target ?? ""], "El aparato");
      if (!isPlayerOnline(c, s)) reject("Este equipo está aislado de la red.");
      return;

    case "SET_IP": {
      const device = need(
        c.network?.devices.find((d) => d.id === target),
        "El aparato",
      );
      const ip = need(action.value, "La dirección");
      if (!isPlayerOnline(c, s)) reject("Este equipo está aislado de la red.");
      if (!s.networkScanned) reject("Primero analiza la red.");
      if (!device.ipRange) reject(`${device.name}: no tienes permiso para cambiar su dirección.`);
      if (s.deviceIps[device.id] === ip) reject("Ya tiene esa dirección.");
      s.deviceIps[device.id] = ip;
      ctx.effects.push({ type: "NOTIFY", title: device.name, text: `Nueva dirección: ${ip}` });
      return;
    }

    case "BLOCK_ACCOUNT": {
      const account = need(s.accounts[target ?? ""], "La cuenta");
      if (account.status === "blocked") reject("Esa cuenta ya está bloqueada.");
      account.status = "blocked";
      account.firstBlockedAt ??= ctx.at;
      return;
    }

    case "SECURE_ACCOUNT": {
      const account = need(s.accounts[target ?? ""], "La cuenta");
      if (account.status !== "blocked") reject("Primero bloquéala: quien esté dentro seguiría con la sesión abierta.");
      account.status = "secured";
      // Proteger pone una contraseña nueva y la verificación en dos pasos.
      if (!s.passwordsReset.includes(target!)) s.passwordsReset.push(target!);
      if (!s.mfaOn.includes(target!)) s.mfaOn.push(target!);
      return;
    }

    case "FORCE_PASSWORD_RESET":
    case "ENABLE_MFA": {
      const account = need(s.accounts[target ?? ""], "La cuenta");
      const def = c.access!.accounts.find((a) => a.id === target)!;
      if (def.kind === "fake") reject("Esa cuenta no es de nadie de la empresa: no tiene sentido protegerla.");
      if (account.status === "blocked") reject("Está bloqueada: «Proteger y devolver» ya le pone contraseña nueva y verificación.");
      if (action.type === "FORCE_PASSWORD_RESET") {
        if (s.passwordsReset.includes(def.id)) reject("Ya se ha cambiado la contraseña.");
        // Cambiar la contraseña no echa a quien ya tiene la sesión abierta.
        if (account.status === "active" && isAccountStolen(s, def)) reject(`Alguien tiene abierta una sesión con la cuenta de ${def.name}: cambiar la contraseña no le echa. Bloquéala primero.`);
        s.passwordsReset.push(def.id);
        return;
      }
      if (def.mfa === undefined) reject("Esta cuenta no admite verificación en dos pasos.");
      if (s.mfaOn.includes(def.id)) reject("Ya tiene la verificación en dos pasos.");
      s.mfaOn.push(def.id);
      return;
    }

    case "BLOCK_ADDRESS":
    case "UNBLOCK_ADDRESS": {
      const siem = need(c.siem, "El cortafuegos");
      const address = need(
        siem.addresses.find((a) => a.id === target),
        "La dirección",
      );
      const blocked = isAddressBlocked(s, address.id);
      if (action.type === "UNBLOCK_ADDRESS") {
        if (!blocked) reject("Esa dirección no está bloqueada.");
        delete s.addressesBlocked[address.id];
        return;
      }
      if (blocked) reject("Esa dirección ya está bloqueada.");
      s.addressesBlocked[address.id] = ctx.at;
      if (!address.malicious) addScore(ctx, `Bloqueaste una dirección legítima: ${address.owner}`, address.cost);
      return;
    }

    case "UNLOCK_ACCOUNT": {
      const siem = need(c.siem, "El visor");
      need(
        siem.lockouts?.find((l) => l.account === target),
        "El bloqueo",
      );
      const lock = accountLock(c, s, target!) ?? reject("Esa cuenta no está bloqueada.");
      if (lock.renewing) {
        const ip = siem.addresses.find((a) => a.id === siem.spray!.address)!.ip;
        reject(`${ip} sigue probando contraseñas con esta cuenta: se volvería a bloquear en segundos. Bloquea antes esa IP en el cortafuegos.`);
      }
      s.accountsUnlocked = { ...s.accountsUnlocked, [target!]: ctx.at };
      return;
    }

    case "TIMELINE_CHECK": {
      const tl = need(c.timeline, "La línea de tiempo");
      const t = s.timeline ?? reject("La línea de tiempo no está.");
      if (t.solved) reject("Ya está resuelta.");
      const left = unplacedCards(c, s).length;
      if (left > 0) reject(`Te ${left === 1 ? "queda 1 tarjeta" : `quedan ${left} tarjetas`} sin colocar: ponla en la línea o descártala.`);
      const wrong = timelineMistakes(c, s);
      if (wrong > 0) {
        addScore(ctx, "Comprobaste una línea de tiempo que no cuadraba", tl.checkCost);
        ctx.effects.push({ type: "NOTIFY", title: "La cronología no cuadra", text: `${wrong === 1 ? "Hay 1 tarjeta" : `Hay ${wrong} tarjetas`} fuera de sitio. Mira las horas en el registro.` });
        return;
      }
      t.solved = true;
      ctx.effects.push({ type: "NOTIFY", title: "🕵 Cronología resuelta", text: tl.solvedText });
      return;
    }

    case "TIMELINE_ADD":
    case "TIMELINE_DISCARD":
    case "TIMELINE_REMOVE":
    case "TIMELINE_UP":
    case "TIMELINE_DOWN": {
      const tl = need(c.timeline, "La línea de tiempo");
      const t = s.timeline ?? reject("La línea de tiempo no está.");
      const card = need(
        tl.cards.find((x) => x.id === target),
        "La tarjeta",
      );
      if (t.solved) reject("La línea ya está resuelta: no hace falta tocarla.");
      const at = t.order.indexOf(card.id);
      const without = () => {
        t.order = t.order.filter((x) => x !== card.id);
        t.discarded = t.discarded.filter((x) => x !== card.id);
      };
      if (action.type === "TIMELINE_ADD") {
        if (at >= 0) reject("Ya está en la línea.");
        without();
        t.order.push(card.id);
      } else if (action.type === "TIMELINE_DISCARD") {
        if (t.discarded.includes(card.id)) reject("Ya está descartada.");
        without();
        t.discarded.push(card.id);
      } else if (action.type === "TIMELINE_REMOVE") {
        if (at < 0 && !t.discarded.includes(card.id)) reject("Esa tarjeta aún no está colocada.");
        without();
      } else {
        if (at < 0) reject("Esa tarjeta no está en la línea.");
        const to = action.type === "TIMELINE_UP" ? at - 1 : at + 1;
        if (to < 0 || to >= t.order.length) reject(action.type === "TIMELINE_UP" ? "Ya es la primera." : "Ya es la última.");
        [t.order[at], t.order[to]] = [t.order[to]!, t.order[at]!];
      }
      return;
    }

    case "INSPECT_DEVICE":
    case "MOVE_TO_GUEST":
    case "MOVE_TO_OFFICE":
    case "CHANGE_DEVICE_PASSWORD":
    case "UPDATE_DEVICE": {
      const lan = need(c.lan, "El mapa de red");
      const l = s.lan ?? reject("El mapa de red no está.");
      const g = need(
        lan.gadgets.find((x) => x.id === target),
        "El aparato",
      );
      switch (action.type) {
        case "INSPECT_DEVICE":
          if (!l.inspected.includes(g.id)) l.inspected.push(g.id);
          return;
        case "MOVE_TO_GUEST":
        case "MOVE_TO_OFFICE": {
          if (g.kind === "router") reject("El router es el que crea las dos redes: no se puede mover.");
          const to = action.type === "MOVE_TO_GUEST" ? "guest" : "office";
          if (gadgetZone(s, g) === to) reject(to === "guest" ? "Ya está en la red de invitados." : "Ya está en la red de la oficina.");
          l.zones[g.id] = to;
          if (to === "guest" && g.guestCost) addScore(ctx, `Pasaste a invitados un aparato que necesita la oficina: ${g.name}`, g.guestCost);
          return;
        }
        case "CHANGE_DEVICE_PASSWORD":
          if (!hasDefaultPassword(s, g)) reject(g.defaultPassword ? "Ya tiene una contraseña nueva." : "Ya tiene una contraseña propia, no la de fábrica.");
          l.passwords.push(g.id);
          return;
        default:
          if (!isOutdated(s, g)) reject("Ya tiene la última versión.");
          l.updated.push(g.id);
          return;
      }
    }

    case "INSPECT_NETWORK":
    case "WIFI_CONNECT":
    case "WIFI_DISCONNECT":
    case "REPORT_NETWORK":
    case "PORTAL_LOGIN":
    case "VPN_ON":
    case "VPN_OFF": {
      const wifi = need(c.wifi, "El wifi");
      const w = s.wifi ?? reject("El wifi no está.");
      if (action.type === "WIFI_DISCONNECT") {
        if (!w.on) reject("No estás conectado a ninguna red.");
        w.on = null;
        w.vpn = false;
        return;
      }
      if (action.type === "VPN_ON" || action.type === "VPN_OFF") {
        if (action.type === "VPN_OFF") {
          if (!w.vpn) reject("La VPN ya está apagada.");
          w.vpn = false;
          return;
        }
        if (w.vpn) reject("La VPN ya está activa.");
        if (!w.on) reject("Sin conexión a Internet la VPN no puede conectar. Conéctate antes a una red.");
        if (portalPending(c, s)) reject("La VPN no conecta: esta red no deja salir a Internet hasta que inicies sesión en su página.");
        w.vpn = true;
        return;
      }
      const net = need(
        wifi.networks.find((n) => n.id === target),
        "La red",
      );
      if (action.type === "INSPECT_NETWORK") {
        if (!w.inspected.includes(net.id)) w.inspected.push(net.id);
        return;
      }
      if (action.type === "REPORT_NETWORK") {
        if (w.reported.includes(net.id)) reject("Ya has avisado de esa red.");
        w.reported.push(net.id);
        if (net.legit) addScore(ctx, `Avisaste de que «${net.ssid}» era falsa, y era la buena`, wifi.reportCost);
        return;
      }
      if (action.type === "PORTAL_LOGIN") {
        const portal = net.portal ?? reject("Esa red no pide iniciar sesión.");
        if (w.on !== net.id) reject("No estás conectado a esa red.");
        if (w.portalLogins.includes(net.id)) reject("Ya has iniciado sesión.");
        w.portalLogins.push(net.id);
        compromise(ctx, portal.account, portal.cost, "Diste en una wifi falsa la contraseña de", portal.loseAfterMs);
        return;
      }
      // WIFI_CONNECT
      if (w.on === net.id) reject("Ya estás conectado a esa red.");
      if (net.noKey) reject(`No tienes la clave de «${net.ssid}»: no es del bar.`);
      w.on = net.id;
      // Al cambiar de red, la VPN se corta y hay que volver a activarla.
      w.vpn = false;
      if (!w.joined.includes(net.id)) {
        w.joined.push(net.id);
        if (net.cost) addScore(ctx, `Te conectaste a una red falsa: «${net.ssid}»`, net.cost);
      }
      return;
    }

    case "FLAG_EVENT": {
      const siem = need(c.siem, "El visor");
      const event = need(
        siem.events.find((e) => e.id === target),
        "El evento",
      );
      if (event.atMs > s.elapsedMs) reject("El evento no existe.");
      if (s.eventsFlagged.includes(event.id)) reject("Ya está marcado.");
      s.eventsFlagged.push(event.id);
      if (!event.suspicious) addScore(ctx, `Marcaste como sospechoso un evento normal: «${event.detail}»`, siem.flagCost);
      return;
    }

    case "CLOSE_TICKET": {
      const def = need(
        c.tickets?.find((t) => t.id === target),
        "El ticket",
      );
      const ticket = s.tickets[def.id] ?? reject("El ticket no existe.");
      if (ticket.closed) reject("Ese ticket ya está cerrado.");
      if (def.replies) reject("Este ticket pide una respuesta: elígela.");
      if (!conditionsHold(ctx, def.doneWhen!)) reject(def.pending!);
      ticket.closed = true;
      return;
    }

    case "TICKET_REPLY": {
      const def = c.tickets?.find((t) => t.replies?.some((r) => r.id === target));
      const ticket = def ? s.tickets[def.id] : undefined;
      if (!def || !ticket || ticket.closed) reject("Esa respuesta no toca ahora.");
      const reply = def!.replies!.find((r) => r.id === target)!;
      if (ticket!.replies.includes(reply.id)) reject("Eso ya lo has contestado.");
      ticket!.replies.push(reply.id);
      if (reply.ok) ticket!.closed = true;
      else addScore(ctx, reply.reason ?? "Respuesta equivocada a un ticket", reply.cost ?? 0);
      for (const effect of reply.effects ?? []) applyEffect(ctx, effect);
      return;
    }

    case "APPROVE_PAYMENT":
    case "REJECT_PAYMENT": {
      const payment = need(
        c.payments?.find((p) => p.id === target),
        "El pago",
      );
      const status = s.payments[payment.id]!;
      const approve = action.type === "APPROVE_PAYMENT";
      if (!s.paymentsArrived.includes(payment.id)) reject("El pago no existe.");
      if (status === "approved" || status === "stopped") reject("Ese pago ya se envió. Si fue un error, llama al banco cuanto antes.");
      if (!approve && status === "rejected") reject("Ese pago ya está rechazado.");
      s.payments[payment.id] = approve ? "approved" : "rejected";
      if (approve && payment.fraud) {
        s.everScammed = true;
        addScore(ctx, `Pagaste a un estafador: ${payment.to}`, payment.cost);
      }
      if (!approve && !payment.fraud) addScore(ctx, `Rechazaste un pago auténtico: ${payment.to}`, payment.cost);
      return;
    }

    case "CALL": {
      const contact = need(
        c.contacts?.find((p) => p.id === target),
        "El contacto",
      );
      if (s.call) reject("Ya estás en una llamada.");
      const entry = contact.calls.find((e) => conditionsHold(ctx, e.when ?? [])) ?? reject("Comunica. Prueba más tarde.");
      s.call = { id: entry.call, step: 0, incoming: false, replies: [] };
      return;
    }

    case "REPLY": {
      const call = s.call ?? reject("No estás en ninguna llamada.");
      const reply = pendingReplies(c, call).find((r) => r.id === target) ?? reject("Esa respuesta no toca ahora.");
      if (call.replies.includes(reply.id)) reject("Eso ya lo has dicho.");
      call.replies.push(reply.id);
      if (reply.ok) call.step++;
      else addScore(ctx, reply.reason ?? "Le seguiste el juego al estafador", reply.cost ?? 0);
      return;
    }

    case "HANG_UP": {
      const call = s.call ?? reject("No estás en ninguna llamada.");
      if (call.id !== target) reject("No estás en esa llamada.");
      if (pendingReplies(c, call).length > 0) reject("Todavía tienes que contestar.");
      s.call = null;
      if (!s.callsDone.includes(call.id)) s.callsDone.push(call.id);
      return;
    }

    case "USE_HINT": {
      const index = c.hints.findIndex((h, i) => !s.hintsUsed.includes(i) && conditionsHold(ctx, h.when ?? []));
      if (index === -1) reject(`${c.characters[0]!.name.split(" ")[0]} no tiene más pistas ahora mismo.`);
      s.hintsUsed.push(index);
      addScore(ctx, "Pediste una pista", c.scoring.hint);
      say(ctx, c.characters[0]!.id, c.hints[index]!.text, undefined, inGroup(c));
      return;
    }

    case "FINISH":
      return;
  }
}

// ---------- Reglas del caso ----------

function applyRules(ctx: Ctx, action: GameAction["type"], target: string) {
  ctx.c.rules.forEach((rule, index) => {
    if (rule.when.action !== action || rule.when.target !== target) return;
    if (!rule.repeat && ctx.s.firedRules.includes(index)) return;
    ctx.s.firedRules.push(index);

    const holds = conditionsHold(ctx, rule.if ?? []);
    const effects = holds ? rule.then : (rule.else ?? []);
    if (holds && rule.dangerous) addScore(ctx, rule.reason ?? "Acción peligrosa", ctx.c.scoring.dangerous);
    for (const effect of effects) applyEffect(ctx, effect);
  });
}

function conditionsHold(ctx: Ctx, conditions: Condition[]): boolean {
  const { s } = ctx;
  return conditions.every((cond) => {
    switch (cond.type) {
      case "machineStatus":
        return cond.in.includes(s.machines[cond.machine]!.status);
      case "machineIsolated":
        return s.machines[cond.machine]!.isolated === cond.value;
      case "machinePatched":
        return s.machines[cond.machine]!.patched === cond.value;
      case "threatRemoved":
        return s.threats[cond.threat]!.removed === cond.value;
      case "objectiveDone":
        return s.objectivesDone.includes(cond.objective) === cond.value;
      case "incidentReported":
        return s.incidentReported === cond.value;
      case "accountStatus":
        return cond.in.includes(s.accounts[cond.account]!.status);
      case "paymentStatus":
        return cond.in.includes(s.payments[cond.payment]!);
      case "callDone":
        return s.callsDone.includes(cond.call) === cond.value;
      case "deviceIp":
        return cond.in.includes(ipStatus(ctx.c, s, cond.device));
      case "smsReported":
        return s.sms[cond.sms]!.reported === cond.value;
      case "promptDone":
        return (s.prompts[cond.prompt]?.done ?? false) === cond.value;
      case "avScanned":
        return s.avScans > 0 === cond.value;
      case "linkReported":
        return s.linksReported.includes(cond.link) === cond.value;
      case "linkAvChecked":
        return s.linksAvChecked.includes(cond.link) === cond.value;
      case "accountCompromised":
        return (s.accounts[cond.account]!.compromisedAt !== null) === cond.value;
      case "mfaPushes":
        return s.mfa.shown >= cond.min;
      case "mfaDenied":
        return s.mfa.denied > 0 === cond.value;
      case "paymentArrived":
        return s.paymentsArrived.includes(cond.payment) === cond.value;
      case "programDenounced":
        return s.programDenounced === cond.value;
      case "programActive":
        return programState(ctx, cond.program).active === cond.value;
      case "programRemoved":
        return programState(ctx, cond.program).removed === cond.value;
      case "leakReported":
        return (s.leakReported ?? false) === cond.value;
      case "ticketArrived":
        return (s.tickets[cond.ticket] !== undefined) === cond.value;
      case "ticketClosed":
        return (s.tickets[cond.ticket]?.closed ?? false) === cond.value;
      case "addressBlocked":
        return isAddressBlocked(s, cond.address) === cond.value;
      case "passwordReset":
        return s.passwordsReset.includes(cond.account) === cond.value;
      case "mfaEnabled":
        return hasMfa(s, cond.account) === cond.value;
      case "weakPasswordsLeft":
        return weakAccounts(ctx.c, s).length > 0 === cond.value;
      case "mfaMissing":
        return accountsWithoutMfa(ctx.c, s).length > 0 === cond.value;
      case "eventFlagged":
        return s.eventsFlagged.includes(cond.event) === cond.value;
      case "accountLocked":
        return (accountLock(ctx.c, s, cond.account) !== undefined) === cond.value;
      case "lockedAccountsLeft":
        return lockedAccounts(ctx.c, s).length > 0 === cond.value;
      case "deviceInGuest": {
        const g = ctx.c.lan?.gadgets.find((x) => x.id === cond.gadget);
        return (!!g && gadgetZone(s, g) === "guest") === cond.value;
      }
      case "devicePasswordChanged": {
        const g = ctx.c.lan?.gadgets.find((x) => x.id === cond.gadget);
        return (!!g && !hasDefaultPassword(s, g)) === cond.value;
      }
      case "deviceUpdated": {
        const g = ctx.c.lan?.gadgets.find((x) => x.id === cond.gadget);
        return (!!g && !isOutdated(s, g)) === cond.value;
      }
      case "deviceInspected":
        return (s.lan?.inspected.includes(cond.gadget) ?? false) === cond.value;
      case "defaultPasswordsLeft":
        return gadgetsWithDefaultPassword(ctx.c, s).length > 0 === cond.value;
      case "outdatedDevicesLeft":
        return outdatedGadgets(ctx.c, s).length > 0 === cond.value;
      case "iotInOfficeLeft":
        return iotInOffice(ctx.c, s).length > 0 === cond.value;
      case "timelineSolved":
        return (s.timeline?.solved ?? false) === cond.value;
      case "chatBlocked":
        return (s.chatsBlocked ?? []).includes(cond.thread) === cond.value;
      case "promptArrived":
        return (s.prompts[cond.prompt] !== undefined) === cond.value;
      case "wifiConnected":
        return (wifiState(s).on === cond.network) === cond.value;
      case "vpnOn":
        return wifiState(s).vpn === cond.value;
      case "networkReported":
        return wifiState(s).reported.includes(cond.network) === cond.value;
    }
  });
}

/** Estado de un programa; en partidas guardadas antes de que existiera, el de partida. */
function programState(ctx: Ctx, id: string) {
  return ctx.s.programs?.[id] ?? { active: ctx.c.programs?.find((p) => p.id === id)?.active ?? false, removed: false };
}

function applyEffect(ctx: Ctx, effect: Effect) {
  const { s } = ctx;
  switch (effect.effect) {
    case "INFECT": {
      const threat = s.threats[effect.threat]!;
      const machine = s.machines[effect.machine]!;
      if (threat.machine !== null || machine.status !== "clean") return;
      Object.assign(threat, { machine: effect.machine, infectedAt: ctx.at });
      machine.status = "infected";
      s.everInfected = true;
      ctx.effects.push({ type: "INFECTED", machine: effect.machine });
      return;
    }
    case "COMPLETE_OBJECTIVE":
      if (!s.objectivesDone.includes(effect.objective)) s.objectivesDone.push(effect.objective);
      return;
    case "MARK_REPORTED":
      markReported(ctx);
      return;
    case "STOP_PAYMENTS":
      for (const p of ctx.c.payments ?? []) if (p.fraud && s.payments[p.id] === "approved") s.payments[p.id] = "stopped";
      return;
    case "NOTIFY":
      ctx.effects.push({ type: "NOTIFY", title: effect.title, text: effect.text });
      return;
    case "MESSAGE":
      if (effect.delayMs) {
        // Llegará más tarde: se guarda tal cual y lo entrega advanceScheduledMessages.
        (s.scheduledMessages ??= []).push({
          due: ctx.at + effect.delayMs,
          from: effect.from,
          text: effect.text,
          ...(effect.sticker ? { sticker: effect.sticker } : {}),
          ...(effect.group ? { group: true as const } : {}),
          ...(effect.thread ? { thread: effect.thread } : {}),
          ...(effect.photo ? { photo: effect.photo.image } : {}),
          ...(effect.voice ? { voice: effect.voice } : {}),
        });
        return;
      }
      say(ctx, effect.from, effect.text, effect.sticker, effect.group, { photo: effect.photo?.image, thread: effect.thread, voice: effect.voice });
      return;
    case "LOSE":
      s.failReason ??= effect.reason;
      return;
    case "AV_LOG":
      s.avLog.push({ at: ctx.at, text: effect.text });
      return;
    case "COMPROMISE_ACCOUNT":
      compromise(ctx, effect.account, effect.cost, undefined, effect.loseAfterMs);
      return;
  }
}

/** Alguien da la contraseña de una cuenta (o deja entrar al intruso): desde ahora cuenta como robada. */
function compromise(ctx: Ctx, accountId: string, cost: number, reason = "Dieron la contraseña de", loseAfterMs?: number) {
  const account = ctx.s.accounts[accountId]!;
  if (account.compromisedAt !== null) return;
  account.compromisedAt = ctx.at;
  if (loseAfterMs !== undefined) account.loseAt = ctx.at + loseAfterMs;
  // Si ya estaba protegida, la contraseña nueva vuelve a estar en peligro.
  if (account.status === "secured") account.status = "active";
  const name = ctx.c.access?.accounts.find((a) => a.id === accountId)?.name ?? accountId;
  addScore(ctx, `${reason} ${name}`, cost);
}

// ---------- Señales detectadas ----------

function findSignals(ctx: Ctx, action: GameAction["type"], target: string) {
  for (const signal of ctx.c.signals) {
    if (signal.foundBy.action === action && signal.foundBy.target === target && !ctx.s.signalsFound.includes(signal.id)) {
      ctx.s.signalsFound.push(signal.id);
    }
  }
}

// ---------- Fin de la partida ----------

function checkEnd(ctx: Ctx, finishRequested: boolean) {
  const { c, s } = ctx;

  for (const o of c.objectives) {
    if (!o.doneWhen) continue;
    s.objectivesDone = s.objectivesDone.filter((done) => done !== o.id);
    if (conditionsHold(ctx, o.doneWhen)) s.objectivesDone.push(o.id);
  }

  // Un equipo cifrado sin ninguna copia válida se da por perdido.
  for (const [machineId, machine] of Object.entries(s.machines)) {
    if (machine.status !== "encrypted") continue;
    const usable = c.initialState.backups.some((b) => b.machine === machineId && s.backups[b.id]!.valid && !s.backups[b.id]!.corrupted);
    if (!usable) machine.status = "lost";
  }

  for (const o of c.objectives) {
    if (o.showWhen && !s.objectivesShown.includes(o.id) && conditionsHold(ctx, o.showWhen)) s.objectivesShown.push(o.id);
    if (o.hideWhen && !s.objectivesHidden.includes(o.id) && conditionsHold(ctx, o.hideWhen)) s.objectivesHidden.push(o.id);
  }

  const anyLost = s.failReason !== null || Object.values(s.machines).some((m) => m.status === "lost");
  const objectivesDone = visibleObjectives(c, s)
    .filter((o) => o.required)
    .every((o) => s.objectivesDone.includes(o.id));
  // Los objetivos están pensados para cubrirlo todo; esto es una red de seguridad por si alguno se queda corto.
  const issues = safetyIssues(c, s);

  let outcome: "won" | "lost" | null = null;
  if (anyLost) outcome = "lost";
  else if (issues.length === 0 && objectivesDone) outcome = "won";
  else if (finishRequested) outcome = "lost";
  if (!outcome) {
    if (objectivesDone) explainSafety(ctx, issues);
    // Mientras se juega, el chat explica el primer paso que falta: si alguien se salta uno, se lo recuerda.
    guideNext(ctx);
    openPrompts(ctx);
    openTickets(ctx);
    ringIncoming(ctx);
    return;
  }

  if (outcome === "won" && !s.everInfected) addScore(ctx, "Caso resuelto sin infección", c.scoring.clean);
  s.status = outcome;
  ctx.effects.push({ type: "CASE_ENDED", outcome });
}

/** Abre las preguntas del chat a las que ya les toca. */
function openPrompts(ctx: Ctx) {
  const { c, s, at } = ctx;
  for (const p of c.chatPrompts ?? []) {
    if (s.prompts[p.id] || at < (p.afterMs ?? 0) || !conditionsHold(ctx, p.when ?? [])) continue;
    // Un número bloqueado ya no puede escribir: su pregunta llega cerrada y sin mensajes.
    const blocked = p.thread !== undefined && (s.chatsBlocked ?? []).includes(p.thread);
    s.prompts[p.id] = { openedAt: at, replies: [], done: false, expired: blocked };
    if (blocked) continue;
    for (const line of p.lines) sayInPrompt(ctx, p, line);
  }
}

/** Llegan los tickets a los que ya les toca. Los que ya estaban al empezar no avisan. */
function openTickets(ctx: Ctx) {
  const { c, s, at } = ctx;
  for (const t of c.tickets ?? []) {
    if (s.tickets[t.id] || at < (t.afterMs ?? 0)) continue;
    s.tickets[t.id] = { openedAt: at, closed: false, replies: [] };
    if (t.afterMs !== undefined) {
      const name = c.characters.find((ch) => ch.id === t.from)?.name ?? t.from;
      ctx.effects.push({ type: "NOTIFY", title: `🎫 Ticket nuevo · ${name}`, text: t.subject });
    }
  }
}

/** Hace sonar el teléfono si a alguien le toca llamar. */
function ringIncoming(ctx: Ctx) {
  const { c, s, at } = ctx;
  if (s.call) return;
  const next = c.calls?.find((call) => call.incoming && !s.callsDone.includes(call.id) && at >= (call.incoming.afterMs ?? 0) && conditionsHold(ctx, call.incoming.when));
  if (!next) return;
  s.call = { id: next.id, step: 0, incoming: true, replies: [] };
  ctx.effects.push({ type: "CALL_IN", call: next.id });
}

// ---------- Utilidades ----------

function addScore(ctx: Ctx, reason: string, delta: number) {
  if (delta !== 0) ctx.s.scoreLog.push({ reason, delta, at: ctx.at });
}

/**
 * Explica por el chat el primer objetivo que falta, una sola vez.
 * Un objetivo opcional se da por saltado si ya se ha hecho alguno de los siguientes.
 */
function guideNext(ctx: Ctx) {
  const { c, s } = ctx;
  const done = (id: string) => s.objectivesDone.includes(id);
  const objectives = visibleObjectives(c, s);
  const next = objectives.find((o, i) => !done(o.id) && (o.required || !objectives.slice(i + 1).some((later) => done(later.id))));
  if (!next?.guide || s.objectivesGuided.includes(next.id)) return;
  s.objectivesGuided.push(next.id);
  say(ctx, next.guide.from, next.guide.text, undefined, inGroup(c));
}

/** Todo marcado pero algo no está a salvo: el jefe dice qué, una vez por cada situación distinta. */
function explainSafety(ctx: Ctx, issues: string[]) {
  const key = issues.join("|");
  if (issues.length === 0 || ctx.s.safetyNotice === key) return;
  ctx.s.safetyNotice = key;
  say(ctx, ctx.c.characters[0]!.id, `¡Casi lo tienes! Pero aún falta algo: ${joinIssues(issues)}.`, undefined, inGroup(ctx.c));
}

/** Objetivos que se ven: los normales y los de `showWhen` que ya han aparecido, salvo los que ya han desaparecido. */
export function visibleObjectives(c: CaseData, s: GameState) {
  // `?? []`: una partida guardada antes de que existiera `hideWhen` no trae la lista.
  const hidden = s.objectivesHidden ?? [];
  return c.objectives.filter((o) => (!o.showWhen || s.objectivesShown.includes(o.id)) && !hidden.includes(o.id));
}

/** En los casos que transcurren en el grupo, las guías, pistas y avisos del jefe también van al grupo. */
function inGroup(c: CaseData) {
  return c.briefingStyle === "group";
}

function say(ctx: Ctx, from: string, text: string, sticker?: StickerId, group = false, extra: { photo?: PhotoId | undefined; thread?: string | undefined; voice?: VoiceId | undefined } = {}) {
  const { photo, thread, voice } = extra;
  if (thread && (ctx.s.chatsBlocked ?? []).includes(thread)) return;
  const message = {
    from,
    text,
    ...(sticker ? { sticker } : {}),
    ...(group ? { group: true as const } : {}),
    ...(photo ? { photo } : {}),
    ...(thread ? { thread } : {}),
    ...(voice ? { voice } : {}),
  };
  ctx.s.messages.push({ ...message, at: ctx.at });
  ctx.effects.push({ type: "MESSAGE", ...message });
}

/** Lo que se dice en una pregunta del chat va a su conversación: el grupo, el jefe o un número desconocido. */
function sayInPrompt(ctx: Ctx, p: NonNullable<CaseData["chatPrompts"]>[number], line: { from: string; text: string; sticker?: StickerId | undefined; voice?: VoiceId | undefined }) {
  say(ctx, line.from, line.text, line.sticker, p.group, { thread: p.thread, voice: line.voice });
}

function markReported(ctx: Ctx) {
  if (ctx.s.incidentReported) return;
  ctx.s.incidentReported = true;
  addScore(ctx, "Avisaste del incidente", ctx.c.scoring.reported);
}

function isPlayerEncrypted(ctx: Ctx): boolean {
  const status = ctx.s.machines[ctx.c.playerMachine]?.status;
  return status === "encrypted" || status === "lost";
}
