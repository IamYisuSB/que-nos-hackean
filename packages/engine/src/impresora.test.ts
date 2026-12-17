import { describe, expect, test } from "bun:test";
import { type ActionType, type CaseData, caseSchema, type GameAction } from "@hle/shared";
import rawCase from "../../../cases/impresora-desaparecida.json" with { type: "json" };
import { completeCommand, computeScore, createInitialState, type Folder, ipStatus, replay, runCommand } from "./index.ts";

const caseData: CaseData = caseSchema.parse(rawCase);
const a = (type: ActionType, target: string, at: number, value?: string): GameAction => (value ? { type, target, at, value } : { type, target, at });
const play = (...actions: GameAction[]) => replay(caseData, actions);
const scan = a("NET_SCAN", "pc-1", 1000);
const coffee = (at: number, ip = "192.168.10.120") => a("SET_IP", "coffee", at, ip);
const printer = (at: number, ip = "192.168.10.50") => a("SET_IP", "printer", at, ip);
const ping = (at: number) => a("PING", "printer", at);

describe("caso 2: la impresora desaparecida", () => {
  test("ruta correcta: analizar, mover la cafetera, arreglar la impresora y comprobar", () => {
    const { state } = play(scan, coffee(2000), printer(3000), ping(4000));
    expect(state.status).toBe("won");
    expect(computeScore(caseData, state)).toBe(1000 + 200);
  });

  test("ruta incorrecta: poner la dirección antes de liberarla crea un conflicto y resta", () => {
    const { state } = play(scan, printer(2000));
    expect(ipStatus(caseData, state, "printer")).toBe("conflict");
    expect(ipStatus(caseData, state, "coffee")).toBe("conflict");
    expect(computeScore(caseData, state)).toBe(1000 - 150);
    // Se puede arreglar moviendo después la cafetera.
    const fixed = play(scan, printer(2000), coffee(3000), ping(4000)).state;
    expect(fixed.status).toBe("won");
    expect(fixed.objectivesDone).toContain("fix");
  });

  test("otra dirección libre no vale: los PC buscan la impresora en la del inventario", () => {
    const { state } = play(scan, coffee(2000), printer(3000, "192.168.10.60"), ping(4000));
    expect(ipStatus(caseData, state, "printer")).toBe("unreserved");
    expect(state.status).toBe("playing");
  });

  test("dejar la cafetera sin red no gana, aunque la impresora funcione", () => {
    const { state } = play(scan, coffee(2000, "192.168.1.9"), printer(3000), ping(4000));
    expect(state.status).toBe("playing");
    expect(play(scan, coffee(2000, "192.168.1.9"), printer(3000), ping(4000), coffee(5000)).state.status).toBe("won");
  });

  test("no se puede cambiar la dirección sin analizar la red ni la de otros equipos", () => {
    expect(play(printer(1000)).effects[0]!.type).toBe("REJECTED");
    expect(play(scan, a("SET_IP", "server", 2000, "192.168.10.9")).effects.at(-1)!.type).toBe("REJECTED");
    expect(play(scan, a("SET_IP", "printer", 2000)).effects.at(-1)!.type).toBe("REJECTED");
  });

  test("instalar el falso reparador infecta; aislado no hay red hasta limpiar y reconectar", () => {
    const infected = [a("OPEN_FILE", "file-driver", 1000), a("ISOLATE", "pc-1", 2000)];
    expect(play(...infected, a("NET_SCAN", "pc-1", 3000)).state.networkScanned).toBe(false);
    expect(play(...infected, a("RECONNECT", "pc-1", 3000)).state.machines["pc-1"]!.isolated).toBe(true);
    const clean = [...infected, a("SCAN", "pc-1", 3000), a("QUARANTINE", "adware-1", 4000), a("RECONNECT", "pc-1", 5000)];
    const { state } = play(...clean, a("NET_SCAN", "pc-1", 6000), coffee(7000), printer(8000), ping(9000));
    expect(state.status).toBe("won");
    expect(computeScore(caseData, state)).toBe(1000 - 150);
  });
});

describe("terminal", () => {
  const initial = createInitialState(caseData);
  const run = (input: string, folder: Folder | null = null, state = initial) => runCommand(caseData, state, folder, input);
  const text = (input: string, folder: Folder | null = null, state = initial) => run(input, folder, state).lines.join("\n");

  test("solo entiende su lista de comandos", () => {
    for (const bad of ["rm -rf /", "sudo ls", "eval(1)", "constructor", "__proto__", "ls;whoami"]) {
      const r = run(bad);
      expect(r.lines[0]).toContain("No conozco");
      expect(r.actions).toEqual([]);
    }
    expect(text("help")).toContain("ping");
  });

  test("moverse por las carpetas, sin mayúsculas ni tildes", () => {
    expect(text("ls")).toContain("Documentos/");
    expect(run("cd documentos").folder).toBe("Documentos");
    expect(run("cd ..", "Documentos").folder).toBeNull();
    expect(run("cd nada", "Documentos").folder).toBe("Documentos");
    expect(text("LS", "Documentos")).toContain("inventario_red.txt");
  });

  test("cat y grep leen archivos de texto y lo apuntan en el motor", () => {
    const r = run("cat Documentos/inventario_red.txt");
    expect(r.lines.join("\n")).toContain("192.168.10.50    Impresora");
    expect(r.actions).toEqual([{ type: "OPEN_FILE", target: "file-inventory" }]);
    expect(run("grep CAFETERA registro_router.txt", "Documentos").lines).toHaveLength(1);
    expect(text("grep sabado registro_router.txt", "Documentos")).toContain("CORTE DE LUZ");
  });

  test("cat no abre programas: leerlos desde la terminal no infecta", () => {
    const r = run("cat instalador_impresora.exe", "Descargas");
    expect(r.lines[0]).toContain("no es un archivo de texto");
    expect(r.actions).toEqual([]);
  });

  test("ping impresora responde al principio, pero contesta la cafetera", () => {
    const r = run("ping impresora");
    expect(r.lines.join("\n")).toContain("Respuesta desde 192.168.10.50");
    expect(r.actions).toEqual([{ type: "PING", target: "coffee" }]);
  });

  test("ping distingue otra red, nadie, conflicto y direcciones no permitidas", () => {
    expect(text("ping 192.168.1.50")).toContain("otra red");
    expect(text("ping 192.168.10.77")).toContain("Nadie responde");
    expect(text("ping 8.8.8.8")).toContain("no es una dirección de oficina");
    expect(text("ping impresora", null, play(scan, printer(2000)).state)).toContain("DUPLICADA");
    expect(run("ping impresora", null, play(scan, coffee(2000), printer(3000)).state).actions).toEqual([{ type: "PING", target: "printer" }]);
  });

  test("con el equipo aislado no hay red", () => {
    const state = play(a("ISOLATE", "pc-1", 1000)).state;
    for (const command of ["ping servidor", "scan", "ipconfig"]) expect(text(command, null, state)).toContain("aislado");
  });

  test("Tab completa solo si no hay dudas", () => {
    expect(completeCommand(caseData, initial, null, "cd docu")).toBe("cd Documentos");
    expect(completeCommand(caseData, initial, "Documentos", "cat inv")).toBe("cat inventario_red.txt");
    expect(completeCommand(caseData, initial, null, "ping imp")).toBe("ping impresora");
    expect(completeCommand(caseData, initial, null, "c")).toBe("c");
  });
});

test("la acción SET_IP solo acepta direcciones privadas", () => {
  expect(caseSchema.safeParse({ ...rawCase, network: { ...rawCase.network, devices: [{ ...rawCase.network.devices[0], ip: "8.8.8.8" }] } }).success).toBe(false);
});
