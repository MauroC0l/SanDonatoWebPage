/**
 * Le linee del campo, viste dall'alto: il disegno che sta dietro alle testate
 * delle pagine interne. Ogni sport ha il suo, con le misure vere (in metri),
 * perché chi ci gioca se ne accorge se l'area è sbagliata.
 *
 * Solo decorazione: il colore e quanto si vede li decide il CSS di chi lo usa.
 */

/** Una metà disegnata, e la stessa specchiata dall'altra parte. */
function DueMeta({ larghezza, children }) {
  return (
    <>
      {children}
      <g transform={`translate(${larghezza} 0) scale(-1 1)`}>{children}</g>
    </>
  );
}

const CAMPI = {
  Calcio: {
    misure: [105, 68],
    linee: (
      <>
        <path d="M52.5 0V68" />
        <circle cx="52.5" cy="34" r="9.15" />
        <circle cx="52.5" cy="34" r=".5" />
        <DueMeta larghezza={105}>
          <path d="M0 13.84H16.5V54.16H0M0 24.84H5.5V43.16H0" />
          <path d="M16.5 26.69A9.15 9.15 0 0 1 16.5 41.31" />
          <path d="M0 2A2 2 0 0 0 2 0M2 68A2 2 0 0 0 0 66" />
          <circle cx="11" cy="34" r=".4" />
        </DueMeta>
      </>
    )
  },
  Pallavolo: {
    misure: [18, 9],
    linee: (
      <>
        {/* La rete, con le maglie, e i due pali fuori dal campo */}
        <path d="M8.75 -.6V9.6M9.25 -.6V9.6" />
        <path d={Array.from({ length: 21 }, (_, i) => `M8.75 ${i * 0.5 - 0.5}h.5`).join("")} />
        <circle cx="9" cy="-.9" r=".2" />
        <circle cx="9" cy="9.9" r=".2" />
        <DueMeta larghezza={18}>
          <path d="M6 0V9" />
          <path d="M6 -1.2V-.2M6 9.2V10.2" strokeDasharray="3 3" />
        </DueMeta>
      </>
    )
  },
  Basket: {
    misure: [28, 15],
    linee: (
      <>
        <path d="M14 0V15" />
        <circle cx="14" cy="7.5" r="1.8" />
        <DueMeta larghezza={28}>
          <path d="M0 5.05H5.8V9.95H0" />
          <path d="M5.8 5.7A1.8 1.8 0 0 1 5.8 9.3" />
          <path d="M0 .9H2.99A6.75 6.75 0 0 1 2.99 14.1H0" />
          <path d="M1.2 6.6V8.4" />
          <circle cx="1.6" cy="7.5" r=".35" />
        </DueMeta>
      </>
    )
  }
};

export default function LineeCampo({ sport }) {
  const { misure: [l, h], linee } = CAMPI[sport] ?? CAMPI.Calcio;
  return (
    <svg
      className={`int-campo ${sport === "Pallavolo" ? "is-pallavolo" : ""}`}
      viewBox={`0 0 ${l} ${h}`}
      fill="none"
      stroke="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <rect width={l} height={h} />
      {linee}
    </svg>
  );
}
