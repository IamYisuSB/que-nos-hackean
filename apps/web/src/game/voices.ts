import type { VoiceId } from "@hle/shared";
import pacoFalsa1Url from "../assets/paco-nota-falsa-1.mp3";
import pacoFalsa2Url from "../assets/paco-nota-falsa-2.mp3";
import pacoFalsa3Url from "../assets/paco-nota-falsa-3.mp3";
import pacoRealUrl from "../assets/paco-nota-real.mp3";

/** Las notas de voz que pueden traer los casos. El caso solo dice cuál, y trae siempre su transcripción. */
export const VOICE_URLS: Record<VoiceId, string> = {
  "paco-falsa-1": pacoFalsa1Url,
  "paco-falsa-2": pacoFalsa2Url,
  "paco-falsa-3": pacoFalsa3Url,
  "paco-real": pacoRealUrl,
};
