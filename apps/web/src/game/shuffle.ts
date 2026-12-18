/** Número fijo a partir de un texto (FNV-1a con una mezcla final): sirve para barajar siempre igual sin usar `Math.random`. */
function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return h >>> 0;
}

/**
 * Opciones en un orden que no delata cuál es la buena (en el caso, la buena suele ir primero).
 * El orden depende solo de los textos: no cambia al volver a pintar la pantalla ni al recargar.
 */
export function shuffled<T extends { text: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => hash(a.text) - hash(b.text));
}
