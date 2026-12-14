import { useId, useState } from "react";
import { useLocation } from "react-router-dom";
import { FaChevronDown } from "react-icons/fa";
import ContaNovita from "../Interna/ContaNovita";

const CHIAVE = "psd:menu-chiusi";

function leggiChiusi() {
  try {
    const salvati = JSON.parse(localStorage.getItem(CHIAVE));
    return Array.isArray(salvati) ? salvati : [];
  } catch {
    return [];
  }
}

/**
 * La colonna delle sezioni: ogni gruppo si apre e si chiude cliccando il nome.
 *
 * Quali sono chiusi se lo ricorda il browser, come la vista a griglia o a
 * lista (hooks/useVista). Chiudere un gruppo non deve far perdere niente: il
 * suo nome porta la somma dei numerini che ci stanno dentro, e se la pagina
 * aperta è lì dentro si accende. Andandoci da un'altra parte — un avviso
 * della home, un collegamento — il gruppo si riapre da solo.
 *
 * @param gruppi  [{ nome, sezioni }]; quello senza nome (la Home) sta sempre aperto
 * @param area    il prefisso degli indirizzi, per sapere dove si è
 * @param voce    come si disegna una sezione
 */
export default function MenuGruppi({ gruppi, area, voce }) {
  const { pathname } = useLocation();
  const base = useId();
  const [chiusi, setChiusi] = useState(leggiChiusi);

  const salva = (nuovi) => {
    setChiusi(nuovi);
    try { localStorage.setItem(CHIAVE, JSON.stringify(nuovi)); } catch { /* navigazione privata */ }
  };

  const qui = gruppi.find(({ nome, sezioni }) => nome && sezioni.some(
    ({ a }) => pathname === `${area}/${a}` || pathname.startsWith(`${area}/${a}/`)
  ))?.nome;

  const [percorso, setPercorso] = useState(pathname);
  if (percorso !== pathname) {
    setPercorso(pathname);
    if (chiusi.includes(qui)) setChiusi(chiusi.filter((n) => n !== qui));
  }

  return (
    <div className="adm-nav-gruppi">
      {gruppi.map(({ nome, sezioni }, i) => {
        if (!nome) return <div key="home" className="adm-nav-gruppo">{sezioni.map(voce)}</div>;

        const chiuso = chiusi.includes(nome);
        const idVoci = `${base}-${i}`;

        return (
          <div key={nome} className={`adm-nav-gruppo ${chiuso ? "is-chiuso" : ""}`} role="group" aria-label={nome}>
            <button
              type="button"
              className={`adm-nav-gruppo-titolo ${chiuso && nome === qui ? "is-qui" : ""}`}
              onClick={() => salva(chiuso ? chiusi.filter((n) => n !== nome) : [...chiusi, nome])}
              aria-expanded={!chiuso}
              aria-controls={idVoci}
            >
              <span>{nome}</span>
              {chiuso && <ContaNovita di={sezioni.flatMap((s) => s.novita ?? [])} />}
              <FaChevronDown className="adm-nav-gruppo-freccia" aria-hidden="true" />
            </button>
            <div id={idVoci} className="adm-nav-gruppo-voci" hidden={chiuso}>{sezioni.map(voce)}</div>
          </div>
        );
      })}
    </div>
  );
}
