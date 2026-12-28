/**
 * Types du paquet de cours. Reflètent `schema/paquet.schema.json` (schemaVersion 1),
 * le format produit par la commande /reviser du Jarvis.
 */
export interface Source {
  fichier: string;
  lieu?: string;
}

export type Origine = 'cours' | 'notes_perso' | 'bonus';

interface ElementBase {
  id: string;
  tags?: string[];
  source: Source;
  aVerifier?: boolean;
  origine?: Origine;
}

export interface CarteVraiFaux extends ElementBase {
  type: 'vrai_faux';
  enonce: string;
  vrai: boolean;
  explication: string;
}

export interface CarteReponseCourte extends ElementBase {
  type: 'reponse_courte';
  enonce: string;
  /** Réponses acceptées, la première est celle affichée. */
  reponses: string[];
  explication: string;
}

export type Carte = CarteVraiFaux | CarteReponseCourte;

export interface OptionQcm {
  texte: string;
  correcte: boolean;
  explication: string;
}

export interface Qcm extends ElementBase {
  /** Numéro du QCM (1, 2, 3...) auquel appartient la question. Absent : QCM 1. */
  serie?: number;
  enonce: string;
  options: OptionQcm[];
  difficulte: 1 | 2 | 3;
}

export type TypeExercice = 'question' | 'prediction' | 'requete' | 'parsons' | 'debogage' | 'calcul' | 'tableaux';

/** Grille à compléter. `attendu[i][j]` : bonne valeur ; `null` : case grisée (diagonale, ligne ou colonne supprimée). */
export interface GrilleTableau {
  titre?: string;
  lignes: string[];
  colonnes: string[];
  attendu: (string | null)[][];
  /** `fixes[i][j]` à vrai : la valeur est donnée (affichée, non modifiable). */
  fixes?: boolean[][];
  /** Écart absolu toléré sur les cases numériques (arrondis). */
  tolerance?: number;
}

/** Champ de saisie isolé d'une étape (borne, regret maximal, arc choisi...). */
export interface ChampTableau {
  etiquette: string;
  /** Réponses acceptées, la première est celle affichée dans la solution. */
  reponses: string[];
  /** Écart absolu toléré pour une réponse numérique. */
  tolerance?: number;
}

export interface EtapeTableaux {
  /** Consigne de l'étape, en Markdown. */
  consigne: string;
  tableaux?: GrilleTableau[];
  champs?: ChampTableau[];
  /** Explication affichée une fois l'étape vérifiée, en Markdown. */
  explication?: string;
}

/**
 * Générateur de valeurs : l'app tire de nouvelles valeurs à chaque ouverture de l'exercice et calcule elle-même
 * l'énoncé, les données, les étapes et la correction. Le contenu statique de l'exercice sert de secours.
 */
export interface Generateur {
  /** Identifiant du générateur (ex. `little-complet`, `integrale-main`). */
  type: string;
  /** Paramètres propres au générateur (taille, plages de valeurs...). */
  [parametre: string]: unknown;
}

export interface Exercice extends ElementBase {
  type: TypeExercice;
  titre: string;
  /** Section d'affichage dans la liste (ex. « Théorie · Questions de cours »). */
  section?: string;
  enonce: string;
  donnees?: string;
  lignes?: string[];
  distracteurs?: string[];
  /** Type `tableaux` uniquement : étapes à compléter dans l'ordre. */
  etapes?: EtapeTableaux[];
  /** Valeurs tirées au hasard à chaque ouverture (type `tableaux`). */
  generateur?: Generateur;
  indices?: string[];
  correction: string;
  difficulte: 1 | 2 | 3;
}

export interface PaquetSource {
  fichier: string;
  type: 'pdf' | 'docx' | 'md' | 'txt' | 'image' | 'autre';
  pages?: string;
}

export interface Paquet {
  schemaVersion: 1;
  id: string;
  matiere: string;
  titre: string;
  /** Identifiants des études concernées (voir `core/etudes.ts`). Absent : visible par tous. */
  etudes?: string[];
  /** Groupe repliable de l'accueil, ex. « UE7 ». Absent : affiché directement sous l'étude. */
  groupe?: string;
  description?: string;
  genereLe: string;
  sources: PaquetSource[];
  cartes: Carte[];
  qcm: Qcm[];
  exercices: Exercice[];
  fiche: string;
  carteMentale: string;
  pointsAVerifier: { texte: string; source?: Source }[];
}

/** Ligne du catalogue (fichier `content/index.json`, produit par `npm run indexer`). */
export interface EntreeCatalogue {
  id: string;
  matiere: string;
  titre: string;
  /** Identifiants des études concernées (voir `core/etudes.ts`). Absent : visible par tous. */
  etudes?: string[];
  /** Groupe repliable de l'accueil, ex. « UE7 ». Absent : affiché directement sous l'étude. */
  groupe?: string;
  genereLe: string;
  nbCartes: number;
  nbQcm: number;
  nbExercices: number;
}
