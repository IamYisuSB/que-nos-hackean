import type { ComponentType } from "react";
import { useGame } from "../game/store.ts";
import type { AppId } from "../os/appMeta.ts";
import { useSecurityDisguise, useTortillaUnmasked } from "../game/programs.ts";
import { AccountsIcon, BankIcon, ChatIcon, FolderIcon, LockIcon, MailIcon, NetworkMapIcon, NotesIcon, OptimizerIcon, PhoneIcon, ReportIcon, SettingsIcon, ShieldIcon, SiemIcon, TerminalIcon, TicketIcon, TortillaGuardIcon, LanIcon, TimelineIcon, TrashIcon, WifiIcon } from "../os/icons.tsx";
import { AntivirusApp } from "./AntivirusApp.tsx";
import { useOs } from "../os/store.ts";
import { AccountsApp } from "./AccountsApp.tsx";
import { BankApp } from "./BankApp.tsx";
import { ChatApp } from "./ChatApp.tsx";
import { FilesApp } from "./FilesApp.tsx";
import { MailApp } from "./MailApp.tsx";
import { NetworkApp } from "./NetworkApp.tsx";
import { NotesApp } from "./NotesApp.tsx";
import { PhoneApp } from "./PhoneApp.tsx";
import { RansomApp } from "./RansomApp.tsx";
import { ReportApp } from "./ReportApp.tsx";
import { SecurityApp } from "./SecurityApp.tsx";
import { SettingsApp } from "./SettingsApp.tsx";
import { SiemApp } from "./SiemApp.tsx";
import { LanApp } from "./LanApp.tsx";
import { TimelineApp } from "./TimelineApp.tsx";
import { WifiApp } from "./WifiApp.tsx";
import { TicketsApp } from "./TicketsApp.tsx";
import { TerminalApp } from "./TerminalApp.tsx";
import { TrashApp } from "./TrashApp.tsx";

type IconComponent = ComponentType<{ className?: string }>;

/** El icono de la papelera cambia si tiene algo dentro. */
function TrashAppIcon(props: { className?: string }) {
  const full = useOs((s) => s.trash.length > 0);
  return <TrashIcon {...props} full={full} />;
}

/** TortillaGuard cambia de cara al quitarse el disfraz (nivel 11) o si ya empieza sin él (nivel 12). */
function TortillaAppIcon(props: { className?: string }) {
  const hacker = useTortillaUnmasked();
  return <TortillaGuardIcon {...props} hacker={hacker} />;
}

/** Seguridad, o su disfraz mientras la tortilla la tenga escondida (nivel 12). */
function SecurityAppIcon(props: { className?: string }) {
  const disguised = useSecurityDisguise() !== undefined;
  return disguised ? <OptimizerIcon {...props} /> : <ShieldIcon {...props} />;
}

/** El icono de Mensajes muestra cuántos mensajes hay sin leer. */
function ChatAppIcon({ className }: { className?: string }) {
  const unread = useGame((g) => Object.values(g.unread).reduce((a, b) => a + b, 0));
  return (
    <span className="relative inline-block">
      <ChatIcon {...(className ? { className } : {})} />
      {unread > 0 && (
        <span className="absolute -top-1 -right-1 grid min-w-4 place-items-center rounded-full bg-os-danger px-1 text-[10px] font-bold text-white">
          {unread}
          <span className="sr-only"> mensajes sin leer</span>
        </span>
      )}
    </span>
  );
}

/** El icono de Tickets muestra cuántos tickets siguen abiertos. */
function TicketsAppIcon({ className }: { className?: string }) {
  const open = useGame((g) => Object.values(g.state?.tickets ?? {}).filter((t) => !t.closed).length);
  return (
    <span className="relative inline-block">
      <TicketIcon {...(className ? { className } : {})} />
      {open > 0 && (
        <span className="absolute -top-1 -right-1 grid min-w-4 place-items-center rounded-full bg-os-danger px-1 text-[10px] font-bold text-white">
          {open}
          <span className="sr-only"> tickets abiertos</span>
        </span>
      )}
    </span>
  );
}

/** Qué icono y qué componente corresponde a cada app. */
export const APP_REGISTRY: Record<AppId, { Icon: IconComponent; Component: ComponentType }> = {
  mail: { Icon: MailIcon, Component: MailApp },
  files: { Icon: FolderIcon, Component: FilesApp },
  security: { Icon: SecurityAppIcon, Component: SecurityApp },
  antivirus: { Icon: TortillaAppIcon, Component: AntivirusApp },
  chat: { Icon: ChatAppIcon, Component: ChatApp },
  terminal: { Icon: TerminalIcon, Component: TerminalApp },
  network: { Icon: NetworkMapIcon, Component: NetworkApp },
  accounts: { Icon: AccountsIcon, Component: AccountsApp },
  tickets: { Icon: TicketsAppIcon, Component: TicketsApp },
  siem: { Icon: SiemIcon, Component: SiemApp },
  wifi: { Icon: WifiIcon, Component: WifiApp },
  lan: { Icon: LanIcon, Component: LanApp },
  timeline: { Icon: TimelineIcon, Component: TimelineApp },
  bank: { Icon: BankIcon, Component: BankApp },
  phone: { Icon: PhoneIcon, Component: PhoneApp },
  notes: { Icon: NotesIcon, Component: NotesApp },
  trash: { Icon: TrashAppIcon, Component: TrashApp },
  settings: { Icon: SettingsIcon, Component: SettingsApp },
  ransom: { Icon: LockIcon, Component: RansomApp },
  report: { Icon: ReportIcon, Component: ReportApp },
};
