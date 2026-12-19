import type { CaseData } from "@hle/shared";
import type { GameState } from "@hle/engine";
import { APP_META, type AppId } from "../os/appMeta.ts";
import { useGame } from "./store.ts";

/** Estado de un programa en la partida (o el de partida, si es una partida guardada de antes). */
export function programState(caseData: CaseData | null, state: GameState | null, id: string) {
  const def = caseData?.programs?.find((p) => p.id === id);
  return state?.programs?.[id] ?? { active: def?.active ?? true, removed: false };
}

/**
 * Nombre falso de la app Seguridad mientras está desactivada (nivel 12: la tortilla la ha escondido).
 * Si no está disfrazada, `undefined`.
 */
export function securityDisguise(caseData: CaseData | null, state: GameState | null): string | undefined {
  const program = caseData?.programs?.find((p) => p.app === "security");
  if (!program?.disguise) return undefined;
  return programState(caseData, state, program.id).active ? undefined : program.disguise;
}

/** Título de una app tal como sale en el escritorio, el menú, la barra y la ventana. */
export function appTitle(appId: AppId, caseData: CaseData | null, state: GameState | null): string {
  if (appId === "security") return securityDisguise(caseData, state) ?? APP_META.security.title;
  return APP_META[appId].title;
}

export function useAppTitle(appId: AppId): string {
  return useGame((g) => appTitle(appId, g.caseData, g.state));
}

/** La app Seguridad está disfrazada y apagada: no funciona. */
export function useSecurityDisguise(): string | undefined {
  return useGame((g) => securityDisguise(g.caseData, g.state));
}

/** TortillaGuard ya no disimula: se ha denunciado (nivel 11) o el caso empieza así (nivel 12). */
export function useTortillaUnmasked(): boolean {
  return useGame((g) => g.state?.programDenounced === true || g.caseData?.antivirus?.unmasked === true);
}

/** El antivirus del caso se ha desinstalado (nivel 12). */
export function antivirusRemoved(caseData: CaseData | null, state: GameState | null): boolean {
  return caseData?.programs?.some((p) => p.app === "antivirus" && programState(caseData, state, p.id).removed) ?? false;
}
