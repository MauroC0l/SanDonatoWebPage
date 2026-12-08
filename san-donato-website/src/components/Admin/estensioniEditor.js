/**
 * Cosa sa riconoscere l'editor delle notizie.
 *
 * TipTap tiene solo quello che conosce: un tag che non è in questo elenco
 * sparisce appena il testo entra nell'editor, senza nessun avviso. È così che
 * le notizie del vecchio sito perdevano foto, tabelle e video al primo
 * salvataggio. Quello che sta qui deve quindi coprire tutto ciò che gli
 * articoli contengono davvero, anche quando la barra non offre un pulsante
 * per crearlo: riconoscere e poter inserire sono due cose diverse.
 *
 * Quello che si aggiunge qui va ammesso anche in server/sanitizza.js, o lo
 * toglie il server. Il confronto fra i due sta in test/editor.test.js.
 */

import { Node, mergeAttributes, textblockTypeInputRule } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Heading from "@tiptap/extension-heading";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import { TableKit } from "@tiptap/extension-table";

/** Un attributo HTML da riportare com'è, e da non scrivere se non c'è. */
const comEra = (nome) => ({
  default: null,
  parseHTML: (elemento) => elemento.getAttribute(nome),
  renderHTML: (attributi) => (attributi[nome] ? { [nome]: attributi[nome] } : {})
});

/**
 * Tutti i livelli di titolo si conservano, ma scrivendo si creano solo i
 * sottotitoli: il titolo della notizia è un campo a parte, e un altro "h1" in
 * mezzo al testo nasce solo per sbaglio.
 */
const LIVELLI_DA_TASTIERA = [2, 3];

const Titoli = Heading.extend({
  addInputRules() {
    return LIVELLI_DA_TASTIERA.map((level) => textblockTypeInputRule({
      find: new RegExp(`^(#{${level}})\\s$`),
      type: this.type,
      getAttributes: { level }
    }));
  },
  addKeyboardShortcuts() {
    return Object.fromEntries(LIVELLI_DA_TASTIERA.map((level) => [
      `Mod-Alt-${level}`, () => this.editor.commands.toggleHeading({ level })
    ]));
  }
}).configure({ levels: [1, 2, 3, 4, 5, 6] });

/**
 * Le immagini dentro al testo.
 *
 * "inline" perché negli articoli veri stanno dentro ai paragrafi, accanto
 * alle parole e dentro ai collegamenti: come blocco a sé uscirebbero dal
 * collegamento, e una foto da cliccare smetterebbe di portare da qualche parte.
 *
 * Oltre a quelli di serie si tengono la classe (l'allineamento del vecchio
 * sito) e le versioni ridotte, che fanno scaricare meno a chi è al telefono.
 */
const Immagine = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      class: comEra("class"),
      srcset: comEra("srcset"),
      sizes: comEra("sizes"),
      loading: comEra("loading")
    };
  }
}).configure({ inline: true });

/**
 * I video già presenti negli articoli. Non si inseriscono da qui: si
 * conservano.
 *
 * L'indirizzo può stare sul video o su un <source> al suo interno, come fa
 * WordPress. Se ne tiene uno solo, il primo: quello che il browser userebbe.
 *
 * Dentro al paragrafo come le foto, e non come blocco a sé: un articolo che
 * comincia con un blocco si apre con quel blocco già selezionato, e la prima
 * lettera che si scrive lo sostituisce.
 */
const Video = Node.create({
  name: "video",
  group: "inline",
  inline: true,
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      src: {
        default: null,
        parseHTML: (elemento) => elemento.getAttribute("src")
          ?? elemento.querySelector("source[src]")?.getAttribute("src")
          ?? null
      },
      poster: comEra("poster"),
      width: comEra("width"),
      height: comEra("height")
    };
  },

  parseHTML() {
    return [{ tag: "video" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["video", mergeAttributes(HTMLAttributes, { controls: "controls", preload: "metadata" })];
  }
});

export const ESTENSIONI = [
  StarterKit.configure({
    // Questi due sono qui sotto, con le loro regole
    heading: false,
    link: false
  }),
  Titoli,
  Link.configure({
    openOnClick: false,
    autolink: true,
    protocols: ["http", "https", "mailto"],
    HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" }
  }),
  Immagine,
  Video,
  TableKit.configure({ table: { resizable: false } })
];
