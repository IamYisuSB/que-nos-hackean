import type { ComponentType } from "react";
import type { AppId } from "../os/appMeta.ts";
import { NotesIcon, SettingsIcon, TrashIcon } from "../os/icons.tsx";
import { useOs } from "../os/store.ts";
import { NotesApp } from "./NotesApp.tsx";
import { SettingsApp } from "./SettingsApp.tsx";
import { TrashApp } from "./TrashApp.tsx";

type IconComponent = ComponentType<{ className?: string }>;

/** El icono de la papelera cambia si tiene algo dentro. */
function TrashAppIcon(props: { className?: string }) {
  const full = useOs((s) => s.trash.length > 0);
  return <TrashIcon {...props} full={full} />;
}

/** Qué icono y qué componente corresponde a cada app. */
export const APP_REGISTRY: Record<AppId, { Icon: IconComponent; Component: ComponentType }> = {
  notes: { Icon: NotesIcon, Component: NotesApp },
  trash: { Icon: TrashAppIcon, Component: TrashApp },
  settings: { Icon: SettingsIcon, Component: SettingsApp },
};
