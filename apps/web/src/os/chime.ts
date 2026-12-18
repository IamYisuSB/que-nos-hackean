/**
 * Sonido de los avisos. Se genera con el navegador (Web Audio), como el tono de llamada: no hay archivos de sonido.
 * Solo reproduce: nunca usa el micrófono. Quien llama comprueba antes si el sonido está activado en Ajustes.
 */
const VOLUME = 0.08;
/** [segundo en que empieza, frecuencia en Hz]. Un mensaje suena a «pop» de dos notas; un aviso del sistema, a una. */
const TONES = {
  message: [
    [0, 880],
    [0.09, 1320],
  ],
  system: [[0, 660]],
} as const;

let ctx: AudioContext | null = null;

export function playChime(kind: keyof typeof TONES) {
  try {
    ctx ??= new AudioContext();
  } catch {
    return; // Sin audio en este dispositivo: el aviso se ve igual.
  }
  const audio = ctx;
  const play = () => {
    for (const [offset, frequency] of TONES[kind]) note(audio, audio.currentTime + offset, frequency);
  };
  // Si el navegador aún no deja sonar (nadie ha pulsado nada), no se insiste.
  if (audio.state === "running") play();
  else void audio.resume().then(play).catch(() => {});
}

function note(audio: AudioContext, at: number, frequency: number) {
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = "sine";
  osc.frequency.value = frequency;
  // Entrada y salida suaves para que no haga «clic».
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(VOLUME, at + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.001, at + 0.22);
  osc.connect(gain).connect(audio.destination);
  osc.start(at);
  osc.stop(at + 0.24);
}
