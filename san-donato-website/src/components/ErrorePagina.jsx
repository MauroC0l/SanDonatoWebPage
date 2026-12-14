import { Component } from "react";

/**
 * Quello che si vede quando una pagina si rompe, invece del bianco.
 *
 * React, davanti a un errore che nessuno raccoglie, toglie tutto: lo schermo
 * resta vuoto e chi guarda non sa se aspettare. È una classe perché gli errori
 * di una pagina si raccolgono solo così.
 *
 * Cambiando indirizzo ci riprova: la pagina rotta era un'altra.
 */
export default class ErrorePagina extends Component {
  state = { errore: null, percorso: this.props.percorso };

  static getDerivedStateFromError(errore) {
    return { errore };
  }

  static getDerivedStateFromProps(props, stato) {
    return props.percorso === stato.percorso ? null : { errore: null, percorso: props.percorso };
  }

  render() {
    if (!this.state.errore) return this.props.children;

    return (
      <div className="errore-pagina" role="alert">
        <h1>Questa pagina non si è aperta</h1>
        <p>
          Può essere la connessione, o una versione nuova del sito uscita in questo
          momento. Di solito basta ricaricare.
        </p>
        <div className="errore-pagina-azioni">
          <button type="button" onClick={() => window.location.reload()}>Ricarica la pagina</button>
          <a href="/">Torna alla home</a>
        </div>
      </div>
    );
  }
}
