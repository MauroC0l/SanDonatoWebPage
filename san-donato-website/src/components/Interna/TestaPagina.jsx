import LineeCampo from "./LineeCampo";
// In quest'ordine: il secondo ritocca regole del primo
import "../../css/Admin.css";
import "../../css/Interna.css";

/**
 * La testata di una pagina interna: l'icona della sezione — la stessa del
 * menu — il titolo, e dietro le linee di un campo.
 *
 *   <TestaPagina icona={FaRunning} campo="Pallavolo">
 *     <div className="adm-head-left">
 *       <h1 className="adm-page-title">Atleti</h1>
 *       <p className="adm-page-sub">…</p>
 *     </div>
 *     <div className="adm-head-actions">…</div>
 *   </TestaPagina>
 *
 * @param icona  l'icona della sezione, oppure "segno" con quello che si vuole
 *               al suo posto (la foto di una persona)
 * @param campo  lo sport delle linee: per un atleta, il suo
 */
export default function TestaPagina({ icona: Icona, segno, campo = "Calcio", children }) {
  return (
    <header className="adm-page-head int-testa">
      <LineeCampo sport={campo} />
      {segno ?? <span className="int-testa-icona"><Icona aria-hidden="true" /></span>}
      {children}
    </header>
  );
}
