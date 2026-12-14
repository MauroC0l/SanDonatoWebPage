import { useNovita } from "../../context/novita";

/** Quante cose aspettano, accanto a una voce del menu. Zero non si scrive. */
export default function ContaNovita({ di }) {
  const { conti } = useNovita();
  const quante = (di ?? []).reduce((s, c) => s + (conti[c] ?? 0), 0);
  if (quante === 0) return null;
  return (
    <span className="adm-badge-conta">
      {quante > 99 ? "99+" : quante}
      <span className="adm-solo-lettori"> da guardare</span>
    </span>
  );
}
