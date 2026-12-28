import { ETUDES } from '../etudes';
import { EntreeCatalogue } from '../models/paquet';
import { normaliser } from './verification';

/** Réglages d'affichage de l'élève. */
export interface Preferences {
  /** Identifiants des études suivies. */
  etudes: string[];
  /** Identifiants des cours masqués. */
  masques: string[];
  /** Date de la dernière modification (ISO) : la plus récente gagne entre appareils. */
  majLe: string;
}

export interface Etude {
  id: string;
  nom: string;
}

export interface GroupeCours<T> {
  nom: string;
  cours: T[];
}

export interface SectionEtude<T> extends Etude {
  /** Cours sans groupe, affichés directement. */
  directs: T[];
  groupes: GroupeCours<T>[];
}

/** Section des cours sans étude, visibles par tout le monde. */
export const SANS_ETUDE: Etude = { id: '', nom: 'Autres cours' };
const DERNIER_GROUPE = 'Autres matières';

/** Études présentes dans le catalogue, dans l'ordre de `ETUDES`, puis les inconnues (app pas encore à jour). */
export function etudesDisponibles(catalogue: readonly EntreeCatalogue[]): Etude[] {
  const presentes = new Set(catalogue.flatMap((c) => c.etudes ?? []));
  const connues = ETUDES.filter((e) => presentes.delete(e.id));
  return [...connues, ...[...presentes].sort().map((id) => ({ id, nom: id }))];
}

/** Cours des études choisies, masqués compris. Sans étude choisie, ou pour un cours sans étude : tout passe. */
export function coursDesEtudes(catalogue: readonly EntreeCatalogue[], etudes: readonly string[]): EntreeCatalogue[] {
  if (etudes.length === 0) return [...catalogue];
  return catalogue.filter((c) => !c.etudes?.length || c.etudes.some((e) => etudes.includes(e)));
}

/** Cours à afficher sur l'accueil. Préférences inconnues (`null`) : tout le catalogue. */
export function coursVisibles(catalogue: readonly EntreeCatalogue[], prefs: Preferences | null): EntreeCatalogue[] {
  if (!prefs) return [...catalogue];
  const masques = new Set(prefs.masques);
  return coursDesEtudes(catalogue, prefs.etudes).filter((c) => !masques.has(c.id));
}

/** Tous les mots cherchés doivent apparaître (titre, matière ou groupe), sans tenir compte des accents ni de la casse. */
export function correspond(cours: EntreeCatalogue, recherche: string): boolean {
  const texte = normaliser(`${cours.titre} ${cours.matiere} ${cours.groupe ?? ''}`);
  return normaliser(recherche)
    .split(' ')
    .every((mot) => texte.includes(mot));
}

/**
 * Range les cours par étude puis par groupe. Un cours commun à plusieurs études choisies n'apparaît
 * qu'une fois, dans la première. `etudes` vide : toutes les études sont prises en compte.
 */
export function organiser<T>(
  lignes: readonly T[],
  coursDe: (ligne: T) => EntreeCatalogue,
  etudes: readonly string[],
): SectionEtude<T>[] {
  const disponibles = etudesDisponibles(lignes.map(coursDe)).filter((e) => etudes.length === 0 || etudes.includes(e.id));
  const sections = new Map<string, SectionEtude<T>>(
    [...disponibles, SANS_ETUDE].map((e) => [e.id, { ...e, directs: [], groupes: [] }]),
  );
  for (const ligne of lignes) {
    const cours = coursDe(ligne);
    const etude = disponibles.find((e) => cours.etudes?.includes(e.id)) ?? SANS_ETUDE;
    const section = sections.get(etude.id)!;
    if (!cours.groupe) {
      section.directs.push(ligne);
      continue;
    }
    const groupe = section.groupes.find((g) => g.nom === cours.groupe);
    if (groupe) groupe.cours.push(ligne);
    else section.groupes.push({ nom: cours.groupe, cours: [ligne] });
  }
  for (const s of sections.values()) s.groupes.sort((a, b) => comparerGroupes(a.nom, b.nom));
  return [...sections.values()].filter((s) => s.directs.length + s.groupes.length > 0);
}

/** UE7 avant UE12, et « Autres matières » en dernier. */
function comparerGroupes(a: string, b: string): number {
  return Number(a === DERNIER_GROUPE) - Number(b === DERNIER_GROUPE) || a.localeCompare(b, 'fr', { numeric: true });
}

/** Relit des préférences venues du stockage ou de Firestore. `null` si elles sont illisibles. */
export function lirePreferences(brut: unknown): Preferences | null {
  if (typeof brut !== 'object' || brut === null) return null;
  const { etudes, masques, majLe } = brut as Record<string, unknown>;
  const textes = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');
  if (!textes(etudes) || !textes(masques) || typeof majLe !== 'string') return null;
  return { etudes, masques, majLe };
}
