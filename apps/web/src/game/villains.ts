/**
 * Los malos de la historia se distinguen en el chat y en los avisos: nombre grande y de color, y el bocadillo teñido.
 * hacker: la croqueta de tinta de calamar (tomo 1) · tortilla: TortillaHacker · boletus: la croqueta de boletus (tomo 2).
 */
const VILLAINS: Record<string, { name: string; bubble: string; ring: string }> = {
  hacker: {
    name: "text-os-danger",
    bubble: "border border-os-danger/50 bg-os-danger/10",
    ring: "ring-os-danger",
  },
  tortilla: {
    name: "text-[oklch(0.78_0.2_145)]",
    bubble: "border border-[oklch(0.78_0.2_145/0.5)] bg-[oklch(0.78_0.2_145/0.1)]",
    ring: "ring-[oklch(0.78_0.2_145)]",
  },
  boletus: {
    name: "text-[oklch(0.78_0.15_70)]",
    bubble: "border border-[oklch(0.78_0.15_70/0.55)] bg-[oklch(0.78_0.15_70/0.12)]",
    ring: "ring-[oklch(0.78_0.15_70)]",
  },
};

export const villainStyle = (id: string | undefined) => (id === undefined ? undefined : VILLAINS[id]);
