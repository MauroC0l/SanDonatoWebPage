/**
 * Se è minorenne, adesso.
 *
 * Non "meno di diciotto anni compiuti oggi" ma proprio quello: chi compie
 * diciotto anni domani è minorenne stasera, e stasera in palestra qualcuno
 * deve poter chiamare un adulto.
 */
export function minorenne(dataNascita) {
  if (!dataNascita) return false;

  const nato = new Date(`${dataNascita}T00:00:00`);
  if (isNaN(nato.getTime())) return false;

  const maggiorenneDal = new Date(nato);
  maggiorenneDal.setFullYear(maggiorenneDal.getFullYear() + 18);

  return Date.now() < maggiorenneDal.getTime();
}
