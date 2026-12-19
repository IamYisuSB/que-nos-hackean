/**
 * Esquema de los casos del juego. Un caso es solo DATOS: nunca contiene código.
 * Las acciones, condiciones y efectos son listas cerradas: el motor solo entiende estas.
 */
import { z } from "zod";

// ---------- Piezas básicas ----------

const id = z
  .string()
  .regex(/^[a-z0-9-]+$/, "Solo minúsculas, números y guiones")
  .max(64);
const text = z.string().trim().min(1).max(2000);
const shortText = z.string().trim().min(1).max(200);

/** Límites de seguridad: dominios inventados (.example o .test). */
const FICTIONAL_DOMAIN = /\.(example|test)$/;
const fictionalEmail = z
  .string()
  .regex(/^[a-z0-9._-]+@[a-z0-9.-]+$/, "Dirección no válida")
  .refine((v) => FICTIONAL_DOMAIN.test(v), "El dominio debe terminar en .example o .test");
const fictionalUrl = z
  .string()
  .max(300)
  .refine((v) => {
    try {
      const url = new URL(v);
      return (url.protocol === "http:" || url.protocol === "https:") && FICTIONAL_DOMAIN.test(url.hostname);
    } catch {
      return false;
    }
  }, "La URL debe ser http(s) y su dominio terminar en .example o .test");
/** Límites de seguridad: solo IP privadas o de documentación. */
export const fictionalIpSchema = z
  .string()
  .regex(
    /^(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|192\.0\.2\.\d{1,3}|198\.51\.100\.\d{1,3}|203\.0\.113\.\d{1,3})$/,
    "Solo IP privadas o de documentación",
  )
  .refine((v) => v.split(".").every((n) => Number(n) <= 255), "Cada número de la IP va de 0 a 255");

export const MACHINE_STATUSES = ["clean", "infected", "encrypted", "contained", "recovered", "lost"] as const;
export const machineStatusSchema = z.enum(MACHINE_STATUSES);
export type MachineStatus = z.infer<typeof machineStatusSchema>;

export const THREAT_TYPES = ["ransomware", "trojan", "adware", "worm"] as const;
export const FOLDERS = ["Documentos", "Descargas", "Escritorio"] as const;
/** Stickers que pueden mandar los personajes en el chat. El dibujo de cada uno está en la web (game/Sticker.tsx). */
export const STICKERS = ["suspicious", "trap", "under-control", "croquetonks", "reported", "press-f", "ola-ke-ase", "not-me"] as const;
export type StickerId = (typeof STICKERS)[number];
/** Fotos que puede traer un caso. La imagen está en la web (apps/PhoneApp.tsx): un caso nunca trae URL de imágenes. */
export const PHOTOS = ["cartel-cafeteria", "usb-aparcamiento", "croquetas-bar", "air-fryer", "paco-chiringuito", "paco-tumbona"] as const;
/** Notas de voz que puede traer un caso (nivel 17). El audio está en la web; el caso trae siempre la transcripción en `text`. */
export const VOICE_NOTES = ["paco-falsa-1", "paco-falsa-2", "paco-falsa-3", "paco-real"] as const;
export type VoiceId = (typeof VOICE_NOTES)[number];
/** Sustos que puede traer un caso (nivel 11): un vídeo que se reproduce solo. Está en la web: el caso solo elige uno. */
export const SCARES = ["oiia"] as const;
export type ScareId = (typeof SCARES)[number];
/** Finales con vídeo: el del tomo 1 (Croqueta Quemada explota) y el del tomo 2 (vuelve la croqueta de boletus). */
export const FINALES = ["croqueta-quemada", "croqueta-boletus"] as const;
export type FinaleId = (typeof FINALES)[number];
export const GUIDE_APPS = ["mail", "files", "security", "chat", "terminal", "network", "accounts", "bank", "phone", "antivirus", "tickets", "siem", "wifi", "lan", "timeline"] as const;
/** Niveles por tomo: el tomo de un nivel sale de su número (1-6, tomo 1; 7-12, tomo 2...). */
export const LEVELS_PER_VOLUME = 6;
export const volumeOf = (level: number) => Math.ceil(level / LEVELS_PER_VOLUME);
/** Pago pendiente, enviado, rechazado o parado a tiempo por el banco. */
export const PAYMENT_STATUSES = ["pending", "approved", "rejected", "stopped"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
/** Normal, robada por el intruso o creada por él. El jugador tiene que averiguar cuál es cuál. */
export const ACCOUNT_KINDS = ["staff", "stolen", "fake"] as const;
export const ACCOUNT_STATUSES = ["active", "blocked", "secured"] as const;
/** Fuerza de la contraseña de una cuenta (tomo 3): la débil cae en un ataque que prueba contraseñas típicas. */
export const PASSWORD_STRENGTHS = ["weak", "strong"] as const;
/** Tipos de evento del visor de registros (tomo 3). */
export const SIEM_EVENT_KINDS = ["login-fail", "login-ok", "lockout", "permission", "mfa", "config", "file", "upload"] as const;
export type SiemEventKind = (typeof SIEM_EVENT_KINDS)[number];
export const TICKET_PRIORITIES = ["baja", "media", "alta"] as const;
/** Un evento del visor puede ser de hasta una semana antes de empezar la partida. */
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];
export const DEVICE_KINDS = ["router", "server", "pc", "printer", "coffee"] as const;
/** Situación de la dirección de un aparato: bien, repetida, libre pero no es la suya, o de otra red. */
export const IP_STATUSES = ["ok", "conflict", "unreserved", "outside"] as const;
export type IpStatus = (typeof IP_STATUSES)[number];

// ---------- Acciones del jugador ----------

/** Todo lo que el jugador puede hacer. Cada acción lleva `at`: ms desde el inicio de la partida. */
export const ACTION_TYPES = [
  "TICK",
  "OPEN_EMAIL",
  "INSPECT_SENDER",
  "INSPECT_LINK",
  "CLICK_LINK",
  "REPORT_EMAIL",
  "DELETE_EMAIL",
  "OPEN_FILE",
  "VIEW_FILE_PROPERTIES",
  "SCAN",
  "ISOLATE",
  "QUARANTINE",
  "RESTORE_BACKUP",
  "PAY_RANSOM",
  "REPORT_INCIDENT",
  "RECONNECT",
  "NET_SCAN",
  "PING",
  "SET_IP",
  "BLOCK_ACCOUNT",
  "SECURE_ACCOUNT",
  "CLEAN_MACHINE",
  "PATCH_MACHINE",
  "APPROVE_PAYMENT",
  "REJECT_PAYMENT",
  "CALL",
  "REPLY",
  "HANG_UP",
  "OPEN_SMS",
  "REPORT_SMS",
  "DELETE_SMS",
  /** Reportar un enlace o un QR como trampa. */
  "REPORT_LINK",
  "CHAT_REPLY",
  "AV_SCAN",
  /** Pasar un enlace o un QR por el antivirus del caso. */
  "AV_CHECK_LINK",
  /** Contestar «Sí, soy yo» o «No» a las peticiones de inicio de sesión del móvil (`target`: la cuenta). */
  "MFA_APPROVE",
  "MFA_DENY",
  /** Ver los detalles de un programa en Ajustes → Programas instalados. */
  "INSPECT_PROGRAM",
  /** Marcar o desmarcar una prueba del informe (`target`: la prueba). */
  "MARK_EVIDENCE",
  /** Denunciar el programa sospechoso con las pruebas marcadas (`target`: el programa). */
  "DENOUNCE_PROGRAM",
  /** Volver a activar un programa desactivado (Ajustes → Programas instalados). */
  "ENABLE_PROGRAM",
  /** Desinstalar un programa que se puede quitar. */
  "UNINSTALL_PROGRAM",
  /** Avisar de que se han llevado datos (fuga): además del aviso de incidente (`target`: el equipo). */
  "REPORT_DATA_LEAK",
  /** Tomo 3. Tickets: cerrar uno (`target`: el ticket) o contestar uno que pide una decisión (`target`: la respuesta). */
  "CLOSE_TICKET",
  "TICKET_REPLY",
  /** Bloquear o desbloquear una dirección en el cortafuegos (`target`: la dirección del visor). */
  "BLOCK_ADDRESS",
  "UNBLOCK_ADDRESS",
  /** Marcar un evento del visor como sospechoso. */
  "FLAG_EVENT",
  /** Quitar el bloqueo por intentos fallidos a una cuenta del visor (`target`: la cuenta). */
  "UNLOCK_ACCOUNT",
  /** Wifi (tomo 3): ver los detalles de una red, conectarse, desconectarse, avisar de una red falsa y la VPN de la empresa. */
  "INSPECT_NETWORK",
  "WIFI_CONNECT",
  "WIFI_DISCONNECT",
  "REPORT_NETWORK",
  /** Iniciar sesión en el portal de una red (`target`: la red). Nunca se escribe nada: el formulario es de mentira. */
  "PORTAL_LOGIN",
  "VPN_ON",
  "VPN_OFF",
  /** Mapa de red (tomo 3): ver la ficha de un aparato, moverlo de red, cambiarle la contraseña de fábrica y actualizarlo. */
  "INSPECT_DEVICE",
  "MOVE_TO_GUEST",
  "MOVE_TO_OFFICE",
  "CHANGE_DEVICE_PASSWORD",
  "UPDATE_DEVICE",
  /** Línea de tiempo (tomo 3): poner una tarjeta al final de la línea, descartarla, devolverla, subirla, bajarla y comprobar. */
  "TIMELINE_ADD",
  "TIMELINE_DISCARD",
  "TIMELINE_REMOVE",
  "TIMELINE_UP",
  "TIMELINE_DOWN",
  "TIMELINE_CHECK",
  // Chat con un número desconocido (nivel 17)
  "BLOCK_CHAT",
  /** Obligar a cambiar la contraseña de una cuenta y activarle la verificación en dos pasos. */
  "FORCE_PASSWORD_RESET",
  "ENABLE_MFA",
  "USE_HINT",
  "FINISH",
] as const;
export type ActionType = (typeof ACTION_TYPES)[number];

/** Una partida dura como mucho 2 horas. */
export const MAX_GAME_MS = 2 * 60 * 60 * 1000;

export const gameActionSchema = z.object({
  type: z.enum(ACTION_TYPES),
  target: id.optional(),
  /** Dirección nueva, solo en SET_IP. */
  value: fictionalIpSchema.optional(),
  at: z.number().int().min(0).max(MAX_GAME_MS),
});
export type GameAction = z.infer<typeof gameActionSchema>;

/** Acciones a las que puede reaccionar una regla (el paso del tiempo y las pistas las gestiona el motor). */
const RULE_ACTIONS = ACTION_TYPES.filter((a) => a !== "TICK" && a !== "USE_HINT" && a !== "FINISH") as [
  ActionType,
  ...ActionType[],
];

// ---------- Condiciones y efectos ----------

export const conditionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("machineStatus"), machine: id, in: z.array(machineStatusSchema).min(1) }),
  z.object({ type: z.literal("machineIsolated"), machine: id, value: z.boolean() }),
  z.object({ type: z.literal("machinePatched"), machine: id, value: z.boolean() }),
  z.object({ type: z.literal("threatRemoved"), threat: id, value: z.boolean() }),
  z.object({ type: z.literal("objectiveDone"), objective: id, value: z.boolean() }),
  z.object({ type: z.literal("incidentReported"), value: z.boolean() }),
  z.object({ type: z.literal("accountStatus"), account: id, in: z.array(z.enum(ACCOUNT_STATUSES)).min(1) }),
  z.object({ type: z.literal("paymentStatus"), payment: id, in: z.array(z.enum(PAYMENT_STATUSES)).min(1) }),
  z.object({ type: z.literal("callDone"), call: id, value: z.boolean() }),
  z.object({ type: z.literal("deviceIp"), device: id, in: z.array(z.enum(IP_STATUSES)).min(1) }),
  z.object({ type: z.literal("smsReported"), sms: id, value: z.boolean() }),
  /** Una pregunta del chat se ha contestado bien. */
  z.object({ type: z.literal("promptDone"), prompt: id, value: z.boolean() }),
  /** Se ha pasado el análisis del antivirus del caso. */
  z.object({ type: z.literal("avScanned"), value: z.boolean() }),
  /** Se ha reportado un enlace o un QR. */
  z.object({ type: z.literal("linkReported"), link: id, value: z.boolean() }),
  /** Se ha pasado un enlace o un QR por el antivirus. */
  z.object({ type: z.literal("linkAvChecked"), link: id, value: z.boolean() }),
  /** Alguien ha dado la contraseña de esta cuenta. */
  z.object({ type: z.literal("accountCompromised"), account: id, value: z.boolean() }),
  /** Ya han llegado al menos `min` peticiones de «¿Eres tú?» al móvil. */
  z.object({ type: z.literal("mfaPushes"), min: z.number().int().min(1) }),
  /** Se ha contestado «No» a alguna petición de «¿Eres tú?». */
  z.object({ type: z.literal("mfaDenied"), value: z.boolean() }),
  /** El pago ya ha llegado al banco. */
  z.object({ type: z.literal("paymentArrived"), payment: id, value: z.boolean() }),
  /** El programa sospechoso ya se ha denunciado con pruebas y se ha quitado el disfraz. */
  z.object({ type: z.literal("programDenounced"), value: z.boolean() }),
  /** El programa está activo (los desactivados se pueden volver a activar). */
  z.object({ type: z.literal("programActive"), program: id, value: z.boolean() }),
  /** El programa se ha desinstalado. */
  z.object({ type: z.literal("programRemoved"), program: id, value: z.boolean() }),
  /** Se ha avisado de la fuga de datos. */
  z.object({ type: z.literal("leakReported"), value: z.boolean() }),
  /** Tomo 3: un ticket ya ha llegado a la bandeja. */
  z.object({ type: z.literal("ticketArrived"), ticket: id, value: z.boolean() }),
  /** Un ticket está cerrado. */
  z.object({ type: z.literal("ticketClosed"), ticket: id, value: z.boolean() }),
  /** Una dirección está bloqueada en el cortafuegos. */
  z.object({ type: z.literal("addressBlocked"), address: id, value: z.boolean() }),
  /** Se ha cambiado la contraseña de la cuenta (con «Forzar cambio» o al protegerla). */
  z.object({ type: z.literal("passwordReset"), account: id, value: z.boolean() }),
  /** La cuenta tiene la verificación en dos pasos. */
  z.object({ type: z.literal("mfaEnabled"), account: id, value: z.boolean() }),
  /** Queda alguna cuenta con la contraseña débil sin cambiar. */
  z.object({ type: z.literal("weakPasswordsLeft"), value: z.boolean() }),
  /** Queda alguna cuenta sin verificación en dos pasos. */
  z.object({ type: z.literal("mfaMissing"), value: z.boolean() }),
  /** Un evento del visor está marcado como sospechoso. */
  z.object({ type: z.literal("eventFlagged"), event: id, value: z.boolean() }),
  /** La cuenta sigue bloqueada por intentos fallidos (ver `siem.lockouts`). */
  z.object({ type: z.literal("accountLocked"), account: id, value: z.boolean() }),
  /** Queda alguna cuenta bloqueada por intentos fallidos. */
  z.object({ type: z.literal("lockedAccountsLeft"), value: z.boolean() }),
  /** El portátil está conectado a esa red wifi. */
  z.object({ type: z.literal("wifiConnected"), network: id, value: z.boolean() }),
  /** La VPN de la empresa está activa. */
  z.object({ type: z.literal("vpnOn"), value: z.boolean() }),
  /** Se ha avisado de que esa red es falsa. */
  z.object({ type: z.literal("networkReported"), network: id, value: z.boolean() }),
  /** El aparato del mapa de red está en la red de invitados. */
  z.object({ type: z.literal("deviceInGuest"), gadget: id, value: z.boolean() }),
  /** Ya no tiene la contraseña de fábrica / ya está actualizado / se ha mirado su ficha. */
  z.object({ type: z.literal("devicePasswordChanged"), gadget: id, value: z.boolean() }),
  z.object({ type: z.literal("deviceUpdated"), gadget: id, value: z.boolean() }),
  z.object({ type: z.literal("deviceInspected"), gadget: id, value: z.boolean() }),
  /** Queda algún aparato con la contraseña de fábrica, sin actualizar o, si es «conectado» (IoT), en la red de la oficina. */
  z.object({ type: z.literal("defaultPasswordsLeft"), value: z.boolean() }),
  z.object({ type: z.literal("outdatedDevicesLeft"), value: z.boolean() }),
  z.object({ type: z.literal("iotInOfficeLeft"), value: z.boolean() }),
  /** La línea de tiempo está bien ordenada y comprobada. */
  z.object({ type: z.literal("timelineSolved"), value: z.boolean() }),
  /** Chat con un número desconocido: bloqueado, y pregunta del chat que ya ha llegado. */
  z.object({ type: z.literal("chatBlocked"), thread: id, value: z.boolean() }),
  z.object({ type: z.literal("promptArrived"), prompt: id, value: z.boolean() }),
]);
export type Condition = z.infer<typeof conditionSchema>;

/** Porcentaje de una foto, para situar algo en ella. */
const percent = z.number().min(0).max(100);

/**
 * Enlace de un SMS o de un QR. `page`: lo que se ve al abrirlo (simulado). `blocked`: el antivirus no deja abrirlo.
 * `av`: lo que dice el antivirus si se le pide analizarlo (puede equivocarse: es parte de la historia).
 */
const linkSchema = z.object({ id, text: shortText, href: fictionalUrl, page: text.optional(), blocked: z.boolean().optional(), av: shortText.optional() });

/**
 * Foto que manda alguien al chat. `image` sale de una lista cerrada (`PHOTOS`): el caso nunca trae la dirección de una imagen.
 * Con `qrs`, cada QR se puede tocar para ver a dónde lleva. `box`: dónde está, en % de la foto.
 */
const photoSchema = z.object({
  image: z.enum(PHOTOS),
  alt: text,
  qrs: z
    .array(z.object({ label: shortText, box: z.object({ x: percent, y: percent, w: percent, h: percent }), link: linkSchema }))
    .optional(),
});

export const effectSchema = z.discriminatedUnion("effect", [
  z.object({ effect: z.literal("INFECT"), threat: id, machine: id }),
  z.object({ effect: z.literal("COMPLETE_OBJECTIVE"), objective: id }),
  z.object({ effect: z.literal("MARK_REPORTED") }),
  /** El banco para los pagos que iban a un estafador. */
  z.object({ effect: z.literal("STOP_PAYMENTS") }),
  z.object({ effect: z.literal("NOTIFY"), title: shortText, text }),
  /** Mensaje de un personaje: por privado o, con `group`, en el chat de la oficina. */
  z.object({
    effect: z.literal("MESSAGE"),
    from: id,
    text,
    sticker: z.enum(STICKERS).optional(),
    group: z.boolean().optional(),
    /** Chat con un número desconocido (un personaje con `number`), en vez del grupo o del jefe. */
    thread: id.optional(),
    photo: photoSchema.optional(),
    /** Nota de voz: `text` es su transcripción. */
    voice: z.enum(VOICE_NOTES).optional(),
    /** Llega pasado este tiempo desde que se dispara (por ejemplo, lo que tarda alguien en contestar). */
    delayMs: z.number().int().min(0).max(MAX_GAME_MS).optional(),
  }),
  /** La partida se pierde. `reason` sale en el informe: «Caso perdido: …». */
  z.object({ effect: z.literal("LOSE"), reason: shortText }),
  /** Apunte en el historial del antivirus del caso. */
  z.object({ effect: z.literal("AV_LOG"), text: shortText }),
  /**
   * Alguien da su contraseña: el intruso puede entrar con la cuenta hasta que se proteja. Resta `cost`.
   * Con `loseAfterMs`, si la cuenta sigue abierta pasado ese tiempo, el intruso se lleva los datos y se pierde.
   */
  z.object({ effect: z.literal("COMPROMISE_ACCOUNT"), account: id, cost: z.number().int().max(0), loseAfterMs: z.number().int().min(1000).max(MAX_GAME_MS).optional() }),
]);
export type Effect = z.infer<typeof effectSchema>;

// ---------- El caso ----------

const ruleSchema = z.object({
  when: z.object({ action: z.enum(RULE_ACTIONS), target: id }),
  if: z.array(conditionSchema).optional(),
  then: z.array(effectSchema).min(1),
  else: z.array(effectSchema).optional(),
  /** Si es true, disparar esta regla resta la penalización de acción peligrosa. */
  dangerous: z.boolean().optional(),
  /** Texto que aparece en el informe al restar la penalización (por ejemplo, «Abriste el adjunto»). */
  reason: shortText.optional(),
  /** Por defecto cada regla se dispara una sola vez. */
  repeat: z.boolean().optional(),
});
export type Rule = z.infer<typeof ruleSchema>;

const callLineSchema = z.object({ from: id, text });
export type CaseCallLine = z.infer<typeof callLineSchema>;

const callSchema = z.object({
  id,
  /** Quién aparece en la pantalla de la llamada. */
  with: id,
  /** Si está, la llamada entra sola cuando se cumplen las condiciones y ha pasado ese tiempo de partida. */
  incoming: z.object({ when: z.array(conditionSchema), afterMs: z.number().int().min(0).optional() }).optional(),
  /** La conversación avanza al acertar la respuesta; si se falla, se puede volver a elegir. */
  steps: z
    .array(
      z.object({
        lines: z.array(callLineSchema).min(1),
        replies: z
          .array(z.object({ id, text, ok: z.boolean(), cost: z.number().int().max(0).optional(), reason: shortText.optional(), lines: z.array(callLineSchema) }))
          .min(2)
          .optional(),
      }),
    )
    .min(1),
});
export type CaseCall = z.infer<typeof callSchema>;

const chatLineSchema = z.object({ from: id, text, sticker: z.enum(STICKERS).optional(), voice: z.enum(VOICE_NOTES).optional() });

/**
 * Pregunta en el chat que el jugador contesta eligiendo una respuesta (como en las llamadas).
 * Aparece cuando se cumplen `when` y ha pasado `afterMs`. Se cierra al elegir la buena; las malas restan y se puede volver a elegir.
 * Con `deadline`, si no se contesta bien a tiempo, pasa lo que diga (por ejemplo, perder).
 */
const chatPromptSchema = z.object({
  id,
  /** En el grupo de la oficina; si no, en el chat del jefe. */
  group: z.boolean().optional(),
  /** En el chat con un número desconocido (un personaje con `number`). */
  thread: id.optional(),
  /** Si sigue sin contestar pasado `afterMs` desde que llegó, insisten una vez. */
  nudge: z.object({ afterMs: z.number().int().min(1000).max(MAX_GAME_MS), lines: z.array(chatLineSchema).min(1) }).optional(),
  afterMs: z.number().int().min(0).max(MAX_GAME_MS).optional(),
  when: z.array(conditionSchema).optional(),
  /** Lo que se dice al aparecer la pregunta. */
  lines: z.array(chatLineSchema),
  replies: z
    .array(
      z.object({
        id,
        text,
        ok: z.boolean(),
        cost: z.number().int().max(0).optional(),
        reason: shortText.optional(),
        /** Lo que contestan después. */
        lines: z.array(chatLineSchema),
        effects: z.array(effectSchema).optional(),
        /** Una mala sin vuelta atrás: la pregunta se cierra y ya no se puede elegir otra (ni llega el plazo). */
        ends: z.boolean().optional(),
      }),
    )
    .min(2),
  deadline: z.object({ afterMs: z.number().int().min(1000).max(MAX_GAME_MS), lines: z.array(chatLineSchema), effects: z.array(effectSchema) }).optional(),
});
export type CaseChatPrompt = z.infer<typeof chatPromptSchema>;

export const caseSchema = z
  .object({
    schemaVersion: z.literal(1),
    slug: id,
    title: shortText,
    summary: text,
    /** Número de nivel. También dice de qué tomo es (`volumeOf`). */
    difficulty: z.number().int().min(1).max(60),
    scoring: z.object({
      start: z.number().int().min(0).max(10_000),
      hint: z.number().int().max(0),
      dangerous: z.number().int().max(0),
      encrypted: z.number().int().max(0),
      paidRansom: z.number().int().max(0),
      reported: z.number().int().min(0),
      clean: z.number().int().min(0),
      /** Resta si el virus salta a otro equipo. Obligatorio si alguna amenaza tiene `spread`. */
      spread: z.number().int().max(0).optional(),
      /** Resta si el intruso se lleva datos. Obligatorio si el caso tiene `access`. */
      theft: z.number().int().max(0).optional(),
    }),
    playerMachine: id,
    /** Día y hora en que empieza el caso: el reloj del PC arranca ahí. Si falta, marca la hora real. */
    clock: z
      .object({
        weekday: z.enum(["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"]),
        time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
      })
      .optional(),
    /** Dueño del PC donde se juega. Si falta, es el de Alex. */
    user: z.object({ name: shortText, role: shortText, address: fictionalEmail }).optional(),
    /** El primero es quien explica los objetivos y da las pistas. `outsider`: no está en el grupo de la oficina. */
    characters: z
      .array(
        z.object({
          id,
          name: shortText,
          role: shortText,
          outsider: z.boolean().optional(),
          /** Escribe desde un número que no está en la agenda: tiene su propio chat en Mensajes y se puede bloquear. */
          number: z.string().regex(/^555 \d{4}$/, "Solo números ficticios 555").optional(),
        }),
      )
      .min(1),
    /**
     * Cómo llega la introducción: chat con el jefe (por defecto), una llamada transcrita o el grupo de la oficina.
     * En la llamada y en el grupo, el tiempo no corre hasta que termina.
     */
    briefingStyle: z.enum(["chat", "call", "group"]).optional(),
    /** Grupo de la oficina en Mensajes. Con `locked` sale bloqueado y ese texto explica por qué. */
    groupChat: z
      .object({
        name: shortText,
        locked: text.optional(),
        /** Conversación que llega sola con el paso del tiempo. Ordenada por `afterMs`. */
        script: z
          .array(
            z.object({ afterMs: z.number().int().min(0), from: id, text, sticker: z.enum(STICKERS).optional(), photo: photoSchema.optional(), voice: z.enum(VOICE_NOTES).optional() }),
          )
          .optional(),
      })
      .refine((g) => g.locked === undefined || g.script === undefined, "Un grupo bloqueado no puede tener conversación")
      .optional(),
    /** Firma que el hacker deja en el caso. Sale en el informe y une la historia de los niveles. */
    hackerTrace: text.optional(),
    /** Al ganar este caso se ve el vídeo final de su tomo. */
    finale: z.enum(FINALES).optional(),
    /**
     * Nota de rescate propia del caso (si no, la de CroqLocker). `publishMs`: cuenta atrás para «publicar» lo robado
     * (solo mete prisa). Con `leak`, la app Seguridad deja avisar de la fuga de datos: es doble extorsión.
     */
    ransomNote: z.object({ by: shortText, amount: shortText, text, publishMs: z.number().int().min(10_000).max(MAX_GAME_MS).optional(), leak: z.boolean().optional() }).optional(),
    /** Pagos pendientes. Si el caso los trae, el PC tiene la app Banco. */
    payments: z
      .array(
        z.object({
          id,
          to: shortText,
          concept: shortText,
          amount: shortText,
          /** Últimas cifras de la cuenta. Nunca una cuenta completa. */
          account: z.string().regex(/^\d{4}$/),
          requestedBy: shortText,
          fraud: z.boolean(),
          /** Puntos que resta equivocarse: pagar una estafa o rechazar un pago auténtico. */
          cost: z.number().int().max(0),
          /** Llega durante la partida, con un aviso (`notice`). Sin `afterMs`, ya está al empezar. */
          afterMs: z.number().int().min(0).max(MAX_GAME_MS).optional(),
          notice: z.object({ title: shortText, text }).optional(),
        }),
      )
      .optional(),
    /**
     * Avalancha de «¿Eres tú?» (fatiga de MFA): alguien tiene la contraseña de `account` y pide permiso para entrar
     * una y otra vez, esperando que alguien diga «Sí» por cansancio. Llegan al móvil de la empresa cada `everyMs`,
     * hasta `max`, y paran cuando la cuenta se bloquea o alguien dice «Sí» (eso resta `cost` y le deja entrar).
     */
    mfa: z
      .object({
        account: id,
        place: shortText,
        ip: fictionalIpSchema,
        startAfterMs: z.number().int().min(0).max(MAX_GAME_MS),
        everyMs: z.number().int().min(1000).max(MAX_GAME_MS),
        max: z.number().int().min(1).max(50),
        cost: z.number().int().max(0),
        /** Si se dice «Sí» y la cuenta sigue abierta pasado este tiempo, el intruso se lleva los datos y se pierde. */
        loseAfterMs: z.number().int().min(1000).max(MAX_GAME_MS).optional(),
      })
      .optional(),
    /** Programas instalados (Ajustes). `active: false`: está desactivado. Todo es simulado. */
    programs: z
      .array(
        z.object({
          id,
          name: shortText,
          vendor: shortText,
          version: shortText,
          installedAt: shortText,
          installedBy: shortText,
          active: z.boolean(),
          /** Detalle que sale al mirar el programa (por ejemplo, cuándo se desactivó). */
          note: shortText.optional(),
          /**
           * App del escritorio que es este programa. Seguridad desactivada no funciona;
           * el antivirus desinstalado desaparece del escritorio.
           */
          app: z.enum(["security", "antivirus"]).optional(),
          /** Nombre falso con el que sale mientras está desactivado (la tortilla lo ha escondido). */
          disguise: shortText.optional(),
          /** Se puede desinstalar desde Ajustes, si se cumple `uninstallRequires` (si no, sale `uninstallRequiresText`). */
          removable: z.boolean().optional(),
          uninstallRequires: z.array(conditionSchema).optional(),
          uninstallRequiresText: shortText.optional(),
        }),
      )
      .optional(),
    /** Agenda del teléfono. Si el caso la trae, el PC tiene la app Teléfono. `recent` es la hora de una llamada recibida. */
    contacts: z
      .array(
        z.object({
          id,
          name: shortText,
          detail: shortText,
          number: z.string().regex(/^555 \d{4}$/, "Solo números ficticios 555"),
          recent: shortText.optional(),
          /** Se usa la primera llamada cuyas condiciones se cumplan. */
          calls: z.array(z.object({ call: id, when: z.array(conditionSchema).optional() })).min(1),
        }),
      )
      .optional(),
    calls: z.array(callSchema).optional(),
    /** SMS del móvil de la empresa. Si el caso los trae, el móvil los enseña. Con `afterMs`, llegan durante la partida. */
    sms: z
      .array(
        z.object({
          id,
          /** Quién lo envía tal como sale en el móvil: un nombre o un número 555. */
          from: shortText,
          receivedAt: shortText,
          afterMs: z.number().int().min(0).max(MAX_GAME_MS).optional(),
          /** Llega cuando se cumplen estas condiciones (y ha pasado `afterMs`, si lo trae). Nivel 17: el segundo intento tras bloquear un número. */
          when: z.array(conditionSchema).optional(),
          body: text,
          /** `page`: lo que se ve al abrirlo (simulado). `blocked`: el antivirus del caso no deja abrirlo. */
          link: linkSchema.optional(),
        }),
      )
      .optional(),
    /** Preguntas en el chat con respuestas para elegir. */
    chatPrompts: z.array(chatPromptSchema).optional(),
    /** Antivirus instalado en el PC (tomo 2). Si el caso lo trae, sale su app. Todo es simulado. */
    antivirus: z
      .object({
        vendor: shortText,
        version: shortText,
        /** Lo que dura el análisis y cuántas «amenazas» dice encontrar. */
        scan: z.object({ durationMs: z.number().int().min(500).max(60_000), found: z.number().int().min(0).max(99_999) }),
        /** Apuntes que ya están en el historial al empezar. */
        history: z.array(z.object({ time: shortText, text: shortText })),
        /**
         * El antivirus se queda con las funciones de la app Seguridad (aislar, cuarentena, copias, avisar),
         * y Seguridad no sale en el escritorio. Es la historia del tomo 2: la tortilla te quita el control.
         */
        takesOverSecurity: z.boolean().optional(),
        /** Ya empieza sin disfraz, en modo hacker (nivel 12). */
        unmasked: z.boolean().optional(),
        /**
         * Archivos que el antivirus ya ha metido en su cuarentena «por seguridad», con la excusa que da.
         * Son archivos buenos: es la pista de que el antivirus hace cosas raras. No se pueden sacar (es «Premium»).
         */
        quarantine: z.array(z.object({ name: z.string().regex(/^[\p{L}\p{N} _().-]+$/u).max(80), reason: shortText })).optional(),
        /**
         * Alarma de *scareware* (nivel 11): desde `afterMs`, la app se pone en rojo con muchas «amenazas» y una cuenta atrás
         * que vuelve a empezar al llegar a cero. Es mentira a propósito: al acabar la cuenta no pasa nada.
         */
        alarm: z
          .object({
            afterMs: z.number().int().min(0).max(MAX_GAME_MS),
            threats: z.number().int().min(1).max(99_999),
            countdownMs: z.number().int().min(10_000).max(600_000),
            title: shortText,
            text: shortText,
          })
          .optional(),
        /** Conexiones de red de los programas del PC (pestaña Red). Los dominios son inventados. */
        connections: z
          .array(
            z.object({
              process: shortText,
              host: z
                .string()
                .regex(/^[a-z0-9.-]+$/)
                .max(80)
                .refine((v) => FICTIONAL_DOMAIN.test(v), "El dominio debe terminar en .example o .test"),
              sent: shortText,
            }),
          )
          .optional(),
      })
      .optional(),
    /**
     * Sustos (nivel 11): un reproductor de vídeo se abre solo durante `durationMs`, no se puede cerrar ni parar y no deja tocar nada.
     * Al entrar al nivel siempre se avisa de los sonidos y de la fotosensibilidad, y se puede jugar sin sonido o sin vídeo.
     */
    scares: z
      .array(z.object({ afterMs: z.number().int().min(0).max(MAX_GAME_MS), durationMs: z.number().int().min(3000).max(90_000), scare: z.enum(SCARES) }))
      .max(3)
      .optional(),
    /**
     * Informe para denunciar un programa: pruebas de verdad y otras que lo parecen. Con `min` buenas se puede denunciar
     * (si se cumple `requires`); cada prueba falsa marcada resta `wrongCost`, y una denuncia que no basta, `failCost`.
     */
    evidence: z
      .object({
        program: id,
        min: z.number().int().min(1).max(10),
        wrongCost: z.number().int().max(0),
        failCost: z.number().int().max(0),
        requires: z.array(conditionSchema).optional(),
        /** Lo que se le dice al jugador si aún no se cumple `requires`. */
        requiresText: shortText.optional(),
        items: z.array(z.object({ id, text: shortText, valid: z.boolean() })).min(2).max(12),
      })
      .optional(),
    /**
     * Tickets de soporte (tomo 3): el trabajo llega por aquí, no por el chat. Un ticket se cierra cuando se cumple
     * `doneWhen` (si no, quien lo abrió dice `pending`), o eligiendo la respuesta buena si pide una decisión (`replies`).
     */
    tickets: z
      .array(
        z
          .object({
            id,
            from: id,
            subject: shortText,
            body: text,
            priority: z.enum(TICKET_PRIORITIES),
            /** Cuándo se abrió, tal como sale en la lista («Viernes 18:02»). Sin `afterMs`, ya está al empezar. */
            openedAt: shortText,
            afterMs: z.number().int().min(0).max(MAX_GAME_MS).optional(),
            doneWhen: z.array(conditionSchema).min(1).optional(),
            pending: shortText.optional(),
            replies: z
              .array(z.object({ id, text, ok: z.boolean(), cost: z.number().int().max(0).optional(), reason: shortText.optional(), answer: text, effects: z.array(effectSchema).optional() }))
              .min(2)
              .optional(),
            /** Lo que contesta quien lo abrió al cerrarlo. */
            thanks: text.optional(),
          })
          .refine((t) => (t.doneWhen === undefined) !== (t.replies === undefined), "Un ticket se cierra con doneWhen o con replies, no con los dos")
          .refine((t) => t.doneWhen === undefined || t.pending !== undefined, "Un ticket con doneWhen necesita pending"),
      )
      .optional(),
    /**
     * Visor de registros de seguridad (tomo 3): eventos de toda la oficina y el cortafuegos. Todo es simulado.
     * `atMs`: cuándo pasó, en ms desde el inicio de la partida (negativo: antes de empezar). Los futuros aparecen al llegar su hora.
     */
    /**
     * Wifi y VPN (tomo 3): las redes que ve el portátil. La falsa (`legit: false`) suele ser abierta, con más señal
     * y con un portal que pide la cuenta del trabajo. Todo es simulado: no se escribe ninguna contraseña.
     */
    /**
     * Mapa de red (tomo 3): los aparatos de la oficina y en qué red está cada uno. Los «conectados» (`iot`: freidora,
     * tele, cámara…) deben ir en la red de invitados, con contraseña propia y actualizados. Todo es simulado.
     */
    /**
     * Línea de tiempo (tomo 3): tarjetas con cosas que pasaron, sin hora. Las que tienen `step` son la intrusión y van
     * en ese orden; las demás sobran y se descartan. Las horas se buscan en el visor de registros.
     */
    timeline: z
      .object({
        cards: z.array(z.object({ id, text: shortText, step: z.number().int().min(1).max(20).optional() })).min(3),
        /** Comprobar una línea que no está bien resta esto. */
        checkCost: z.number().int().max(0),
        /** Lo que se descubre al resolverla. */
        solvedText: text,
      })
      .refine((t) => {
        const steps = t.cards.flatMap((c) => (c.step === undefined ? [] : [c.step])).sort((a, b) => a - b);
        return steps.length >= 2 && steps.every((s, i) => s === i + 1);
      }, "Los pasos de la línea de tiempo van del 1 en adelante, sin saltos ni repetidos")
      .optional(),
    lan: z
      .object({
        officeLabel: shortText,
        guestLabel: shortText,
        gadgets: z
          .array(
            z.object({
              id,
              name: shortText,
              kind: z.enum(["router", "server", "pc", "printer", "fryer", "tv", "camera", "coffee"]),
              zone: z.enum(["office", "guest"]),
              iot: z.boolean(),
              vendor: shortText,
              addedBy: shortText,
              /** Versión instalada y, si hay una nueva, cuál. */
              firmware: shortText,
              latest: shortText.optional(),
              defaultPassword: z.boolean(),
              /** Con qué habla por la red, como sale en su ficha. */
              traffic: text,
              /** Moverlo a invitados resta (lo necesita la oficina), con lo que dice quien se queda sin él. */
              guestCost: z.number().int().max(0).optional(),
            }),
          )
          .min(2),
        /**
         * El aparato `gadget` está controlado por el atacante: a `warnMs` avisa de tráfico raro y a `afterMs` entra en el
         * servidor (resta `cost`). Si sigue en la red de la oficina `loseAfterMs` después, se pierde.
         */
        intrusion: z
          .object({ gadget: id, warnMs: z.number().int().min(1000).max(MAX_GAME_MS), afterMs: z.number().int().min(1000).max(MAX_GAME_MS), cost: z.number().int().max(0), loseAfterMs: z.number().int().min(1000).max(MAX_GAME_MS), warning: text, breach: text })
          .optional(),
      })
      .optional(),
    wifi: z
      .object({
        /** Red a la que está conectado al empezar (si falta, a ninguna). */
        startOn: id.optional(),
        vpnName: shortText,
        networks: z
          .array(
            z.object({
              id,
              ssid: shortText,
              security: z.enum(["wpa2", "open"]),
              /** Barras de señal, de 1 a 4. */
              signal: z.number().int().min(1).max(4),
              /** Nombre del aparato que la emite, como lo enseñan los detalles. */
              emitter: shortText,
              detail: text,
              legit: z.boolean(),
              /** No es nuestra y no tenemos la clave: no se puede conectar. */
              noKey: z.boolean().optional(),
              /** Conectarse resta (solo la primera vez). */
              cost: z.number().int().max(0).optional(),
              /** Portal que pide iniciar sesión antes de dejar navegar. Iniciar sesión entrega la cuenta de `account`. */
              portal: z.object({ title: shortText, text, account: id, cost: z.number().int().max(0), loseAfterMs: z.number().int().min(1000).max(MAX_GAME_MS).optional() }).optional(),
            }),
          )
          .min(2),
        /**
         * Alguien de la oficina ya puso su contraseña en el portal de la red falsa: si a `afterMs` sigue sin cambiarla,
         * el atacante entra con ella.
         */
        leaked: z.object({ account: id, afterMs: z.number().int().min(1000).max(MAX_GAME_MS), cost: z.number().int().max(0), loseAfterMs: z.number().int().min(1000).max(MAX_GAME_MS).optional() }).optional(),
        /** Avisar de una red buena resta esto. */
        reportCost: z.number().int().max(0),
      })
      .optional(),
    siem: z
      .object({
        name: shortText,
        addresses: z
          .array(z.object({ id, ip: fictionalIpSchema, owner: shortText, place: shortText, malicious: z.boolean(), cost: z.number().int().max(0) }))
          .min(1),
        events: z.array(
          z.object({
            id,
            atMs: z.number().int().min(-WEEK_MS).max(MAX_GAME_MS),
            kind: z.enum(SIEM_EVENT_KINDS),
            account: id.optional(),
            address: id.optional(),
            detail: shortText,
            /** Lo es de verdad: marcarlo cuenta como hallazgo. Marcar uno normal resta `flagCost`. */
            suspicious: z.boolean().optional(),
          }),
        ),
        flagCost: z.number().int().max(0),
        /**
         * Ataque que prueba una contraseña típica en muchas cuentas, una tras otra: un intento cada `everyMs`
         * desde `startMs` (negativo: ya había empezado), hasta que se bloquea la dirección.
         */
        spray: z
          .object({ address: id, accounts: z.array(id).min(1), startMs: z.number().int().min(-WEEK_MS).max(0), everyMs: z.number().int().min(1000).max(600_000), detail: shortText })
          .optional(),
        /**
         * Cuentas que el ataque consigue abrir a `afterMs` si la dirección sigue sin bloquear y la cuenta sigue
         * con la contraseña débil y sin verificación en dos pasos.
         */
        breaches: z.array(z.object({ account: id, afterMs: z.number().int().min(1000).max(MAX_GAME_MS), cost: z.number().int().max(0), loseAfterMs: z.number().int().min(1000).max(MAX_GAME_MS).optional() })).optional(),
        /**
         * Cuentas bloqueadas por demasiados intentos fallidos desde `atMs`. Cada intento del ataque renueva el bloqueo
         * (`lockMs` desde el último): solo se puede quitar cuando la dirección del ataque está bloqueada.
         */
        lockouts: z.array(z.object({ account: id, atMs: z.number().int().min(-WEEK_MS).max(0), lockMs: z.number().int().min(60_000).max(MAX_GAME_MS) })).optional(),
      })
      .optional(),
    /** Lo que cuenta el jefe al empezar, paso a paso. `highlight` señala una app del escritorio. */
    briefing: z.array(z.object({ from: id, text, highlight: z.enum(GUIDE_APPS).optional(), sticker: z.enum(STICKERS).optional() })).min(1),
    initialState: z.object({
      machines: z
        .array(
          z.object({
            id,
            name: shortText,
            ip: fictionalIpSchema,
            status: z.enum(["clean", "infected", "encrypted"]),
            patched: z.boolean(),
          }),
        )
        .min(1),
      backups: z.array(z.object({ id, machine: id, label: shortText, valid: z.boolean() })),
      /** Infecciones que ya existen al empezar (por ejemplo, en "Lunes negro"). */
      infections: z.array(z.object({ threat: id, machine: id })).optional(),
    }),
    /** Red de la oficina. Si el caso la trae, el PC tiene las apps Red y Terminal. */
    network: z
      .object({
        /** Los tres primeros números de la red, acabados en punto: «192.168.10.». */
        prefix: z.string().regex(/^(192\.168|10\.\d{1,3})\.\d{1,3}\.$/),
        devices: z
          .array(
            z.object({
              id,
              name: shortText,
              host: id,
              kind: z.enum(DEVICE_KINDS),
              ip: fictionalIpSchema,
              /** Dirección apuntada para su nombre: es donde la buscan los demás. Si falta, la actual. */
              dnsIp: fictionalIpSchema.optional(),
              /** Últimos números que le corresponden. Solo se puede cambiar la IP de los aparatos que lo tienen. */
              ipRange: z.object({ from: z.number().int().min(1).max(254), to: z.number().int().min(1).max(254) }).optional(),
            }),
          )
          .min(1),
      })
      .optional(),
    /** Cuentas de la empresa y quién ha entrado con ellas. Si el caso las trae, el PC tiene la app Cuentas. */
    access: z
      .object({
        accounts: z
          .array(
            z.object({
              id,
              name: shortText,
              role: shortText,
              kind: z.enum(ACCOUNT_KINDS),
              /** Tomo 3: fuerza de la contraseña, verificación en dos pasos, si es administradora y cuándo cambió la contraseña. */
              password: z.enum(PASSWORD_STRENGTHS).optional(),
              mfa: z.boolean().optional(),
              admin: z.boolean().optional(),
              passwordAge: shortText.optional(),
            }),
          )
          .min(1),
        log: z.array(
          z.object({
            time: shortText,
            account: id,
            ip: fictionalIpSchema,
            place: shortText,
            ok: z.boolean(),
            /** Aparece durante la partida: ms desde el inicio, o desde que se bloquea la cuenta `afterBlocked`. */
            afterMs: z.number().int().min(0).max(MAX_GAME_MS).optional(),
            afterBlocked: id.optional(),
            /** Aparece `afterMs` después de que alguien dé la contraseña de esta cuenta. */
            afterCompromised: id.optional(),
          }),
        ),
        /** Mensajes que llegan solo mientras el intruso sigue dentro. Ordenados por tiempo. */
        warnings: z.array(z.object({ afterMs: z.number().int().min(0), from: id, text, sticker: z.enum(STICKERS).optional() })),
        /** Si a esta hora sigue dentro, se lleva los datos. */
        theft: z.object({ afterMs: z.number().int().min(1000).max(MAX_GAME_MS), title: shortText, text }).optional(),
      })
      .optional(),
    /** Gusano que salta solo entre equipos. Empieza en los que tienen `status: "infected"`; los actualizados no se contagian. */
    worm: z
      .object({
        name: shortText,
        firstJumpMs: z.number().int().min(1000).max(MAX_GAME_MS),
        everyMs: z.number().int().min(1000).max(MAX_GAME_MS),
        /** Equipos que puede contagiar, por orden. `cost` son los puntos que resta y el mensaje es la queja en el grupo. */
        targets: z
          .array(z.object({ machine: id, cost: z.number().int().max(0), from: id, text, sticker: z.enum(STICKERS).optional() }))
          .min(1),
      })
      .optional(),
    emails: z.array(
      z.object({
        id,
        from: z.object({ name: shortText, address: fictionalEmail }),
        to: fictionalEmail,
        subject: shortText,
        receivedAt: shortText,
        body: text,
        links: z.array(z.object({ id, text: shortText, href: fictionalUrl })).optional(),
        attachments: z.array(id).optional(),
      }),
    ),
    files: z.array(
      z.object({
        id,
        name: z.string().regex(/^[\p{L}\p{N} _().-]+$/u).max(80),
        folder: z.enum(FOLDERS),
        size: shortText,
        /** Cuándo se abrió por última vez: sale en Propiedades. */
        lastOpened: shortText.optional(),
        content: text.optional(),
        threat: id.optional(),
      }),
    ),
    threats: z.array(
      z.object({
        id,
        type: z.enum(THREAT_TYPES),
        name: shortText,
        process: shortText,
        encryptAfterMs: z.number().int().min(1000).max(MAX_GAME_MS).optional(),
        /** Si el equipo sigue conectado pasado este tiempo, el virus salta a otro: aviso y penalización. Con `loseReason`, además se pierde. */
        spread: z.object({ afterMs: z.number().int().min(1000).max(MAX_GAME_MS), title: shortText, text, loseReason: shortText.optional() }).optional(),
        /** Síntomas visibles tras la infección: un aviso del sistema (`title`) o un mensaje de un personaje (`from`). */
        symptoms: z
          .array(
            z
              .object({
                afterMs: z.number().int().min(0),
                title: shortText.optional(),
                from: id.optional(),
                text,
                sticker: z.enum(STICKERS).optional(),
                /** Solo sale si el equipo sigue conectado a la red. */
                whileConnected: z.boolean().optional(),
                /** El mensaje va al grupo de la oficina, no al chat del jefe. */
                group: z.boolean().optional(),
              })
              .refine((s) => (s.title === undefined) !== (s.from === undefined), "Indica title o from, no los dos")
              .refine((s) => s.sticker === undefined || s.from !== undefined, "Un sticker necesita un personaje (from)")
              .refine((s) => !s.group || s.from !== undefined, "Un mensaje al grupo necesita un personaje (from)"),
          )
          .optional(),
      }),
    ),
    rules: z.array(ruleSchema),
    objectives: z
      .array(
        z.object({
          id,
          text: shortText,
          required: z.boolean(),
          /** Se marca y se desmarca solo, según se cumplan estas condiciones. */
          doneWhen: z.array(conditionSchema).min(1).optional(),
          /**
           * Solo aparece cuando se cumplen estas condiciones, y ya no se va (por ejemplo, «limpia tu PC» si se abrió el virus).
           * Mientras no aparece, no hace falta para ganar.
           */
          showWhen: z.array(conditionSchema).min(1).optional(),
          /**
           * Desaparece cuando se cumplen estas condiciones, y ya no vuelve: ya no se puede hacer y otro objetivo
           * ocupa su sitio (por ejemplo, «avisa a Lucía» se cambia por «protege su cuenta» si ya dio la contraseña).
           */
          hideWhen: z.array(conditionSchema).min(1).optional(),
          /** Mensaje que llega al chat cuando este pasa a ser el siguiente objetivo por hacer. */
          guide: z.object({ from: id, text }).optional(),
        }),
      )
      .min(1),
    /** Señales de alarma del caso y qué acción del jugador demuestra que las vio. */
    signals: z.array(z.object({ id, text: shortText, foundBy: z.object({ action: z.enum(RULE_ACTIONS), target: id }) })),
    hints: z.array(z.object({ text, when: z.array(conditionSchema).optional() })).min(1),
    debrief: z.array(text).min(1),
  })
  .superRefine((c, ctx) => {
    // Todo lo que se menciona tiene que existir: así un caso mal escrito falla al cargarlo, no en mitad de la partida.
    const sets = {
      machine: new Set(c.initialState.machines.map((m) => m.id)),
      threat: new Set(c.threats.map((t) => t.id)),
      file: new Set(c.files.map((f) => f.id)),
      email: new Set(c.emails.map((e) => e.id)),
      link: new Set(
        [...c.emails.flatMap((e) => e.links ?? []), ...(c.sms ?? []).flatMap((m) => (m.link ? [m.link] : [])), ...(c.groupChat?.script ?? []).flatMap(scriptLinks)].map((l) => l.id),
      ),
      sms: new Set(c.sms?.map((m) => m.id)),
      prompt: new Set(c.chatPrompts?.map((p) => p.id)),
      chatReply: new Set(c.chatPrompts?.flatMap((p) => p.replies.map((r) => r.id))),
      backup: new Set(c.initialState.backups.map((b) => b.id)),
      objective: new Set(c.objectives.map((o) => o.id)),
      character: new Set(c.characters.map((ch) => ch.id)),
      device: new Set(c.network?.devices.map((d) => d.id)),
      account: new Set(c.access?.accounts.map((a) => a.id)),
      program: new Set(c.programs?.map((p) => p.id)),
      evidence: new Set(c.evidence?.items.map((e) => e.id)),
      payment: new Set(c.payments?.map((p) => p.id)),
      contact: new Set(c.contacts?.map((p) => p.id)),
      call: new Set(c.calls?.map((p) => p.id)),
      reply: new Set(c.calls?.flatMap((p) => p.steps.flatMap((s) => s.replies?.map((r) => r.id) ?? []))),
      ticket: new Set(c.tickets?.map((t) => t.id)),
      ticketReply: new Set(c.tickets?.flatMap((t) => t.replies?.map((r) => r.id) ?? [])),
      address: new Set(c.siem?.addresses.map((a) => a.id)),
      event: new Set(c.siem?.events.map((e) => e.id)),
      network: new Set(c.wifi?.networks.map((n) => n.id)),
      gadget: new Set(c.lan?.gadgets.map((g) => g.id)),
      card: new Set(c.timeline?.cards.map((x) => x.id)),
      thread: new Set(c.characters.filter((ch) => ch.number !== undefined).map((ch) => ch.id)),
    };
    const check = (kind: keyof typeof sets, value: string, path: (string | number)[]) => {
      if (!sets[kind].has(value)) ctx.addIssue({ code: "custom", message: `No existe ${kind} "${value}"`, path });
    };
    const ACTION_TARGET: Partial<Record<ActionType, keyof typeof sets>> = {
      OPEN_EMAIL: "email",
      INSPECT_SENDER: "email",
      REPORT_EMAIL: "email",
      DELETE_EMAIL: "email",
      INSPECT_LINK: "link",
      CLICK_LINK: "link",
      OPEN_FILE: "file",
      VIEW_FILE_PROPERTIES: "file",
      SCAN: "machine",
      ISOLATE: "machine",
      PAY_RANSOM: "machine",
      REPORT_INCIDENT: "machine",
      QUARANTINE: "threat",
      RESTORE_BACKUP: "backup",
      RECONNECT: "machine",
      NET_SCAN: "machine",
      PING: "device",
      SET_IP: "device",
      BLOCK_ACCOUNT: "account",
      SECURE_ACCOUNT: "account",
      CLEAN_MACHINE: "machine",
      PATCH_MACHINE: "machine",
      APPROVE_PAYMENT: "payment",
      REJECT_PAYMENT: "payment",
      CALL: "contact",
      REPLY: "reply",
      HANG_UP: "call",
      OPEN_SMS: "sms",
      REPORT_SMS: "sms",
      DELETE_SMS: "sms",
      REPORT_LINK: "link",
      CHAT_REPLY: "chatReply",
      AV_SCAN: "machine",
      AV_CHECK_LINK: "link",
      MFA_APPROVE: "account",
      MFA_DENY: "account",
      INSPECT_PROGRAM: "program",
      MARK_EVIDENCE: "evidence",
      DENOUNCE_PROGRAM: "program",
      ENABLE_PROGRAM: "program",
      UNINSTALL_PROGRAM: "program",
      REPORT_DATA_LEAK: "machine",
      CLOSE_TICKET: "ticket",
      TICKET_REPLY: "ticketReply",
      BLOCK_ADDRESS: "address",
      UNBLOCK_ADDRESS: "address",
      FLAG_EVENT: "event",
      BLOCK_CHAT: "thread",
      UNLOCK_ACCOUNT: "account",
      INSPECT_NETWORK: "network",
      WIFI_CONNECT: "network",
      REPORT_NETWORK: "network",
      PORTAL_LOGIN: "network",
      INSPECT_DEVICE: "gadget",
      MOVE_TO_GUEST: "gadget",
      MOVE_TO_OFFICE: "gadget",
      CHANGE_DEVICE_PASSWORD: "gadget",
      UPDATE_DEVICE: "gadget",
      TIMELINE_ADD: "card",
      TIMELINE_DISCARD: "card",
      TIMELINE_REMOVE: "card",
      TIMELINE_UP: "card",
      TIMELINE_DOWN: "card",
      FORCE_PASSWORD_RESET: "account",
      ENABLE_MFA: "account",
    };
    const checkTarget = (action: ActionType, target: string, path: (string | number)[]) => {
      const kind = ACTION_TARGET[action];
      if (kind) check(kind, target, path);
    };
    const checkCondition = (cond: Condition, path: (string | number)[]) => {
      if ("machine" in cond) check("machine", cond.machine, path);
      if ("threat" in cond) check("threat", cond.threat, path);
      if ("objective" in cond) check("objective", cond.objective, path);
      if ("device" in cond) check("device", cond.device, path);
      if ("account" in cond) check("account", cond.account, path);
      if ("network" in cond) check("network", cond.network, path);
      if ("gadget" in cond) check("gadget", cond.gadget, path);
      if ("payment" in cond) check("payment", cond.payment, path);
      if ("call" in cond) check("call", cond.call, path);
      if ("sms" in cond) check("sms", cond.sms, path);
      if ("prompt" in cond) check("prompt", cond.prompt, path);
      if ("link" in cond) check("link", cond.link, path);
      if ("program" in cond) check("program", cond.program, path);
      if ("ticket" in cond) check("ticket", cond.ticket, path);
      if ("address" in cond) check("address", cond.address, path);
      if ("event" in cond) check("event", cond.event, path);
      if ("thread" in cond) check("thread", cond.thread, path);
    };
    const checkEffect = (e: Effect, path: (string | number)[]) => {
      if (e.effect === "INFECT") {
        check("threat", e.threat, path);
        check("machine", e.machine, path);
      }
      if (e.effect === "COMPLETE_OBJECTIVE") check("objective", e.objective, path);
      if (e.effect === "MESSAGE") {
        check("character", e.from, path);
        if (e.thread !== undefined) check("thread", e.thread, path);
        if (e.thread !== undefined && e.group) ctx.addIssue({ code: "custom", message: "Un mensaje va al grupo o a un número, no a los dos", path });
      }
      if (e.effect === "COMPROMISE_ACCOUNT") check("account", e.account, path);
    };

    check("machine", c.playerMachine, ["playerMachine"]);
    c.tickets?.forEach((t, i) => {
      check("character", t.from, ["tickets", i, "from"]);
      t.doneWhen?.forEach((cond, j) => checkCondition(cond, ["tickets", i, "doneWhen", j]));
      t.replies?.forEach((r) => r.effects?.forEach((e) => checkEffect(e, ["tickets", i, "replies"])));
      if (t.replies && t.replies.filter((r) => r.ok).length !== 1) ctx.addIssue({ code: "custom", message: "Cada ticket con respuestas necesita una sola buena", path: ["tickets", i] });
    });
    if (c.lan) {
      const intrusion = c.lan.intrusion;
      if (intrusion) {
        check("gadget", intrusion.gadget, ["lan", "intrusion"]);
        if (intrusion.warnMs >= intrusion.afterMs) ctx.addIssue({ code: "custom", message: "El aviso va antes de la intrusión", path: ["lan", "intrusion"] });
      }
      c.lan.gadgets.forEach((g, i) => {
        if (g.kind === "router" && g.zone !== "office") ctx.addIssue({ code: "custom", message: "El router está en la red de la oficina", path: ["lan", "gadgets", i] });
        if (g.iot && g.guestCost !== undefined) ctx.addIssue({ code: "custom", message: "Un aparato conectado no resta al pasarlo a invitados", path: ["lan", "gadgets", i] });
      });
    }
    if (c.wifi) {
      if (c.wifi.startOn) check("network", c.wifi.startOn, ["wifi", "startOn"]);
      c.wifi.networks.forEach((n, i) => {
        if (n.portal) check("account", n.portal.account, ["wifi", "networks", i, "portal"]);
        if (n.legit && n.portal) ctx.addIssue({ code: "custom", message: "Una red buena no pide la cuenta del trabajo", path: ["wifi", "networks", i] });
      });
      if (c.wifi.leaked) check("account", c.wifi.leaked.account, ["wifi", "leaked"]);
      if (!c.wifi.networks.some((n) => n.legit && !n.noKey)) ctx.addIssue({ code: "custom", message: "Tiene que haber una red buena a la que conectarse", path: ["wifi"] });
    }
    if (c.siem) {
      c.siem.events.forEach((e, i) => {
        if (e.account) check("account", e.account, ["siem", "events", i]);
        if (e.address) check("address", e.address, ["siem", "events", i]);
      });
      if (c.siem.spray) {
        check("address", c.siem.spray.address, ["siem", "spray"]);
        c.siem.spray.accounts.forEach((a) => check("account", a, ["siem", "spray"]));
        if (!c.siem.addresses.find((a) => a.id === c.siem?.spray?.address)?.malicious) ctx.addIssue({ code: "custom", message: "El ataque tiene que venir de una dirección maliciosa", path: ["siem", "spray"] });
      }
      c.siem.lockouts?.forEach((l, i) => {
        check("account", l.account, ["siem", "lockouts", i]);
        if (!c.siem?.spray?.accounts.includes(l.account)) ctx.addIssue({ code: "custom", message: "Solo el ataque bloquea cuentas: tiene que estar en spray.accounts", path: ["siem", "lockouts", i] });
      });
      c.siem.breaches?.forEach((b, i) => {
        check("account", b.account, ["siem", "breaches", i]);
        if (!c.siem?.spray) ctx.addIssue({ code: "custom", message: "Una cuenta abierta por el ataque necesita spray", path: ["siem", "breaches", i] });
        if (c.access?.accounts.find((a) => a.id === b.account)?.password !== "weak") ctx.addIssue({ code: "custom", message: "El ataque solo abre cuentas con contraseña débil", path: ["siem", "breaches", i] });
      });
    }
    c.access?.log.forEach((e, i) => {
      check("account", e.account, ["access", "log", i]);
      if (e.afterBlocked) check("account", e.afterBlocked, ["access", "log", i]);
      if (e.afterCompromised) check("account", e.afterCompromised, ["access", "log", i]);
    });
    c.access?.warnings.forEach((w, i) => check("character", w.from, ["access", "warnings", i]));
    if (c.mfa) check("account", c.mfa.account, ["mfa", "account"]);
    c.programs?.forEach((p, i) => {
      p.uninstallRequires?.forEach((cond, j) => checkCondition(cond, ["programs", i, "uninstallRequires", j]));
      if (p.disguise && p.active) ctx.addIssue({ code: "custom", message: "Un programa disfrazado tiene que empezar desactivado", path: ["programs", i] });
    });
    if ((c.programs?.filter((p) => p.app === "security").length ?? 0) > 1) ctx.addIssue({ code: "custom", message: "Solo un programa puede ser la app Seguridad", path: ["programs"] });
    if (c.ransomNote && !c.threats.some((t) => t.type === "ransomware"))
      ctx.addIssue({ code: "custom", message: "Una nota de rescate necesita un ransomware", path: ["ransomNote"] });
    if (c.evidence) {
      check("program", c.evidence.program, ["evidence", "program"]);
      c.evidence.requires?.forEach((cond, i) => checkCondition(cond, ["evidence", "requires", i]));
      const valid = c.evidence.items.filter((e) => e.valid).length;
      if (valid < c.evidence.min) ctx.addIssue({ code: "custom", message: "El informe tiene menos pruebas buenas que las que pide", path: ["evidence", "min"] });
      if (valid === c.evidence.items.length) ctx.addIssue({ code: "custom", message: "El informe necesita alguna prueba falsa", path: ["evidence", "items"] });
    }
    if (c.access?.theft && c.scoring.theft === undefined)
      ctx.addIssue({ code: "custom", message: "Un robo de datos necesita scoring.theft", path: ["scoring"] });
    if (c.rules.some((r) => r.when.action === "AV_CHECK_LINK") && !c.antivirus) ctx.addIssue({ code: "custom", message: "AV_CHECK_LINK necesita antivirus", path: ["rules"] });
    c.contacts?.forEach((contact, i) =>
      contact.calls.forEach((entry, j) => {
        check("call", entry.call, ["contacts", i, "calls", j]);
        entry.when?.forEach((cond) => checkCondition(cond, ["contacts", i, "calls", j]));
      }),
    );
    c.calls?.forEach((call, i) => {
      check("character", "alex", ["characters"]);
      check("character", call.with, ["calls", i, "with"]);
      call.incoming?.when.forEach((cond) => checkCondition(cond, ["calls", i, "incoming"]));
      call.steps.forEach((step, j) => {
        for (const line of [...step.lines, ...(step.replies ?? []).flatMap((r) => r.lines)]) check("character", line.from, ["calls", i, "steps", j]);
        if (step.replies && step.replies.filter((r) => r.ok).length !== 1) ctx.addIssue({ code: "custom", message: "Cada paso necesita una sola respuesta buena", path: ["calls", i, "steps", j] });
        if (!step.replies && j < call.steps.length - 1) ctx.addIssue({ code: "custom", message: "Solo el último paso puede no tener respuestas", path: ["calls", i, "steps", j] });
      });
    });
    c.chatPrompts?.forEach((p, i) => {
      check("character", "alex", ["characters"]);
      p.when?.forEach((cond) => checkCondition(cond, ["chatPrompts", i, "when"]));
      const lines = [...p.lines, ...p.replies.flatMap((r) => r.lines), ...(p.deadline?.lines ?? []), ...(p.nudge?.lines ?? [])];
      if (p.thread !== undefined) check("thread", p.thread, ["chatPrompts", i, "thread"]);
      if (p.thread !== undefined && p.group) ctx.addIssue({ code: "custom", message: "Una pregunta va al grupo o a un número, no a los dos", path: ["chatPrompts", i] });
      for (const line of lines) check("character", line.from, ["chatPrompts", i]);
      [...p.replies.flatMap((r) => r.effects ?? []), ...(p.deadline?.effects ?? [])].forEach((e) => checkEffect(e, ["chatPrompts", i]));
      if (p.replies.filter((r) => r.ok).length !== 1) ctx.addIssue({ code: "custom", message: "Cada pregunta necesita una sola respuesta buena", path: ["chatPrompts", i] });
      if (p.group && (c.groupChat === undefined || c.groupChat.locked !== undefined)) ctx.addIssue({ code: "custom", message: "Una pregunta en el grupo necesita el grupo abierto", path: ["chatPrompts", i] });
    });
    if (c.rules.some((r) => r.when.action === "AV_SCAN") && !c.antivirus) ctx.addIssue({ code: "custom", message: "AV_SCAN necesita antivirus", path: ["rules"] });
    // Si el antivirus sustituye a Seguridad, la guía no puede señalar una app que no está en el escritorio.
    if (c.antivirus?.takesOverSecurity && c.briefing.some((b) => b.highlight === "security"))
      ctx.addIssue({ code: "custom", message: "Seguridad está oculta: señala el antivirus", path: ["briefing"] });
    c.worm?.targets.forEach((t, i) => {
      check("machine", t.machine, ["worm", "targets", i]);
      check("character", t.from, ["worm", "targets", i]);
    });
    c.groupChat?.script?.forEach((m, i) => check("character", m.from, ["groupChat", "script", i]));
    const groupOpen = c.groupChat !== undefined && c.groupChat.locked === undefined;
    if (!groupOpen && (c.briefingStyle === "group" || c.worm)) ctx.addIssue({ code: "custom", message: "Este caso necesita el chat de grupo abierto", path: ["groupChat"] });
    c.objectives.forEach((o, i) => {
      o.doneWhen?.forEach((cond, j) => checkCondition(cond, ["objectives", i, "doneWhen", j]));
      o.showWhen?.forEach((cond, j) => checkCondition(cond, ["objectives", i, "showWhen", j]));
      o.hideWhen?.forEach((cond, j) => checkCondition(cond, ["objectives", i, "hideWhen", j]));
      if (o.guide) check("character", o.guide.from, ["objectives", i, "guide", "from"]);
    });
    if (c.network) check("device", c.playerMachine, ["network", "devices"]);
    c.briefing.forEach((b, i) => check("character", b.from, ["briefing", i, "from"]));
    c.initialState.backups.forEach((b, i) => check("machine", b.machine, ["initialState", "backups", i]));
    c.initialState.infections?.forEach((inf, i) => {
      check("threat", inf.threat, ["initialState", "infections", i]);
      check("machine", inf.machine, ["initialState", "infections", i]);
    });
    c.emails.forEach((e, i) => e.attachments?.forEach((a, j) => check("file", a, ["emails", i, "attachments", j])));
    c.files.forEach((f, i) => f.threat && check("threat", f.threat, ["files", i, "threat"]));
    c.rules.forEach((r, i) => {
      checkTarget(r.when.action, r.when.target, ["rules", i, "when"]);
      r.if?.forEach((cond, j) => checkCondition(cond, ["rules", i, "if", j]));
      [...r.then, ...(r.else ?? [])].forEach((e, j) => checkEffect(e, ["rules", i, "effects", j]));
    });
    c.signals.forEach((s, i) => checkTarget(s.foundBy.action, s.foundBy.target, ["signals", i, "foundBy"]));
    c.hints.forEach((h, i) => h.when?.forEach((cond, j) => checkCondition(cond, ["hints", i, "when", j])));
    c.threats.forEach((t, i) => {
      t.symptoms?.forEach((s, j) => s.from && check("character", s.from, ["threats", i, "symptoms", j, "from"]));
      if (t.spread && c.scoring.spread === undefined)
        ctx.addIssue({ code: "custom", message: "Una amenaza con spread necesita scoring.spread", path: ["scoring"] });
      if (t.type === "ransomware" && t.encryptAfterMs === undefined)
        ctx.addIssue({ code: "custom", message: "Un ransomware necesita encryptAfterMs", path: ["threats", i] });
    });
  });

export type CaseData = z.infer<typeof caseSchema>;
export type CaseEmail = CaseData["emails"][number];
export type CaseFile = CaseData["files"][number];
export type CaseDevice = NonNullable<CaseData["network"]>["devices"][number];
export type CaseAccount = NonNullable<CaseData["access"]>["accounts"][number];
export type AccessEntry = NonNullable<CaseData["access"]>["log"][number];
export type CasePayment = NonNullable<CaseData["payments"]>[number];
export type CaseContact = NonNullable<CaseData["contacts"]>[number];
export type CaseThreat = CaseData["threats"][number];
export type CaseSms = NonNullable<CaseData["sms"]>[number];
export type CaseAntivirus = NonNullable<CaseData["antivirus"]>;
export type CaseLink = z.infer<typeof linkSchema>;
export type CasePhoto = z.infer<typeof photoSchema>;
export type CaseProgram = NonNullable<CaseData["programs"]>[number];
export type CaseQr = NonNullable<CasePhoto["qrs"]>[number];
export type PhotoId = (typeof PHOTOS)[number];

/** Enlaces de los QR de la foto de un mensaje del grupo. */
export function scriptLinks(message: { photo?: CasePhoto | undefined }): CaseLink[] {
  return (message.photo?.qrs ?? []).map((q) => q.link);
}
export type CaseEvidence = NonNullable<CaseData["evidence"]>;
export type CaseTicket = NonNullable<CaseData["tickets"]>[number];
export type CaseSiem = NonNullable<CaseData["siem"]>;
export type CaseSiemAddress = CaseSiem["addresses"][number];
export type CaseWifi = NonNullable<CaseData["wifi"]>;
export type CaseWifiNetwork = CaseWifi["networks"][number];
export type CaseLan = NonNullable<CaseData["lan"]>;
export type CaseGadget = CaseLan["gadgets"][number];
export type CaseTimelineCard = NonNullable<CaseData["timeline"]>["cards"][number];
