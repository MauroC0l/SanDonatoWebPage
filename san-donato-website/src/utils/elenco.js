/** ["a", "b", "c"] → "a, b e c": come lo si direbbe a voce. */
export function elenco(voci) {
  if (voci.length <= 1) return voci.join("");
  return `${voci.slice(0, -1).join(", ")} e ${voci[voci.length - 1]}`;
}
