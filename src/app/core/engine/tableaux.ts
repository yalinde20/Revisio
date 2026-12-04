import { EtapeTableaux } from '../models/paquet';

/**
 * Exercices « tableaux à compléter » (algorithme de Little, calculs en grille).
 * Les saisies d'une étape sont indexées par `g-i-j` (case de la grille g, ligne i, colonne j)
 * et `c-k` (champ numéro k).
 */
export type Saisies = Record<string, string>;

export const cleCase = (g: number, i: number, j: number): string => `${g}-${i}-${j}`;
export const cleChamp = (k: number): string => `c-${k}`;

const INFINI = new Set(['inf', 'inf.', '∞', '+∞', 'infini', 'infinity', '+inf']);

/** Écriture canonique : virgule décimale tolérée, « inf », « inf. » et « ∞ » équivalents. */
export function normaliserValeur(texte: string): string {
  const t = texte.trim().toLowerCase().replace(/\s+/g, '').replace(',', '.').replace(/[−–]/g, '-');
  return INFINI.has(t) ? 'inf' : t;
}

/** Nombre représenté par un texte normalisé : « 3.5 », « -2 » ou une fraction « 35/79 ». NaN sinon. */
export function versNombre(texte: string): number {
  const fraction = /^(-?\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/.exec(texte);
  if (fraction) return Number(fraction[2]) === 0 ? NaN : Number(fraction[1]) / Number(fraction[2]);
  return texte === '' ? NaN : Number(texte);
}

/** Vrai si la saisie vaut la valeur attendue (comparaison numérique, fractions acceptées, tolérance absolue optionnelle). */
export function memeValeur(saisie: string, attendu: string, tolerance = 0): boolean {
  const s = normaliserValeur(saisie);
  const a = normaliserValeur(attendu);
  if (s === '') return false;
  if (s === a) return true;
  if (s === 'inf' || a === 'inf') return false;
  const ns = versNombre(s);
  const na = versNombre(a);
  if (Number.isNaN(ns) || Number.isNaN(na)) return false;
  return Math.abs(ns - na) <= Math.max(tolerance, 1e-9);
}

export interface ResultatEtape {
  /** Résultat de chaque case ou champ à remplir, par clé. Les cases données ne figurent pas ici. */
  resultats: Record<string, boolean>;
  reussi: boolean;
}

export function verifierEtape(etape: EtapeTableaux, saisies: Saisies): ResultatEtape {
  const resultats: Record<string, boolean> = {};
  (etape.tableaux ?? []).forEach((g, gi) => {
    g.attendu.forEach((ligne, i) =>
      ligne.forEach((valeur, j) => {
        if (valeur === null || g.fixes?.[i]?.[j]) return;
        const k = cleCase(gi, i, j);
        resultats[k] = memeValeur(saisies[k] ?? '', valeur, g.tolerance ?? 0);
      }),
    );
  });
  (etape.champs ?? []).forEach((c, ki) => {
    const k = cleChamp(ki);
    resultats[k] = c.reponses.some((r) => memeValeur(saisies[k] ?? '', r, c.tolerance ?? 0));
  });
  return { resultats, reussi: Object.values(resultats).every(Boolean) };
}

/** Toutes les bonnes valeurs de l'étape, pour afficher la solution. */
export function solutionEtape(etape: EtapeTableaux): Saisies {
  const s: Saisies = {};
  (etape.tableaux ?? []).forEach((g, gi) => {
    g.attendu.forEach((ligne, i) =>
      ligne.forEach((valeur, j) => {
        if (valeur !== null) s[cleCase(gi, i, j)] = valeur;
      }),
    );
  });
  (etape.champs ?? []).forEach((c, ki) => (s[cleChamp(ki)] = c.reponses[0]));
  return s;
}

/** Saisies initiales : les cases données sont préremplies, le reste est vide. */
export function saisiesInitiales(etape: EtapeTableaux): Saisies {
  const s: Saisies = {};
  (etape.tableaux ?? []).forEach((g, gi) => {
    g.attendu.forEach((ligne, i) =>
      ligne.forEach((valeur, j) => {
        if (valeur !== null && g.fixes?.[i]?.[j]) s[cleCase(gi, i, j)] = valeur;
      }),
    );
  });
  return s;
}
