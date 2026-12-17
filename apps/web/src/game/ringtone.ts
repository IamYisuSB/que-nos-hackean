/**
 * Tono de llamada. Se genera con el navegador (Web Audio): no hay archivos de sonido ni melodías de otros.
 * Solo reproduce: nunca usa el micrófono.
 */
const VOLUME = 0.12;
const LOOP_MS = 2400;
/** Melodía propia: [segundo en que empieza, frecuencia en Hz]. */
const NOTES = [
  [0, 659],
  [0.16, 784],
  [0.32, 988],
  [0.48, 784],
  [0.8, 659],
  [0.96, 784],
  [1.12, 1175],
] as const;

/** Hace sonar el tono en bucle. Devuelve la función que lo para. */
export function startRingtone(): () => void {
  let ctx: AudioContext;
  try {
    ctx = new AudioContext();
  } catch {
    return () => {}; // Sin audio en este dispositivo: la llamada se ve igual.
  }
  const ring = () => {
    // Si el navegador todavía no deja sonar, no se acumulan notas para luego.
    if (ctx.state !== "running") return void ctx.resume().catch(() => {});
    for (const [offset, frequency] of NOTES) playNote(ctx, ctx.currentTime + offset, frequency);
  };
  void ctx.resume().then(ring).catch(() => {});
  const loop = setInterval(ring, LOOP_MS);
  return () => {
    clearInterval(loop);
    void ctx.close().catch(() => {});
  };
}

function playNote(ctx: AudioContext, at: number, frequency: number) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.value = frequency;
  // Entrada y salida suaves para que no haga "clic".
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(VOLUME, at + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, at + 0.3);
  osc.connect(gain).connect(ctx.destination);
  osc.start(at);
  osc.stop(at + 0.32);
}
