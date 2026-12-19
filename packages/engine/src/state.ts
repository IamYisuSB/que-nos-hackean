import type { AccountStatus, CaseData, MachineStatus, PaymentStatus, PhotoId, StickerId, VoiceId } from "@hle/shared";

export interface MachineState {
  status: MachineStatus;
  isolated: boolean;
  patched: boolean;
  /** Ya se ha analizado: a partir de ahí se sabe si está infectado. */
  scanned: boolean;
}

export interface ThreatState {
  /** Equipo infectado, o null si la amenaza todavía no ha entrado. */
  machine: string | null;
  infectedAt: number | null;
  /** El análisis la ha encontrado. */
  detected: boolean;
  /** Está en cuarentena. */
  removed: boolean;
  /** Cuántos síntomas se han mostrado ya. */
  symptomsShown: number;
  /** Ha saltado a otro equipo. */
  spread: boolean;
}

export interface ScoreEntry {
  reason: string;
  delta: number;
  at: number;
}

export interface ChatMessage {
  from: string;
  text: string;
  at: number;
  sticker?: StickerId;
  /** Va al grupo de la oficina, no al chat con el jefe. */
  group?: true;
  /** Foto adjunta. */
  photo?: PhotoId;
  /** Va al chat con un número desconocido (el id de ese personaje). */
  thread?: string;
  /** Nota de voz; `text` es su transcripción. */
  voice?: VoiceId;
}

/** Llamada en curso. */
export interface CallState {
  id: string;
  /** Paso de la conversación. Si ya no quedan, solo falta colgar. */
  step: number;
  /** Ha entrado sola: primero suena. */
  incoming: boolean;
  /** Respuestas elegidas, en orden. */
  replies: string[];
}

/** Pregunta del chat que ya ha aparecido. */
export interface PromptState {
  openedAt: number;
  /** Respuestas elegidas, en orden. */
  replies: string[];
  /** Se ha contestado bien. */
  done: boolean;
  /** Se acabó el tiempo sin contestar bien. */
  expired: boolean;
  /** Ya insistieron una vez (`nudge`). */
  nudged?: boolean;
}

export type GameStatus = "playing" | "won" | "lost";

export interface GameState {
  status: GameStatus;
  elapsedMs: number;
  machines: Record<string, MachineState>;
  threats: Record<string, ThreatState>;
  backups: Record<string, { valid: boolean; corrupted: boolean }>;
  emails: Record<string, { read: boolean; reported: boolean; deleted: boolean }>;
  sms: Record<string, { read: boolean; reported: boolean; deleted: boolean }>;
  /** Enlaces y QR reportados como trampa, y los que se han pasado por el antivirus. */
  linksReported: string[];
  linksAvChecked: string[];
  /** SMS que ya han llegado. */
  smsArrived: string[];
  prompts: Record<string, PromptState>;
  /** Análisis hechos con el antivirus del caso, y lo que ha ido apuntando en su historial. */
  avScans: number;
  avLog: { at: number; text: string }[];
  /** Por qué se ha perdido, si ha sido por un efecto LOSE. */
  failReason: string | null;
  objectivesDone: string[];
  /** Objetivos cuya indicación ya ha llegado al chat. */
  objectivesGuided: string[];
  /** Objetivos con `showWhen` que ya han aparecido. */
  objectivesShown: string[];
  /** Objetivos con `hideWhen` que ya han desaparecido. */
  objectivesHidden: string[];
  /** Último aviso de «falta dejarlo todo a salvo», para no repetirlo. */
  safetyNotice: string | null;
  /** `compromisedAt`: cuándo alguien dio la contraseña (null si nadie la ha dado). */
  /** `loseAt`: si a esa hora la cuenta robada sigue abierta, el intruso se lleva los datos y se pierde. */
  accounts: Record<string, { status: AccountStatus; firstBlockedAt: number | null; compromisedAt: number | null; loseAt: number | null }>;
  payments: Record<string, PaymentStatus>;
  /** Pagos que ya han llegado al banco. */
  paymentsArrived: string[];
  /** Peticiones de «¿Eres tú?»: cuántas han llegado, cuántas se han contestado y cuántas veces se ha dicho «No». */
  mfa: { shown: number; answered: number; denied: number };
  /** Pruebas marcadas en el informe para denunciar el programa sospechoso. */
  evidenceMarked: string[];
  /** El programa sospechoso ya se ha denunciado: se ha quitado el disfraz. */
  programDenounced: boolean;
  /** Programas instalados: si están activos y si se han desinstalado. */
  programs: Record<string, { active: boolean; removed: boolean }>;
  /** Se ha avisado de la fuga de datos (doble extorsión). */
  leakReported: boolean;
  /** Se ha enviado dinero a un estafador en algún momento. */
  everScammed: boolean;
  call: CallState | null;
  /** Llamadas terminadas. */
  callsDone: string[];
  /** Cuántos mensajes del grupo han llegado ya. */
  groupScriptShown: number;
  /** Momento del próximo intento de salto del gusano. */
  wormNextAt: number | null;
  /** Equipos que el gusano ha contagiado durante la partida. */
  wormJumps: string[];
  /** Cuántos avisos del intruso se han mostrado ya. */
  intruderWarnings: number;
  /** El intruso se ha llevado los datos. */
  dataStolen: boolean;
  /** IP actual de cada aparato de la red. */
  deviceIps: Record<string, string>;
  /** Ya se ha analizado la red: el mapa se puede ver. */
  networkScanned: boolean;
  signalsFound: string[];
  /** Índices de las reglas que ya se han disparado. */
  firedRules: number[];
  /** Índices de las pistas ya usadas. */
  hintsUsed: number[];
  incidentReported: boolean;
  paidRansom: boolean;
  everInfected: boolean;
  /** Se cifró DURANTE la partida (false si el caso ya empieza con el equipo cifrado). */
  everEncrypted: boolean;
  scoreLog: ScoreEntry[];
  messages: ChatMessage[];
  /** Tomo 3. Tickets que ya han llegado: cuándo, si están cerrados y qué se ha contestado. */
  tickets: Record<string, { openedAt: number; closed: boolean; replies: string[] }>;
  /** Direcciones bloqueadas en el cortafuegos y desde cuándo. */
  addressesBlocked: Record<string, number>;
  /** Cuentas a las que se ha cambiado la contraseña y cuentas con verificación en dos pasos. */
  passwordsReset: string[];
  mfaOn: string[];
  /** Eventos del visor marcados como sospechosos. */
  eventsFlagged: string[];
  /** Cuentas que el ataque ha conseguido abrir, y cuándo. */
  breaches: { account: string; at: number }[];
  /** Cuentas a las que se ha quitado el bloqueo por intentos, y cuándo. Opcional: las partidas guardadas antes no lo tienen. */
  accountsUnlocked?: Record<string, number>;
  /** Wifi (tomo 3): red a la que está conectado el portátil, la VPN y qué redes se han mirado, usado o denunciado. */
  /** Línea de tiempo (tomo 3): tarjetas puestas en la línea (en orden), descartadas y si ya está resuelta. */
  timeline?: { order: string[]; discarded: string[]; solved: boolean };
  /** Mensajes que mandó una regla con retraso (`delayMs`) y aún no han llegado. */
  scheduledMessages?: (Omit<ChatMessage, "at"> & { due: number })[];
  /** Números desconocidos bloqueados en Mensajes (nivel 17). */
  chatsBlocked?: string[];
  /** Mapa de red (tomo 3): en qué red está cada aparato, cuáles tienen contraseña nueva, cuáles se han actualizado y mirado. */
  lan?: { zones: Record<string, "office" | "guest">; passwords: string[]; updated: string[]; inspected: string[]; warned: boolean; breachedAt: number | null };
  wifi?: { on: string | null; vpn: boolean; inspected: string[]; reported: string[]; joined: string[]; portalLogins: string[]; leakUsed: boolean };
}

/** Estado inicial de una partida a partir de los datos del caso. */
export function createInitialState(caseData: CaseData): GameState {
  const state: GameState = {
    status: "playing",
    elapsedMs: 0,
    machines: Object.fromEntries(
      caseData.initialState.machines.map((m) => [m.id, { status: m.status, isolated: false, patched: m.patched, scanned: false }]),
    ),
    threats: Object.fromEntries(
      caseData.threats.map((t) => [t.id, { machine: null, infectedAt: null, detected: false, removed: false, symptomsShown: 0, spread: false }]),
    ),
    backups: Object.fromEntries(caseData.initialState.backups.map((b) => [b.id, { valid: b.valid, corrupted: false }])),
    emails: Object.fromEntries(caseData.emails.map((e) => [e.id, { read: false, reported: false, deleted: false }])),
    sms: Object.fromEntries((caseData.sms ?? []).map((m) => [m.id, { read: false, reported: false, deleted: false }])),
    linksReported: [],
    linksAvChecked: [],
    smsArrived: (caseData.sms ?? []).filter((m) => m.afterMs === undefined && m.when === undefined).map((m) => m.id),
    prompts: {},
    avScans: 0,
    avLog: [],
    failReason: null,
    objectivesDone: [],
    objectivesGuided: [],
    objectivesShown: [],
    objectivesHidden: [],
    safetyNotice: null,
    deviceIps: Object.fromEntries((caseData.network?.devices ?? []).map((d) => [d.id, d.ip])),
    networkScanned: false,
    accounts: Object.fromEntries((caseData.access?.accounts ?? []).map((a) => [a.id, { status: "active", firstBlockedAt: null, compromisedAt: null, loseAt: null }])),
    payments: Object.fromEntries((caseData.payments ?? []).map((p) => [p.id, "pending"])),
    paymentsArrived: (caseData.payments ?? []).filter((p) => p.afterMs === undefined).map((p) => p.id),
    mfa: { shown: 0, answered: 0, denied: 0 },
    evidenceMarked: [],
    programDenounced: false,
    programs: Object.fromEntries((caseData.programs ?? []).map((p) => [p.id, { active: p.active, removed: false }])),
    leakReported: false,
    everScammed: false,
    call: null,
    callsDone: [],
    groupScriptShown: 0,
    wormNextAt: caseData.worm?.firstJumpMs ?? null,
    wormJumps: [],
    intruderWarnings: 0,
    dataStolen: false,
    signalsFound: [],
    firedRules: [],
    hintsUsed: [],
    incidentReported: false,
    paidRansom: false,
    everInfected: false,
    everEncrypted: false,
    scoreLog: [],
    messages: [],
    // Los tickets sin hora ya están en la bandeja al empezar.
    tickets: Object.fromEntries((caseData.tickets ?? []).filter((t) => t.afterMs === undefined).map((t) => [t.id, { openedAt: 0, closed: false, replies: [] }])),
    addressesBlocked: {},
    passwordsReset: [],
    mfaOn: (caseData.access?.accounts ?? []).filter((a) => a.mfa).map((a) => a.id),
    eventsFlagged: [],
    breaches: [],
    accountsUnlocked: {},
    ...(caseData.timeline ? { timeline: { order: [], discarded: [], solved: false } } : {}),
    ...(caseData.characters.some((ch) => ch.number !== undefined) ? { chatsBlocked: [] } : {}),
    ...(caseData.lan ? { lan: { zones: Object.fromEntries(caseData.lan.gadgets.map((g) => [g.id, g.zone])), passwords: [], updated: [], inspected: [], warned: false, breachedAt: null } } : {}),
    ...(caseData.wifi ? { wifi: { on: caseData.wifi.startOn ?? null, vpn: false, inspected: [], reported: [], joined: caseData.wifi.startOn ? [caseData.wifi.startOn] : [], portalLogins: [], leakUsed: false } } : {}),
  };
  for (const inf of caseData.initialState.infections ?? []) {
    const threat = state.threats[inf.threat];
    if (threat) Object.assign(threat, { machine: inf.machine, infectedAt: 0 });
    state.everInfected = true;
  }
  return state;
}

/** Estados en los que un equipo se considera a salvo. */
export const SAFE_STATUSES: readonly MachineStatus[] = ["clean", "contained", "recovered"];

/** Puntuación actual: la inicial más todos los cambios, nunca por debajo de 0. */
export function computeScore(caseData: CaseData, state: GameState): number {
  const total = state.scoreLog.reduce((sum, e) => sum + e.delta, caseData.scoring.start);
  return Math.max(0, total);
}
