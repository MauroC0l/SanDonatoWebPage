import { FaFutbol, FaVolleyballBall, FaBasketballBall, FaSitemap } from "react-icons/fa";

/**
 * Gli sport come si riconoscono nelle pagine interne: un'icona e un colore.
 *
 * Il colore è dello SPORT e non della squadra: ogni squadra ha già il suo,
 * che serve nel calendario, ma "Calcio Ragazzi" arancione e "Volley U17" blu
 * non dicono a nessuno di che sport si parla. Tutti e tre si leggono come
 * testo sul loro fondo chiaro.
 */
export const SPORT = {
  Calcio: { nome: "Calcio", Icona: FaFutbol, colore: "#14703f", fondo: "#e5f4eb" },
  Pallavolo: { nome: "Pallavolo", Icona: FaVolleyballBall, colore: "#0b4ea2", fondo: "#e8f0fb" },
  Basket: { nome: "Basket", Icona: FaBasketballBall, colore: "#b84a00", fondo: "#fff1e6" },
  Societa: { nome: "Società", Icona: FaSitemap, colore: "#4b3fb8", fondo: "#eeecfb" }
};
