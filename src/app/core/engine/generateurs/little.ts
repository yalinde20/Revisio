/**
 * Algorithme de Little (voyageur de commerce, recherche arborescente) : solveur et tirage d'instances.
 *
 * Conventions du cours (R5.A.12, L. Wehrlé) :
 * - ligne = ville de départ, colonne = ville d'arrivée, l'arc (BD) va de B à D ;
 * - on retranche le minimum de chaque ligne puis de chaque colonne : la somme est la borne ;
 * - le regret d'un zéro est le minimum de sa ligne hors ce zéro plus le minimum de sa colonne hors ce zéro ;
 * - on sépare sur le zéro de regret maximal : « pas (ij) » (infini en (i,j), borne = parent + regret) et
 *   « (ij) » (ligne i et colonne j supprimées, arc de fermeture de la chaîne interdit) ;
 * - on développe la feuille de borne minimale, jusqu'à ce que cette feuille soit une matrice 2 × 2.
 */
import { Alea } from './alea';

export const INF = Number.POSITIVE_INFINITY;
export type Matrice = number[][];
export type Arc = readonly [string, string];

export const VILLES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

export interface Reduction {
  m: Matrice;
  minLignes: number[];
  minColonnes: number[];
  coutLignes: number;
  coutColonnes: number;
  /** Somme des minimums retranchés (infinie si une ligne ou une colonne est entièrement interdite). */
  cout: number;
}

export interface Noeud {
  /** « racine », « (AC) », « (AC), pas (DB) »... */
  nom: string;
  /** Villes en ligne (fins de chaînes) et en colonne (débuts de chaînes). */
  lignes: string[];
  colonnes: string[];
  /** Matrice déjà réduite. */
  m: Matrice;
  borne: number;
  chaines: string[][];
  /** Arcs empruntés depuis la racine. */
  arcs: Arc[];
  profondeur: number;
  /** Dernière décision : on a emprunté l'arc (vrai) ou interdit l'arc (faux). */
  emprunte: boolean;
}

export interface Regret {
  i: number;
  j: number;
  valeur: number;
}

export interface Developpement {
  noeud: Noeud;
  regrets: Regret[];
  arc: Arc;
  regretMax: number;
  pas: Noeud;
  emprunte: Noeud;
  /** Feuilles de l'arbre après ce développement, de la plus petite borne à la plus grande. */
  feuilles: Noeud[];
  /** Feuille développée ensuite (ou solution complète). */
  suivante: Noeud;
  /** Vrai si la feuille suivante n'est pas un enfant du nœud qu'on vient de développer. */
  retour: boolean;
}

export interface Resolution {
  villes: string[];
  couts: Matrice;
  racine: Noeud;
  reductionRacine: Reduction;
  developpements: Developpement[];
  finale: Noeud;
  cout: number;
  /** Cycle hamiltonien optimal, à partir de la première ville. */
  cycle: string[];
  /** Nombre de fois où l'on revient à une feuille plus ancienne. */
  retours: number;
}

export type Egalites = 'rejeter' | 'regle';

export const libelleArc = (a: Arc): string => `(${a[0]}${a[1]})`;

export function reduire(m: Matrice): Reduction {
  const r = m.map((l) => [...l]);
  const minLignes = r.map((l) => Math.min(...l));
  r.forEach((l, i) => {
    if (Number.isFinite(minLignes[i])) for (let j = 0; j < l.length; j++) l[j] -= minLignes[i];
  });
  const p = r[0]?.length ?? 0;
  const minColonnes: number[] = [];
  for (let j = 0; j < p; j++) minColonnes.push(Math.min(...r.map((l) => l[j])));
  for (let j = 0; j < p; j++) {
    if (Number.isFinite(minColonnes[j])) for (const l of r) l[j] -= minColonnes[j];
  }
  const somme = (t: number[]): number => t.reduce((s, x) => s + x, 0);
  const coutLignes = somme(minLignes);
  const coutColonnes = somme(minColonnes);
  return { m: r, minLignes, minColonnes, coutLignes, coutColonnes, cout: coutLignes + coutColonnes };
}

export function regrets(m: Matrice): Regret[] {
  const res: Regret[] = [];
  m.forEach((ligne, i) =>
    ligne.forEach((v, j) => {
      if (v !== 0) return;
      let minL = INF;
      ligne.forEach((x, k) => {
        if (k !== j) minL = Math.min(minL, x);
      });
      let minC = INF;
      m.forEach((l, k) => {
        if (k !== i) minC = Math.min(minC, l[j]);
      });
      res.push({ i, j, valeur: minL + minC });
    }),
  );
  return res;
}

function nomEnfant(parent: Noeud, etiquette: string): string {
  return parent.nom === 'racine' ? etiquette : `${parent.nom}, ${etiquette}`;
}

/** Feuille « pas (ij) » : l'arc est interdit puis la matrice est réduite. */
function feuillePas(parent: Noeud, i: number, j: number): Noeud {
  const m = parent.m.map((l) => [...l]);
  m[i][j] = INF;
  const red = reduire(m);
  const arc: Arc = [parent.lignes[i], parent.colonnes[j]];
  return {
    ...parent,
    nom: nomEnfant(parent, `pas ${libelleArc(arc)}`),
    m: red.m,
    borne: parent.borne + red.cout,
    profondeur: parent.profondeur + 1,
    emprunte: false,
  };
}

/** Feuille « (ij) » : ligne i et colonne j supprimées, arc de fermeture interdit, matrice réduite. */
function feuilleEmprunte(parent: Noeud, i: number, j: number): Noeud {
  const arc: Arc = [parent.lignes[i], parent.colonnes[j]];
  const lignes = parent.lignes.filter((_, k) => k !== i);
  const colonnes = parent.colonnes.filter((_, k) => k !== j);
  const m = parent.m.filter((_, k) => k !== i).map((l) => l.filter((_, k) => k !== j));

  const avant = parent.chaines.find((c) => c[c.length - 1] === arc[0]);
  const apres = parent.chaines.find((c) => c[0] === arc[1]);
  if (!avant || !apres || avant === apres) throw new Error('chaînes incohérentes');
  const fusion = [...avant, ...apres];
  const chaines = parent.chaines.filter((c) => c !== avant && c !== apres).concat([fusion]);
  const li = lignes.indexOf(fusion[fusion.length - 1]);
  const cj = colonnes.indexOf(fusion[0]);
  if (li >= 0 && cj >= 0) m[li][cj] = INF;

  const red = reduire(m);
  return {
    nom: nomEnfant(parent, libelleArc(arc)),
    lignes,
    colonnes,
    m: red.m,
    borne: parent.borne + red.cout,
    chaines,
    arcs: [...parent.arcs, arc],
    profondeur: parent.profondeur + 1,
    emprunte: true,
  };
}

/** Coût du meilleur cycle hamiltonien par énumération (contrôle des résultats, n petit). */
export function coutForceBrute(couts: Matrice): number {
  const n = couts.length;
  let meilleur = INF;
  const utilise = new Array<boolean>(n).fill(false);
  utilise[0] = true;
  const parcourir = (courant: number, vus: number, cout: number): void => {
    if (cout >= meilleur) return;
    if (vus === n) {
      meilleur = Math.min(meilleur, cout + couts[courant][0]);
      return;
    }
    for (let v = 1; v < n; v++) {
      if (utilise[v]) continue;
      utilise[v] = true;
      parcourir(v, vus + 1, cout + couts[courant][v]);
      utilise[v] = false;
    }
  };
  parcourir(0, 1, 0);
  return meilleur;
}

export interface Separation {
  liste: Regret[];
  max: number;
  arc: Arc;
  pas: Noeud;
  emprunte: Noeud;
}

/** Calcule les regrets d'un nœud, choisit l'arc de séparation et construit les deux feuilles. */
export function developper(courante: Noeud, egalites: Egalites): Separation | null {
  const liste = regrets(courante.m);
  if (liste.length === 0 || liste.some((r) => !Number.isFinite(r.valeur))) return null;
  const max = Math.max(...liste.map((r) => r.valeur));
  let meilleurs = liste.filter((r) => r.valeur === max);
  if (meilleurs.length > 1) {
    if (egalites === 'rejeter') return null;
    meilleurs = [...meilleurs].sort(
      (a, b) =>
        courante.lignes[a.i].localeCompare(courante.lignes[b.i]) || courante.colonnes[a.j].localeCompare(courante.colonnes[b.j]),
    );
  }
  const choisi = meilleurs[0];
  const arc: Arc = [courante.lignes[choisi.i], courante.colonnes[choisi.j]];
  return { liste, max, arc, pas: feuillePas(courante, choisi.i, choisi.j), emprunte: feuilleEmprunte(courante, choisi.i, choisi.j) };
}

/**
 * Déroule l'algorithme. Avec `egalites = 'rejeter'`, renvoie `null` dès qu'un choix n'est pas unique
 * (deux regrets maximaux, deux feuilles de même borne minimale) ou qu'un regret est infini :
 * la réponse attendue n'a alors aucune ambiguïté. Avec `'regle'`, applique la règle supposée
 * (premier arc dans l'ordre alphabétique, feuille la plus profonde qui emprunte l'arc, la plus récente à égalité).
 */
export function creerRacine(couts: Matrice, villes: string[]): Noeud | null {
  const initiale = couts.map((l, i) => l.map((v, j) => (i === j ? INF : v)));
  const red = reduire(initiale);
  if (!Number.isFinite(red.cout)) return null;
  return {
    nom: 'racine',
    lignes: [...villes],
    colonnes: [...villes],
    m: red.m,
    borne: red.cout,
    chaines: villes.map((v) => [v]),
    arcs: [],
    profondeur: 0,
    emprunte: false,
  };
}

export function resoudre(couts: Matrice, villes: string[], egalites: Egalites = 'rejeter'): Resolution | null {
  const n = villes.length;
  const racine = creerRacine(couts, villes);
  if (!racine) return null;
  const red = reduire(couts.map((l, i) => l.map((v, j) => (i === j ? INF : v))));

  let feuilles: Noeud[] = [racine];
  const developpements: Developpement[] = [];
  let retours = 0;

  for (let tour = 0; tour < 200; tour++) {
    const min = Math.min(...feuilles.map((f) => f.borne));
    if (!Number.isFinite(min)) return null;
    let candidates = feuilles.filter((f) => f.borne === min);
    if (candidates.length > 1) {
      if (egalites === 'rejeter') return null;
      // plus profonde d'abord, puis celle qui emprunte l'arc, puis la plus récente
      candidates = [...candidates].reverse().sort((a, b) => b.profondeur - a.profondeur || Number(b.emprunte) - Number(a.emprunte));
    }
    const courante = candidates[0];

    if (developpements.length > 0) {
      const precedent = developpements[developpements.length - 1];
      precedent.suivante = courante;
      precedent.retour = courante !== precedent.pas && courante !== precedent.emprunte;
      if (precedent.retour) retours++;
    }
    if (courante.lignes.length === 2) {
      return conclure(couts, villes, racine, red, developpements, courante, retours, n);
    }

    const dev = developper(courante, egalites);
    if (!dev) return null;
    const { liste, max, arc, pas, emprunte } = dev;
    feuilles = feuilles.filter((f) => f !== courante).concat([emprunte, pas]);
    const triees = [...feuilles].sort((a, b) => a.borne - b.borne);
    developpements.push({
      noeud: courante,
      regrets: liste,
      arc,
      regretMax: max,
      pas,
      emprunte,
      feuilles: triees,
      suivante: courante,
      retour: false,
    });
  }
  return null;
}

function conclure(
  couts: Matrice,
  villes: string[],
  racine: Noeud,
  reductionRacine: Reduction,
  developpements: Developpement[],
  finale: Noeud,
  retours: number,
  n: number,
): Resolution | null {
  const arcs: Arc[] = [...finale.arcs];
  finale.m.forEach((ligne, i) =>
    ligne.forEach((v, j) => {
      if (Number.isFinite(v)) arcs.push([finale.lignes[i], finale.colonnes[j]]);
    }),
  );
  if (arcs.length !== n) return null;
  const suivant = new Map(arcs.map((a) => [a[0], a[1]]));
  const cycle = [villes[0]];
  for (let k = 1; k < n; k++) {
    const v = suivant.get(cycle[k - 1]);
    if (v === undefined || cycle.includes(v)) return null;
    cycle.push(v);
  }
  if (suivant.get(cycle[n - 1]) !== villes[0]) return null;
  const idx = (v: string): number => villes.indexOf(v);
  let cout = 0;
  for (let k = 0; k < n; k++) cout += couts[idx(cycle[k])][idx(cycle[(k + 1) % n])];
  if (cout !== finale.borne) return null;
  return { villes, couts, racine, reductionRacine, developpements, finale, cout, cycle, retours };
}

export interface OptionsMatrice {
  min: number;
  max: number;
  /** Matrice symétrique (distances). */
  symetrique?: boolean;
  /** Distances entre points tirés dans le plan (matrice euclidienne, en « km »). */
  plan?: boolean;
}

export function matriceAleatoire(alea: Alea, n: number, o: OptionsMatrice): Matrice {
  const m: Matrice = Array.from({ length: n }, () => new Array<number>(n).fill(INF));
  if (o.plan) {
    const pts = Array.from({ length: n }, () => [alea.entier(0, o.max), alea.entier(0, o.max)]);
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const d = Math.max(1, Math.round(Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1])));
        m[i][j] = d;
        m[j][i] = d;
      }
    return m;
  }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      if (o.symetrique && j < i) m[i][j] = m[j][i];
      else m[i][j] = alea.entier(o.min, o.max);
    }
  return m;
}

export interface ParamsLittle {
  n: number;
  cout?: [number, number];
  symetrique?: boolean;
  plan?: boolean;
  /** Nœuds développés en plus du minimum (n - 2) : [min, max]. */
  extra?: [number, number];
  /** Exiger au moins un retour à une feuille plus ancienne. */
  retour?: boolean;
  /** Égalités : tirage sans égalité (défaut) ou règle alphabétique appliquée (matrices symétriques). */
  egalites?: Egalites;
}

/** Tire une matrice dont la résolution est sans ambiguïté et conforme aux paramètres. */
export function tirerResolution(alea: Alea, p: ParamsLittle, essais = 6000): Resolution | null {
  const [min, max] = p.cout ?? [1, 30];
  const villes = VILLES.slice(0, p.n);
  for (let t = 0; t < essais; t++) {
    const couts = matriceAleatoire(alea, p.n, { min, max, symetrique: p.symetrique, plan: p.plan });
    const r = resoudre(couts, villes, p.egalites ?? 'rejeter');
    if (!r) continue;
    const extra = r.developpements.length - (p.n - 2);
    if (p.extra && (extra < p.extra[0] || extra > p.extra[1])) continue;
    if (p.retour && r.retours === 0) continue;
    if (r.cout !== coutForceBrute(couts)) continue;
    return r;
  }
  return null;
}
