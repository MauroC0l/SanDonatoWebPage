import { useEffect, useId, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  FaCheck, FaChevronDown, FaUserShield, FaFolderOpen, FaChalkboardTeacher, FaPenNib, FaRunning, FaIdCard
} from "react-icons/fa";
import { useAuth } from "../../context/auth";
import { areaDi } from "../../utils/percorsi";
import { RUOLI, nomeRuolo } from "../../utils/ruoli";

const ICONE = {
  admin: FaUserShield,
  segreteria: FaFolderOpen,
  coach: FaChalkboardTeacher,
  editor: FaPenNib,
  atleta: FaRunning,
  socio: FaIdCard
};

/**
 * La pillola nella barra in alto: con quale ruolo si sta guardando, e gli
 * altri da scegliere. Chi ha un ruolo solo non la vede.
 *
 * Le voci sono collegamenti e non pulsanti: portano alla home di quell'area,
 * e con il tasto centrale si aprono in una scheda nuova. Due schede possono
 * stare su due ruoli diversi, perché il ruolo lo dice l'indirizzo.
 */
export default function PillolaRuolo() {
  const { user } = useAuth();
  const [aperta, setAperta] = useState(false);
  const radice = useRef(null);
  const bottone = useRef(null);
  const idElenco = useId();

  // Cambiata pagina, il menu ha già fatto il suo lavoro
  const { pathname } = useLocation();
  const [percorso, setPercorso] = useState(pathname);
  if (percorso !== pathname) {
    setPercorso(pathname);
    setAperta(false);
  }

  useEffect(() => {
    if (!aperta) return undefined;
    const fuori = (e) => { if (!radice.current?.contains(e.target)) setAperta(false); };
    const tasti = (e) => {
      if (e.key !== "Escape") return;
      setAperta(false);
      bottone.current?.focus();
    };
    document.addEventListener("pointerdown", fuori);
    document.addEventListener("keydown", tasti);
    return () => {
      document.removeEventListener("pointerdown", fuori);
      document.removeEventListener("keydown", tasti);
    };
  }, [aperta]);

  if (!user || user.ruoli.length < 2) return null;

  const IconaAttiva = ICONE[user.role];

  return (
    <div className="prl" ref={radice} onBlur={(e) => { if (e.relatedTarget && !radice.current.contains(e.relatedTarget)) setAperta(false); }}>
      <button
        ref={bottone}
        type="button"
        className={`prl-pillola ${aperta ? "is-aperta" : ""}`}
        onClick={() => setAperta((v) => !v)}
        aria-expanded={aperta}
        aria-controls={idElenco}
        aria-label={`Stai guardando come ${nomeRuolo(user.role)}. Cambia ruolo`}
      >
        <IconaAttiva aria-hidden="true" />
        <span className="prl-nome">{nomeRuolo(user.role)}</span>
        <FaChevronDown className="prl-freccia" aria-hidden="true" />
      </button>

      {aperta && (
        <div id={idElenco} className="prl-foglio">
          <p className="prl-titolo">Guarda il sito come</p>
          <ul>
            {RUOLI.filter((r) => user.ruoli.includes(r.valore)).map(({ valore, etichetta, spiegazione }) => {
              const Icona = ICONE[valore];
              const attivo = valore === user.role;
              return (
                <li key={valore}>
                  <Link
                    to={areaDi(valore)}
                    className={`prl-voce ${attivo ? "is-attiva" : ""}`}
                    aria-current={attivo ? "true" : undefined}
                    onClick={() => setAperta(false)}
                  >
                    <span className="prl-icona"><Icona aria-hidden="true" /></span>
                    <span className="prl-testi">
                      <strong>{etichetta}</strong>
                      <span>{spiegazione}</span>
                    </span>
                    {attivo && <FaCheck className="prl-spunta" aria-hidden="true" />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
