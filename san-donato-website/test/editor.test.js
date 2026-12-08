// @vitest-environment jsdom
/* global document */
import { describe, it, expect } from "vitest";
import { Editor } from "@tiptap/react";
import { ESTENSIONI } from "../src/components/Admin/estensioniEditor.js";
import { testoDaMandare } from "../src/utils/testoNotizia.js";
import { ripulisciHtml } from "../server/sanitizza.js";

/**
 * Quello che entra nell'editor delle notizie deve anche uscirne.
 *
 * Questo file esiste per un guasto vero: l'editor buttava in silenzio foto,
 * tabelle e video, e bastava aprire una notizia e premere "Aggiorna" per
 * perderli. Gli esempi ricalcano l'HTML delle notizie del vecchio sito.
 *
 * Ogni prova fa il giro intero, editor e poi ripulitura del server: sono due
 * elenchi di cose ammesse scritti in due posti, e il giro si rompe se ne
 * manca una in uno qualunque dei due.
 *
 * Ambiente "jsdom" solo qui: l'editor ha bisogno di un documento vero.
 */
function giro(html) {
  const editor = new Editor({ extensions: ESTENSIONI, content: html });
  const uscito = ripulisciHtml(editor.getHTML());
  editor.destroy();

  const pagina = document.createElement("div");
  pagina.innerHTML = uscito;
  return pagina;
}

describe("l'editor conserva quello che gli articoli contengono", () => {
  it("una foto nel testo, con misure, versioni ridotte e allineamento", () => {
    const foto = giro(
      '<p>Prima</p><p><img class="alignright size-medium" src="https://esempio.it/a-300x200.jpg" alt="La squadra"'
      + ' width="300" height="200" srcset="https://esempio.it/a-300x200.jpg 300w, https://esempio.it/a.jpg 900w"'
      + ' sizes="(max-width: 300px) 100vw, 300px" /></p><p>Dopo</p>'
    ).querySelector("img");

    expect(foto).not.toBeNull();
    expect(foto.getAttribute("src")).toBe("https://esempio.it/a-300x200.jpg");
    expect(foto.alt).toBe("La squadra");
    expect(foto.getAttribute("width")).toBe("300");
    expect(foto.getAttribute("height")).toBe("200");
    expect(foto.className).toContain("alignright");
    expect(foto.getAttribute("srcset")).toContain("900w");
  });

  it("una foto dentro a un collegamento ci resta dentro", () => {
    const pagina = giro('<p><a href="https://esempio.it/"><img src="https://esempio.it/a.jpg" alt=""></a></p>');
    expect(pagina.querySelector('a[href="https://esempio.it/"] img')).not.toBeNull();
  });

  it("più foto nello stesso paragrafo, nell'ordine e fra le stesse parole", () => {
    const p = giro('<p>uno <img src="https://esempio.it/1.jpg"> due <img src="https://esempio.it/2.jpg"> tre</p>');
    expect([...p.querySelectorAll("img")].map((i) => i.getAttribute("src")))
      .toEqual(["https://esempio.it/1.jpg", "https://esempio.it/2.jpg"]);
    expect(p.textContent.replace(/\s+/g, " ").trim()).toBe("uno due tre");
  });

  it("una tabella, con le celle che ne occupano due", () => {
    const pagina = giro(
      "<table><tbody><tr><td colspan=\"2\">Orari</td></tr><tr><td>Lunedì</td><td>18:30</td></tr></tbody></table>"
    );
    expect(pagina.querySelectorAll("tr")).toHaveLength(2);
    expect(pagina.querySelectorAll("td")).toHaveLength(3);
    expect(pagina.querySelector("td").getAttribute("colspan")).toBe("2");
    expect(pagina.textContent).toContain("18:30");
  });

  it("un video scritto come lo scrive WordPress", () => {
    const video = giro(
      '<div class="wp-video"><video width="640" height="362" preload="metadata" controls="controls">'
      + '<source type="video/mp4" src="https://esempio.it/v.mp4" /><a href="https://esempio.it/v.mp4">v</a></video></div>'
    ).querySelector("video");

    expect(video).not.toBeNull();
    expect(video.getAttribute("src")).toBe("https://esempio.it/v.mp4");
    expect(video.hasAttribute("controls")).toBe(true);
    expect(video.getAttribute("width")).toBe("640");
  });

  it("all'apertura niente è già selezionato, o la prima lettera lo cancellerebbe", () => {
    for (const inizio of ['<video src="https://esempio.it/v.mp4"></video>', '<img src="https://esempio.it/a.jpg">']) {
      const editor = new Editor({ extensions: ESTENSIONI, content: `${inizio}<p>testo</p>` });
      expect(editor.state.selection.empty).toBe(true);
      editor.commands.insertContent("x");
      expect(editor.getHTML()).toContain("https://esempio.it/");
      editor.destroy();
    }
  });

  it("i titoli di ogni livello", () => {
    const pagina = giro("<h1>a</h1><h2>b</h2><h3>c</h3><h4>d</h4>");
    expect([...pagina.children].slice(0, 4).map((e) => e.tagName)).toEqual(["H1", "H2", "H3", "H4"]);
  });

  it("riaprire e risalvare non cambia più niente", () => {
    const html = '<h4>T</h4><p>a <img src="https://esempio.it/1.jpg" alt="x"></p>'
      + "<table><tbody><tr><td>1</td><td>2</td></tr></tbody></table>"
      + '<video src="https://esempio.it/v.mp4" controls></video><p>fine</p>';
    const una = giro(html).innerHTML;
    expect(giro(una).innerHTML).toBe(una);
  });
});

describe("il testo si manda solo se qualcuno l'ha modificato", () => {
  it("cambiando solo il titolo il testo non parte", () => {
    expect(testoDaMandare({ nuova: false, testo: "<p>a</p>", partenza: "<p>a</p>" })).toEqual({});
  });

  it("modificato, parte; e svuotato è una modifica", () => {
    expect(testoDaMandare({ nuova: false, testo: "<p>b</p>", partenza: "<p>a</p>" })).toEqual({ content: "<p>b</p>" });
    expect(testoDaMandare({ nuova: false, testo: "", partenza: "<p>a</p>" })).toEqual({ content: "" });
  });

  it("una notizia nuova lo manda sempre", () => {
    expect(testoDaMandare({ nuova: true, testo: "", partenza: "" })).toEqual({ content: "" });
  });
});
