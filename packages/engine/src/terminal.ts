/**
 * Terminal simulada. Es un intérprete propio con una lista cerrada de comandos:
 * compara texto y devuelve texto. Nunca ejecuta nada, ni lee archivos, ni usa la red del jugador.
 */
import { type ActionType, type CaseData, type CaseFile, FOLDERS, fictionalIpSchema } from "@hle/shared";
import { isPlayerOnline, resolveHost, respondersAt } from "./network.ts";
import type { GameState } from "./state.ts";

export type Folder = (typeof FOLDERS)[number];
export interface TerminalResult {
  lines: string[];
  /** Carpeta en la que queda la terminal. null es la carpeta personal. */
  folder: Folder | null;
  /** Lo que hay que contarle al motor (por ejemplo, que se ha leído un archivo). */
  actions: { type: ActionType; target: string }[];
  clear?: boolean;
}

export const MAX_COMMAND_LENGTH = 200;

const HELP: Record<string, string> = {
  help: "Ver esta lista",
  ls: "Ver qué hay en la carpeta",
  "cd CARPETA": "Entrar en una carpeta (cd .. para salir)",
  "cat ARCHIVO": "Leer un archivo de texto",
  "grep TEXTO ARCHIVO": "Buscar un texto en un archivo",
  ipconfig: "Ver la dirección de este equipo",
  "ping NOMBRE": "Ver si algo responde (vale nombre o IP)",
  scan: "Ver qué aparatos hay en la red",
  clear: "Limpiar la pantalla",
};
export const COMMANDS = Object.keys(HELP).map((c) => c.split(" ")[0]!);

/** Compara sin mayúsculas ni tildes. */
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Separa por espacios y respeta lo que va entre comillas. */
const splitWords = (input: string) => [...input.matchAll(/"([^"]*)"|(\S+)/g)].map((m) => m[1] ?? m[2]!);

/** Archivos visibles: los que están en cuarentena ya no aparecen. */
const visibleFiles = (c: CaseData, s: GameState) => c.files.filter((f) => !(f.threat && s.threats[f.threat]?.removed));

export function runCommand(c: CaseData, s: GameState, folder: Folder | null, input: string): TerminalResult {
  const [rawName = "", ...args] = splitWords(input.slice(0, MAX_COMMAND_LENGTH));
  const reply = (lines: string[], extra: Partial<TerminalResult> = {}): TerminalResult => ({ lines, folder, actions: [], ...extra });

  switch (rawName.toLowerCase()) {
    case "":
      return reply([]);

    case "help":
      return reply(Object.entries(HELP).map(([command, text]) => `${command.padEnd(20)} ${text}`));

    case "clear":
      return reply([], { clear: true });

    case "ls": {
      if (folder === null) return reply(FOLDERS.map((f) => `${f}/`));
      const files = visibleFiles(c, s).filter((f) => f.folder === folder);
      return reply(files.length > 0 ? files.map((f) => `${f.name.padEnd(26)} ${f.size}`) : ["(carpeta vacía)"]);
    }

    case "cd": {
      const target = plain(args[0] ?? "").replace(/\/$/, "");
      if (["", "~", "..", "/"].includes(target)) return reply([], { folder: null });
      const next = FOLDERS.find((f) => plain(f) === target.replace(/^(\.\.|~)\//, ""));
      return next ? reply([], { folder: next }) : reply([`No existe la carpeta «${args[0]}». Escribe ls para ver las que hay.`]);
    }

    case "cat": {
      if (!args[0]) return reply(["Falta el archivo. Ejemplo: cat inventario_red.txt"]);
      const found = readFile(c, s, folder, args[0]);
      return "error" in found ? reply([found.error]) : reply(found.text.split("\n"), { actions: [{ type: "OPEN_FILE", target: found.file.id }] });
    }

    case "grep": {
      const name = args.at(-1);
      if (args.length < 2 || !name) return reply(["Faltan datos. Ejemplo: grep impresora inventario_red.txt"]);
      const found = readFile(c, s, folder, name);
      if ("error" in found) return reply([found.error]);
      const wanted = plain(args.slice(0, -1).join(" "));
      const matches = found.text.split("\n").filter((line) => plain(line).includes(wanted));
      if (matches.length === 0) return reply(["Sin resultados."]);
      return reply(matches, { actions: [{ type: "OPEN_FILE", target: found.file.id }] });
    }

    case "ipconfig": {
      if (!c.network) return reply(["Sin información de red."]);
      if (!isPlayerOnline(c, s)) return reply([OFFLINE]);
      const router = c.network.devices.find((d) => d.kind === "router");
      return reply([
        `Dirección IP . . . : ${s.deviceIps[c.playerMachine]}`,
        "Máscara de red . . : 255.255.255.0",
        `Puerta de enlace . : ${router ? s.deviceIps[router.id] : "-"}`,
        `La red de la oficina es ${c.network.prefix}X`,
      ]);
    }

    case "ping": {
      if (!args[0]) return reply(["Falta a quién. Ejemplo: ping servidor"]);
      return { ...reply([]), ...ping(c, s, args[0].toLowerCase()) };
    }

    case "scan": {
      if (!c.network) return reply(["Sin información de red."]);
      if (!isPlayerOnline(c, s)) return reply([OFFLINE]);
      const { prefix, devices } = c.network;
      const rows = devices.map((d) => {
        const ip = s.deviceIps[d.id]!;
        return `${ip.padEnd(16)} ${d.host.padEnd(15)} ${ip.startsWith(prefix) ? "en la red" : "FUERA DE LA RED"}`;
      });
      return reply([...rows, `${rows.length} aparatos encontrados.`], { actions: [{ type: "NET_SCAN", target: c.playerMachine }] });
    }

    default:
      return reply([`No conozco «${rawName}». Escribe help para ver los comandos.`]);
  }
}

const OFFLINE = "Equipo aislado: sin conexión de red.";

function ping(c: CaseData, s: GameState, target: string): Pick<TerminalResult, "lines" | "actions"> {
  const text = (...lines: string[]) => ({ lines, actions: [] });
  if (!isPlayerOnline(c, s)) return text(OFFLINE);
  const ip = /^[\d.]+$/.test(target) ? target : resolveHost(c, s, target);
  if (!ip) return text(`No se encuentra «${target}». Escribe scan para ver los nombres.`);
  if (!fictionalIpSchema.safeParse(ip).success) return text(`«${ip}» no es una dirección de oficina.`);

  const header = `Haciendo ping a ${target === ip ? ip : `${target} [${ip}]`}:`;
  if (!c.network || !ip.startsWith(c.network.prefix)) return text(header, "Destino inaccesible: esa dirección es de otra red.");
  const responders = respondersAt(c, s, ip);
  if (responders.length === 0) return text(header, "Tiempo de espera agotado.", "Tiempo de espera agotado.", "Nadie responde en esa dirección.");
  const answer = `Respuesta desde ${ip}: tiempo=2ms`;
  return {
    lines: [header, answer, responders.length > 1 ? `${answer} (¡DUPLICADA!)` : answer],
    actions: responders.map((d) => ({ type: "PING", target: d.id })),
  };
}

function readFile(c: CaseData, s: GameState, folder: Folder | null, name: string): { file: CaseFile; text: string } | { error: string } {
  // Se acepta «Documentos/archivo.txt» o el nombre a secas si se está dentro de la carpeta.
  const parts = name.split("/");
  const fileName = plain(parts.at(-1)!);
  const from = parts.length > 1 ? FOLDERS.find((f) => plain(f) === plain(parts.at(-2)!)) : folder;
  const file = visibleFiles(c, s).find((f) => f.folder === from && plain(f.name) === fileName);
  if (!file) return { error: `No existe «${name}» aquí. Escribe ls para ver qué hay.` };
  const status = s.machines[c.playerMachine]?.status;
  if (status === "encrypted" || status === "lost") return { error: "No se puede leer: el archivo está cifrado." };
  if (file.threat || !file.name.toLowerCase().endsWith(".txt") || !file.content) return { error: `«${file.name}» no es un archivo de texto.` };
  return { file, text: file.content };
}

/** Completa con Tab el nombre de un comando, una carpeta, un archivo o un aparato. Si hay dudas, no toca nada. */
export function completeCommand(c: CaseData, s: GameState, folder: Folder | null, input: string): string {
  const start = input.lastIndexOf(" ") + 1;
  const word = plain(input.slice(start));
  if (!word) return input;
  const files = visibleFiles(c, s).filter((f) => f.folder === folder);
  const hosts = c.network?.devices.map((d) => d.host) ?? [];
  const options = start === 0 ? COMMANDS : [...FOLDERS, ...files.map((f) => f.name), ...(plain(input).startsWith("ping ") ? hosts : [])];
  const matches = options.filter((o) => plain(o).startsWith(word));
  return matches.length === 1 ? input.slice(0, start) + matches[0] : input;
}
