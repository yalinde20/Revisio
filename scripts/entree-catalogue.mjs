// Fiche d'un cours dans le catalogue, construite à partir de son paquet.
// Partagée par publier.mjs (Firestore) et indexer.mjs (développement local).
export function entreeCatalogue(p) {
  return {
    id: p.id,
    matiere: p.matiere,
    titre: p.titre,
    ...(p.etudes ? { etudes: p.etudes } : {}),
    ...(p.groupe ? { groupe: p.groupe } : {}),
    genereLe: p.genereLe,
    nbCartes: p.cartes.length,
    nbQcm: p.qcm.length,
    nbExercices: p.exercices.length,
  };
}
