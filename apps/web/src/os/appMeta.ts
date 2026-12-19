import type { GameState } from "@hle/engine";
import type { CaseData } from "@hle/shared";
import type { Size } from "./windowManager.ts";

/** Identificadores de las apps del PC simulado. */
export type AppId = "mail" | "files" | "security" | "antivirus" | "chat" | "terminal" | "network" | "accounts" | "tickets" | "siem" | "wifi" | "lan" | "timeline" | "bank" | "phone" | "notes" | "trash" | "settings" | "ransom" | "report";

export interface AppMeta {
  title: string;
  description: string;
  /** Tamaño inicial de la ventana en escritorio. */
  size: Size;
}

/** Datos de cada app sin React, para que el estado del sistema no dependa de los componentes. */
export const APP_META: Record<AppId, AppMeta> = {
  mail: { title: "Correo", description: "Tu bandeja de entrada", size: { width: 790, height: 560 } },
  files: { title: "Archivos", description: "Documentos y descargas", size: { width: 760, height: 480 } },
  security: { title: "Seguridad", description: "Análisis, red y copias", size: { width: 640, height: 600 } },
  antivirus: { title: "TortillaGuard", description: "Protección Total+", size: { width: 600, height: 620 } },
  chat: { title: "Mensajes", description: "Tu jefe y la oficina", size: { width: 420, height: 620 } },
  terminal: { title: "Terminal", description: "Órdenes escritas", size: { width: 680, height: 440 } },
  network: { title: "Red", description: "Mapa de la oficina", size: { width: 690, height: 520 } },
  accounts: { title: "Cuentas", description: "Quién entra y desde dónde", size: { width: 680, height: 540 } },
  tickets: { title: "Tickets", description: "Peticiones de soporte", size: { width: 760, height: 560 } },
  siem: { title: "Vigía", description: "Centro de seguridad", size: { width: 820, height: 600 } },
  timeline: { title: "Investigación", description: "Ordenar lo que pasó", size: { width: 760, height: 620 } },
  lan: { title: "Mapa de red", description: "Aparatos de la oficina y sus redes", size: { width: 860, height: 620 } },
  wifi: { title: "Wi‑Fi y VPN", description: "Redes cercanas y VPN de la empresa", size: { width: 640, height: 600 } },
  bank: { title: "Banco", description: "Pagos pendientes", size: { width: 520, height: 600 } },
  phone: { title: "Móvil", description: "Llamadas y SMS de la empresa", size: { width: 420, height: 640 } },
  notes: { title: "Notas", description: "Apuntes rápidos", size: { width: 520, height: 420 } },
  trash: { title: "Papelera", description: "Archivos eliminados", size: { width: 680, height: 380 } },
  settings: { title: "Ajustes", description: "Fondo, tema y equipo", size: { width: 520, height: 520 } },
  ransom: { title: "¡ATENCIÓN!", description: "Nota de rescate", size: { width: 560, height: 560 } },
  report: { title: "Informe del caso", description: "Resultado de la partida", size: { width: 680, height: 600 } },
};

/** Orden de los iconos en el escritorio y en el menú de inicio. */
const DESKTOP_APPS: AppId[] = ["timeline", "lan", "wifi", "tickets", "siem", "mail", "files", "security", "antivirus", "chat", "terminal", "network", "accounts", "bank", "phone", "notes", "trash", "settings"];
/** Algunas apps solo están instaladas en los casos que las necesitan. */
export const desktopApps = (caseData: CaseData | null, state: GameState | null = null) =>
  DESKTOP_APPS.filter((app) => {
    if (app === "terminal" || app === "network") return caseData?.network !== undefined;
    if (app === "accounts") return caseData?.access !== undefined;
    if (app === "tickets") return caseData?.tickets !== undefined;
    if (app === "siem") return caseData?.siem !== undefined;
    if (app === "wifi") return caseData?.wifi !== undefined;
    if (app === "lan") return caseData?.lan !== undefined;
    if (app === "timeline") return caseData?.timeline !== undefined;
    if (app === "bank") return caseData?.payments !== undefined;
    if (app === "phone") return caseData?.contacts !== undefined || caseData?.sms !== undefined || caseData?.mfa !== undefined;
    if (app === "antivirus") {
      // Nivel 12: al desinstalarlo, desaparece.
      const program = caseData?.programs?.find((p) => p.app === "antivirus");
      return caseData?.antivirus !== undefined && !(program && state?.programs?.[program.id]?.removed);
    }
    // En el tomo 2, TortillaGuard se queda con las funciones de Seguridad y esta desaparece.
    if (app === "security") return !caseData?.antivirus?.takesOverSecurity;
    return true;
  });
