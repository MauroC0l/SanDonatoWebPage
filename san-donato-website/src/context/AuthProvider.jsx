import { useEffect, useMemo, useState, useCallback } from "react";
import { useLocation } from "react-router-dom";
import { fetchCurrentUser, login as apiLogin, logout as apiLogout } from "../api/adminApi";
import { ruoloDi, ricordaRuolo } from "../utils/percorsi";
import { vistoDa } from "../utils/ruoli";
import { AuthContext } from "./auth";

export function AuthProvider({ children }) {
  const [account, setUser] = useState(null);

  /* Chi ha più ruoli ne usa uno per volta: quello dell'indirizzo aperto. Qui
     e non nelle pagine, così "user" è già la persona vista da quel ruolo e il
     resto del sito non deve sapere che ne esistono altri. */
  const ruoloQui = ruoloDi(useLocation().pathname);
  const user = useMemo(() => vistoDa(account, ruoloQui), [account, ruoloQui]);

  const inUso = user && user.role === ruoloQui ? ruoloQui : null;
  useEffect(() => { if (inUso) ricordaRuolo(inUso); }, [inUso]);

  // Si parte sempre da "checking": la sessione vive in un cookie httpOnly,
  // che il JavaScript non può leggere. L'unico modo di sapere se c'è è
  // chiederlo al server. Senza questo stato la pagina di accesso apparirebbe
  // per un istante anche a chi è già dentro.
  const [status, setStatus] = useState("checking");

  useEffect(() => {
    if (status !== "checking") return;

    let attivo = true;

    fetchCurrentUser()
      .then((profilo) => {
        if (!attivo) return;
        // Nessuna sessione aperta è una risposta legittima, non un errore
        setUser(profilo);
        setStatus(profilo ? "authenticated" : "anonymous");
      })
      .catch(() => {
        if (!attivo) return;
        setUser(null);
        setStatus("anonymous");
      });

    return () => { attivo = false; };
  }, [status]);

  const login = useCallback(async (email, password, remember) => {
    const profilo = await apiLogin(email, password, remember);
    setUser(profilo);
    setStatus("authenticated");
    return profilo;
  }, []);

  /**
   * Rilegge dal server chi è connesso.
   *
   * Serve dopo un'operazione che cambia l'utente senza passare dal login:
   * la registrazione, che apre già la sessione lato server, e il cambio
   * password, dopo il quale l'obbligo di cambiarla deve sparire.
   */
  const ricarica = useCallback(async () => {
    const profilo = await fetchCurrentUser();
    setUser(profilo);
    setStatus(profilo ? "authenticated" : "anonymous");
    return profilo;
  }, []);

  const endSession = useCallback(() => {
    // L'uscita va detta anche al server: il cookie da solo non basta,
    // la sessione va tolta dalla tabella o resterebbe valida altrove.
    apiLogout().catch(() => {});
    setUser(null);
    setStatus("anonymous");
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        status,
        isChecking: status === "checking",
        isAuthenticated: status === "authenticated",
        login,
        ricarica,
        // Chi deve cambiare la password prima di poter fare altro
        deveCambiarePassword: !!user?.mustChangePassword,
        logout: endSession,
        // Chiamata quando una richiesta fallisce con AuthError: la sessione
        // va chiusa ovunque, non solo nella schermata che se n'è accorta.
        sessionExpired: endSession
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
