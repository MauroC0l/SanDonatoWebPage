import { useEffect, useRef, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import {
  FaBold, FaItalic, FaListUl, FaListOl, FaQuoteRight,
  FaLink, FaUnlink, FaUndo, FaRedo, FaHeading, FaParagraph, FaImage
} from "react-icons/fa";
import { useDialoghi } from "../../context/dialoghi";
import { ESTENSIONI } from "./estensioniEditor";
import SceltaDallaLibreria from "./SceltaDallaLibreria";

/**
 * Un pulsante della barra strumenti.
 * Definito fuori dal componente: creato dentro il render, React lo tratterebbe
 * come un tipo nuovo a ogni battuta e rimonterebbe la barra ogni volta.
 */
function ToolButton({ onClick, active, label, children, disabled, enabled = true }) {
  return (
    <button
      type="button"
      className={`adm-tool ${active ? "is-active" : ""}`}
      onClick={onClick}
      disabled={disabled || !enabled}
      title={label}
      aria-label={label}
      aria-pressed={!!active}
    >
      {children}
    </button>
  );
}

/**
 * Editor del corpo della notizia.
 *
 * Produce HTML, lo stesso formato che WordPress già salva nei post esistenti:
 * così le notizie di archivio restano modificabili senza conversioni. Cosa
 * riconosce, e quindi cosa conserva, sta in estensioniEditor.js.
 */
export default function RichTextEditor({ value, onChange, onNormalizzato, disabled }) {
  const { chiediTesto } = useDialoghi();
  const [libreriaAperta, setLibreriaAperta] = useState(false);

  /**
   * Se una persona ha messo mano al testo: ci ha cliccato dentro, o ha usato
   * un pulsante della barra.
   *
   * Non basta guardare se l'editor ha il fuoco nel momento della modifica:
   * una foto scelta dalla libreria o un collegamento scritto nella finestra
   * arrivano mentre il fuoco è ancora là, e verrebbero scambiati per una
   * sistemazione automatica. Una modifica scambiata così non si salva.
   */
  const toccato = useRef(false);

  // La richiamata in un ref: serve dentro a un effetto che deve scattare una
  // volta sola per istanza dell'editor, e metterla fra le dipendenze lo
  // farebbe ripartire a ogni render del componente che la passa.
  const normalizzato = useRef(onNormalizzato);

  // L'aggiornamento sta in un effetto e non nel corpo del componente: toccare
  // un ref durante il render è una scrittura che React non vede.
  useEffect(() => { normalizzato.current = onNormalizzato; }, [onNormalizzato]);

  const editor = useEditor({
    extensions: ESTENSIONI,
    content: value || "",
    editable: !disabled,
    onFocus: () => { toccato.current = true; },
    onUpdate: ({ editor: instance }) => {
      const html = instance.getHTML();
      // TipTap rappresenta il documento vuoto come un paragrafo vuoto:
      // lo normalizziamo, altrimenti un campo "vuoto" risulterebbe compilato.
      const pulito = html === "<p></p>" ? "" : html;

      /**
       * Se il testo cambia prima che qualcuno ci abbia messo mano, non è
       * stata una persona: è l'editor che sistema il documento per conto suo
       * — chiude i tag lasciati aperti, butta quelli che non conosce,
       * trasforma in collegamenti gli indirizzi scritti a mano. Succede
       * appena il contenuto entra, e a volte un istante dopo.
       *
       * Va detto a chi ci sta sopra, altrimenti quella riscrittura viene
       * contata come una modifica e uscire dalla pagina chiede conferma a chi
       * non ha toccato niente.
       */
      if (!toccato.current) {
        normalizzato.current?.(pulito);
        return;
      }

      onChange(pulito);
    },
    editorProps: {
      attributes: {
        class: "adm-editor-surface",
        "aria-label": "Corpo della notizia"
      }
    }
  });

  /**
   * Appena l'editor ha analizzato il contenuto iniziale, comunica come lo ha
   * riscritto.
   *
   * TipTap non conserva l'HTML che riceve: lo trasforma nel proprio documento
   * e lo riserializza. Gli a capo fra i paragrafi spariscono, i tag che non
   * conosce vengono buttati, quelli aperti e mai chiusi vengono chiusi, e
   * l'autolink trasforma in collegamenti gli indirizzi scritti a mano. Per le
   * notizie che arrivano da WordPress la stringa che esce non è quasi mai
   * identica a quella entrata.
   *
   * Senza questo passaggio, confrontare il modulo con ciò che è stato
   * caricato per capire se ci sono modifiche risponde sempre di sì, e uscire
   * dall'editor chiede conferma anche a chi non ha toccato niente. Qui
   * l'editor dichiara la propria versione del testo, e chi lo usa la prende
   * come punto di partenza invece che come modifica.
   */
  useEffect(() => {
    // In sviluppo React monta, smonta e rimonta: il primo editor è già
    // distrutto quando questo effetto parte, e leggerlo lancia un errore.
    if (!editor || editor.isDestroyed) return;
    const html = editor.getHTML();
    normalizzato.current?.(html === "<p></p>" ? "" : html);
  }, [editor]);

  // Il contenuto arriva in modo asincrono quando si modifica una notizia
  // esistente: va riversato nell'editor una volta caricato.
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const incoming = value || "";
    if (incoming !== editor.getHTML() && incoming !== "") {
      editor.commands.setContent(incoming, { emitUpdate: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, value === undefined]);

  useEffect(() => {
    if (editor) editor.setEditable(!disabled);
  }, [editor, disabled]);

  if (!editor) {
    return <div className="adm-editor-loading">Caricamento dell&apos;editor…</div>;
  }

  const setLink = async () => {
    const precedente = editor.getAttributes("link").href || "";

    const url = await chiediTesto({
      titolo: precedente ? "Cambia il collegamento" : "Inserisci un collegamento",
      testo: "Lascia il campo vuoto e conferma per togliere il collegamento.",
      etichetta: "Indirizzo",
      segnaposto: "https://…",
      valoreIniziale: precedente,
      conferma: "Applica",
      monolinea: true,
      massimo: 500
    });

    if (url === null) return;               // annullato
    if (url === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }

    // Chi incolla un indirizzo spesso lo scrive senza "https://": senza
    // questa riga il collegamento verrebbe letto come un percorso del sito.
    const normalizzato = /^(https?:|mailto:)/i.test(url) ? url : `https://${url}`;
    editor.chain().focus().extendMarkRange("link").setLink({ href: normalizzato }).run();
  };

  /**
   * Una foto della libreria, in un paragrafo tutto suo nel punto in cui era
   * il cursore. DOPO quello che è selezionato e non al suo posto: chi ha
   * appena cliccato una foto ne vuole aggiungere un'altra, non perderla.
   *
   * Larghezza e altezza viaggiano con lei: il browser le tiene il posto mentre
   * si scarica, e il testo sotto non salta.
   */
  const inserisciImmagine = (file) => {
    if (!file?.url) return;
    setLibreriaAperta(false);
    editor.chain().focus().insertContentAt(editor.state.selection.to, {
      type: "paragraph",
      content: [{
        type: "image",
        attrs: {
          src: file.url,
          alt: file.alt || "",
          width: file.larghezza ?? null,
          height: file.altezza ?? null,
          loading: "lazy"
        }
      }]
    }).run();
  };

  return (
    <div className={`adm-editor ${disabled ? "is-disabled" : ""}`}>
      <div
        className="adm-toolbar-editor"
        role="toolbar"
        aria-label="Formattazione"
        // In cattura: deve valere prima che il pulsante faccia il suo lavoro
        onClickCapture={() => { toccato.current = true; }}
      >
        <ToolButton disabled={disabled}
          onClick={() => editor.chain().focus().toggleBold().run()}
          active={editor.isActive("bold")}
          label="Grassetto"
        ><FaBold /></ToolButton>

        <ToolButton disabled={disabled}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          active={editor.isActive("italic")}
          label="Corsivo"
        ><FaItalic /></ToolButton>

        <span className="adm-tool-sep" />

        <ToolButton disabled={disabled}
          onClick={() => editor.chain().focus().setParagraph().run()}
          active={editor.isActive("paragraph")}
          label="Testo normale"
        ><FaParagraph /></ToolButton>

        <ToolButton disabled={disabled}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          active={editor.isActive("heading", { level: 2 })}
          label="Sottotitolo"
        ><FaHeading /></ToolButton>

        <span className="adm-tool-sep" />

        <ToolButton disabled={disabled}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          active={editor.isActive("bulletList")}
          label="Elenco puntato"
        ><FaListUl /></ToolButton>

        <ToolButton disabled={disabled}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          active={editor.isActive("orderedList")}
          label="Elenco numerato"
        ><FaListOl /></ToolButton>

        <ToolButton disabled={disabled}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          active={editor.isActive("blockquote")}
          label="Citazione"
        ><FaQuoteRight /></ToolButton>

        <span className="adm-tool-sep" />

        <ToolButton disabled={disabled} onClick={setLink} active={editor.isActive("link")} label="Inserisci collegamento">
          <FaLink />
        </ToolButton>

        <ToolButton disabled={disabled}
          onClick={() => editor.chain().focus().unsetLink().run()}
          label="Rimuovi collegamento"
          enabled={editor.isActive("link")}
        ><FaUnlink /></ToolButton>

        <ToolButton disabled={disabled} onClick={() => setLibreriaAperta(true)} label="Inserisci immagine">
          <FaImage />
        </ToolButton>

        <span className="adm-tool-sep adm-tool-sep-grow" />

        <ToolButton disabled={disabled}
          onClick={() => editor.chain().focus().undo().run()}
          label="Annulla"
          enabled={editor.can().undo()}
        ><FaUndo /></ToolButton>

        <ToolButton disabled={disabled}
          onClick={() => editor.chain().focus().redo().run()}
          label="Ripeti"
          enabled={editor.can().redo()}
        ><FaRedo /></ToolButton>
      </div>

      <EditorContent editor={editor} />

      {libreriaAperta && (
        <SceltaDallaLibreria
          onScegli={inserisciImmagine}
          onChiudi={() => setLibreriaAperta(false)}
        />
      )}
    </div>
  );
}
