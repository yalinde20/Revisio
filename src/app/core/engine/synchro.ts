/**
 * Fusion de la progression locale et de la progression distante (Firestore).
 * Règle : pour une même clé, la version la plus récente gagne. Une clé présente d'un seul côté
 * est copiée de l'autre.
 */
export interface ResultatFusion<T> {
  /** Lignes à écrire sur l'appareil. */
  versLocal: T[];
  /** Lignes à écrire dans Firestore. */
  versDistant: T[];
}

export function fusionner<T extends { cle: string }>(
  locales: readonly T[],
  distantes: readonly T[],
  horodatage: (ligne: T) => number,
): ResultatFusion<T> {
  const distantesParCle = new Map(distantes.map((l) => [l.cle, l]));
  const localesParCle = new Map(locales.map((l) => [l.cle, l]));
  const versLocal: T[] = [];
  const versDistant: T[] = [];

  for (const local of locales) {
    const distante = distantesParCle.get(local.cle);
    if (!distante) versDistant.push(local);
    else if (horodatage(local) > horodatage(distante)) versDistant.push(local);
    else if (horodatage(distante) > horodatage(local)) versLocal.push(distante);
  }
  for (const distante of distantes) {
    if (!localesParCle.has(distante.cle)) versLocal.push(distante);
  }
  return { versLocal, versDistant };
}

/** Horodatage d'une chaîne ISO, 0 si elle est absente ou invalide. */
export function horodatage(iso: string | undefined): number {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(t) ? 0 : t;
}
