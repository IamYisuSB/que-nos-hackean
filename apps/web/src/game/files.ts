/** Utilidades para mostrar archivos como lo haría un PC real. */

export function splitName(name: string): { base: string; ext: string } {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? { base: name.slice(0, dot), ext: name.slice(dot + 1).toLowerCase() } : { base: name, ext: "" };
}

/**
 * Nombre visible. Si las extensiones están ocultas (lo normal en muchos PC), se quita la última:
 * «factura_0423.pdf.exe» se ve como «factura_0423.pdf». Ese es precisamente el engaño.
 */
export function displayName(name: string, showExtensions: boolean): string {
  return showExtensions ? name : splitName(name).base;
}

/** Extensión del icono: un programa malicioso suele llevar el icono del tipo que finge ser. */
export function iconExt(name: string): string {
  const { base, ext } = splitName(name);
  return splitName(base).ext || ext;
}

const TYPE_LABELS: Record<string, string> = {
  txt: "Documento de texto",
  pdf: "Documento PDF",
  exe: "Aplicación",
  xlsx: "Hoja de cálculo",
  pptx: "Presentación",
  jpg: "Imagen JPEG",
  croqlock: "Archivo cifrado",
};

/** Tipo real según la última extensión. */
export function realType(name: string): string {
  const { ext } = splitName(name);
  return `${TYPE_LABELS[ext] ?? "Archivo"} (.${ext})`;
}

export const isExecutable = (name: string) => splitName(name).ext === "exe";

export const ENCRYPTED_EXT = ".croqlock";
