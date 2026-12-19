import type { PhotoId } from "@hle/shared";
import airFryerUrl from "../assets/air-fryer.webp";
import cartelCafeteriaUrl from "../assets/cartel-cafeteria.webp";
import croquetasBarUrl from "../assets/croquetas-bar.webp";
import pacoChiringuitoUrl from "../assets/paco-chiringuito.webp";
import pacoTumbonaUrl from "../assets/paco-tumbona.webp";
import usbAparcamientoUrl from "../assets/usb-aparcamiento.webp";

/** Las fotos que pueden traer los casos. El caso solo dice cuál: nunca trae la dirección de una imagen. */
export const PHOTO_URLS: Record<PhotoId, string> = {
  "cartel-cafeteria": cartelCafeteriaUrl,
  "usb-aparcamiento": usbAparcamientoUrl,
  "croquetas-bar": croquetasBarUrl,
  "air-fryer": airFryerUrl,
  "paco-chiringuito": pacoChiringuitoUrl,
  "paco-tumbona": pacoTumbonaUrl,
};
