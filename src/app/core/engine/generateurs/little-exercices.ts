/**
 * Exercices « algorithme de Little » générés : énoncés, grilles à compléter et explications
 * calculés à partir du solveur (voir `little.ts`).
 */
import { ChampTableau, EtapeTableaux, GrilleTableau } from '../../models/paquet';
import { Alea } from './alea';
import {
  Arc,
  Developpement,
  Egalites,
  INF,
  Matrice,
  Noeud,
  ParamsLittle,
  Reduction,
  Resolution,
  Separation,
  VILLES,
  creerRacine,
  developper,
  libelleArc,
  matriceAleatoire,
  reduire,
  tirerResolution,
} from './little';

export interface ExerciceGenere {
  enonce: string;
  donnees?: string;
  etapes: EtapeTableaux[];
  correction: string;
}

const RAPPELS =
  "Rappels de notation : la **ligne** est la ville de départ, la **colonne** la ville d'arrivée, et l'arc `(BD)` va de B à D. " +
  'Un arc interdit s\'écrit `inf` (ou `∞`). Une case grisée n\'existe pas (diagonale, ligne ou colonne supprimée).';

const REGLE_UNIQUE =
  "**Règles de choix** : la matrice est tirée de façon qu'il n'y ait aucune égalité (un seul regret maximal à chaque nœud, " +
  'une seule feuille de plus petite borne) : la réponse est unique. On développe toujours la feuille de borne minimale.';

const REGLE_ALPHABETIQUE =
  '**Règles de choix** (pour que la réponse soit unique) : si plusieurs zéros ont le même regret maximal, on prend le premier ' +
  "dans l'ordre alphabétique (ligne puis colonne). Pour continuer la recherche, on développe la feuille de borne minimale ; " +
  "à égalité, on prend celle qui **emprunte** l'arc (la plus profonde, puis la plus récente).";

const regle = (egalites: Egalites): string => (egalites === 'regle' ? REGLE_ALPHABETIQUE : REGLE_UNIQUE);

const valeur = (x: number): string => (x === INF ? 'inf' : String(x));

const liste = (elements: string[]): string =>
  elements.length <= 1 ? elements.join('') : `${elements.slice(0, -1).join(', ')} et ${elements[elements.length - 1]}`;

/** Tableau Markdown d'une matrice (cases de même ville en « – »). */
export function tableMarkdown(titre: string, lignes: string[], colonnes: string[], m: Matrice): string {
  const entete = `| | ${colonnes.join(' | ')} |`;
  const separateur = `|---|${colonnes.map(() => ':-:').join('|')}|`;
  const corps = lignes.map((l, i) => `| **${l}** | ${colonnes.map((c, j) => (l === c ? '–' : valeur(m[i][j]))).join(' | ')} |`);
  return `**${titre}**\n\n${[entete, separateur, ...corps].join('\n')}\n`;
}

/** Grille dont la case (i, j) est grisée quand la ville en ligne est celle de la colonne. */
function grille(titre: string, lignes: string[], colonnes: string[], m: Matrice, donnee: boolean): GrilleTableau {
  const attendu = lignes.map((l, i) => colonnes.map((c, j) => (l === c ? null : valeur(m[i][j]))));
  const g: GrilleTableau = { titre, lignes: [...lignes], colonnes: [...colonnes], attendu };
  if (donnee) g.fixes = attendu.map((ligne) => ligne.map((v) => v !== null));
  return g;
}

export function variantesArc(a: Arc): string[] {
  const [x, y] = a;
  return [`${x}${y}`, `${x}-${y}`, `${x}→${y}`, `${x}->${y}`, `${x},${y}`, `${x}–${y}`].flatMap((t) => [t, `(${t})`]);
}

export function variantesCycle(cycle: string[], symetrique: boolean): string[] {
  const sens = symetrique ? [cycle, [...cycle].reverse()] : [cycle];
  const sortie: string[] = [];
  for (const c of sens)
    for (let r = 0; r < c.length; r++) {
      const rot = [...c.slice(r), ...c.slice(0, r)];
      const boucle = [...rot, rot[0]];
      for (const sep of ['', '-', '→', '->', ',', ' ']) sortie.push(rot.join(sep), boucle.join(sep));
    }
  return sortie;
}

const est = (x: number): boolean => Number.isFinite(x);

function borne(x: number): ChampTableau['reponses'] {
  return [valeur(x)];
}

function surcout(parent: number, enfant: number): string {
  return est(enfant) ? String(enfant - parent) : 'infini';
}

function texteFeuille(f: Noeud): string {
  return `${f.nom} : ${est(f.borne) ? f.borne : 'impossible'}`;
}

// --- Étapes ---------------------------------------------------------------------------------------------------------

function etapeReduction(villes: string[], red: Reduction, racine: Noeud): EtapeTableaux {
  const parLigne = villes.map((v, i) => `${v} = ${red.minLignes[i]}`).join(', ');
  const parColonne = villes.map((v, i) => `${v} = ${red.minColonnes[i]}`).join(', ');
  return {
    consigne:
      '**Réduis la matrice** : retranche le minimum de chaque ligne, puis le minimum de chaque colonne de la matrice obtenue. ' +
      'Il doit y avoir au moins un zéro par ligne et par colonne. Donne ensuite la borne de Little (somme de tous les minimums retranchés).',
    tableaux: [grille('Matrice des coûts réduits', racine.lignes, racine.colonnes, racine.m, false)],
    champs: [
      { etiquette: 'Somme des minimums par ligne', reponses: borne(red.coutLignes) },
      { etiquette: 'Somme des minimums par colonne', reponses: borne(red.coutColonnes) },
      { etiquette: 'Borne de Little (racine)', reponses: borne(red.cout) },
    ],
    explication:
      `Minimums par ligne : ${parLigne}. Minimums par colonne (sur la matrice déjà réduite par lignes) : ${parColonne}. ` +
      `Borne = ${red.coutLignes} + ${red.coutColonnes} = **${red.cout}** : aucun cycle hamiltonien ne peut coûter moins.`,
  };
}

function etapeRegrets(noeud: Noeud, sep: Separation, egalites: Egalites): EtapeTableaux {
  const attendu: (string | null)[][] = noeud.lignes.map((): (string | null)[] => noeud.colonnes.map(() => null));
  sep.liste.forEach((r) => (attendu[r.i][r.j] = String(r.valeur)));
  const regrets = sep.liste.map((r) => `(${noeud.lignes[r.i]}${noeud.colonnes[r.j]}) = ${r.valeur}`).join(', ');
  const ex = sep.liste.filter((r) => r.valeur === sep.max).length > 1;
  return {
    consigne:
      `**Nœud : ${noeud.nom}** (borne ${noeud.borne}). Calcule le regret de chaque zéro de la matrice réduite, puis repère le regret maximal. ` +
      'Le regret d\'un zéro est le surcoût si on n\'emprunte pas cet arc : minimum de sa ligne hors ce zéro plus minimum de sa colonne hors ce zéro.',
    tableaux: [
      grille('Matrice réduite du nœud (donnée)', noeud.lignes, noeud.colonnes, noeud.m, true),
      { titre: 'Matrice des regrets (seulement sous les zéros)', lignes: [...noeud.lignes], colonnes: [...noeud.colonnes], attendu },
    ],
    champs: [
      { etiquette: 'Regret maximal', reponses: [String(sep.max)] },
      { etiquette: 'Arc de séparation (ex. BD)', reponses: variantesArc(sep.arc) },
    ],
    explication:
      `Regret d'un zéro = minimum de sa ligne (sans lui) + minimum de sa colonne (sans lui). Regrets : ${regrets}. ` +
      `Le maximum est ${sep.max}, pour l'arc **${libelleArc(sep.arc)}**.` +
      (ex && egalites === 'regle' ? ' Plusieurs zéros ont ce regret : on prend le premier dans l\'ordre alphabétique (ligne puis colonne).' : ''),
  };
}

function etapeSeparation(noeud: Noeud, sep: Separation, feuilles: Noeud[], suivante: Noeud | null): EtapeTableaux {
  const [a, b] = sep.arc;
  const arc = libelleArc(sep.arc);
  const { pas, emprunte } = sep;
  const toutes = [...feuilles].sort((x, y) => x.borne - y.borne);
  const petite = toutes[0].borne;
  const description = (f: Noeud, nom: string, detail: string): string =>
    est(f.borne)
      ? `**${nom}** : ${detail}, surcoût ${surcout(noeud.borne, f.borne)}, soit ${noeud.borne} + ${surcout(noeud.borne, f.borne)} = **${f.borne}**`
      : `**${nom}** : ${detail}, une ligne ou une colonne est entièrement interdite : la feuille est **impossible** (borne infinie)`;
  const suite = suivante
    ? ` On continue à partir de **${suivante.nom}** (borne ${suivante.borne}).`
    : '';
  return {
    consigne:
      `**Séparation sur ${arc}**. Construis les matrices des deux feuilles, déjà réduites. *Ne pas emprunter ${arc}* : mets \`inf\` en (${a},${b}) puis réduis. ` +
      `*Emprunter ${arc}* : supprime la ligne ${a} et la colonne ${b}, mets \`inf\` sur l'arc qui fermerait un circuit trop tôt ` +
      '(le retour du bout de la chaîne vers son début), puis réduis. Donne les bornes (parent + minimums retranchés) et la plus petite borne de toutes les feuilles de l\'arbre.',
    tableaux: [
      grille(`Feuille « pas ${arc} » : matrice réduite`, pas.lignes, pas.colonnes, pas.m, false),
      grille(`Feuille « ${arc} » : matrice réduite`, emprunte.lignes, emprunte.colonnes, emprunte.m, false),
    ],
    champs: [
      { etiquette: `Borne de « pas ${arc} »`, reponses: borne(pas.borne) },
      { etiquette: `Borne de « ${arc} »`, reponses: borne(emprunte.borne) },
      { etiquette: 'Plus petite borne parmi toutes les feuilles', reponses: borne(petite) },
    ],
    explication:
      `${description(pas, `pas ${arc}`, `on interdit l'arc (\`inf\` en (${a},${b})) puis on réduit`)}${est(pas.borne) ? ' (le regret)' : ''}.\n\n` +
      `${description(emprunte, arc, `on supprime la ligne ${a} et la colonne ${b}, on interdit l'arc qui fermerait un circuit trop court, puis on réduit`)}.\n\n` +
      `Feuilles actuelles de l'arbre : ${toutes.map(texteFeuille).join(' ; ')}.${suite}`,
  };
}

function etapeFinale(res: Resolution, symetrique: boolean): EtapeTableaux {
  const f = res.finale;
  const arcsRestants = f.m.flatMap((ligne, i) => ligne.flatMap((v, j) => (est(v) ? [`(${f.lignes[i]}${f.colonnes[j]})`] : [])));
  const cycle = res.cycle.join('-') + '-' + res.cycle[0];
  return {
    consigne:
      'Il ne reste qu\'une matrice 2×2 : la feuille de plus petite borne est une solution complète. ' +
      'Donne le cycle hamiltonien optimal (par exemple `ABCDEA`, n\'importe quelle ville de départ) et son coût.',
    tableaux: [grille('Dernière matrice (donnée)', f.lignes, f.colonnes, f.m, true)],
    champs: [
      { etiquette: 'Cycle hamiltonien optimal', reponses: variantesCycle(res.cycle, symetrique) },
      { etiquette: 'Coût optimal', reponses: [String(res.cout)] },
    ],
    explication:
      `La matrice 2×2 ne laisse qu'une façon de finir : arcs restants ${arcsRestants.join(', ')}. ` +
      `Cette feuille a la plus petite borne (${f.borne}), et aucune autre feuille ne peut faire mieux : le cycle ${cycle} est **optimal**, de coût **${res.cout}**.`,
  };
}

const METHODE =
  'Méthode à retenir : réduire (borne de départ), calculer les regrets, séparer sur le regret maximal, évaluer les deux feuilles, ' +
  'repartir de la feuille de plus petite borne. On s\'arrête quand cette feuille est une solution complète : sa borne est alors le coût optimal.';

// --- Exercices ------------------------------------------------------------------------------------------------------

/** Résolution complète : réduction, puis regrets et séparation à chaque nœud, puis cycle optimal. */
export function littleComplet(alea: Alea, p: ParamsLittle): ExerciceGenere | null {
  const res = tirerResolution(alea, p);
  if (!res) return null;
  const egalites = p.egalites ?? 'rejeter';
  const symetrique = Boolean(p.plan || p.symetrique);
  const etapes: EtapeTableaux[] = [etapeReduction(res.villes, res.reductionRacine, res.racine)];
  res.developpements.forEach((d) => {
    const sep: Separation = { liste: d.regrets, max: d.regretMax, arc: d.arc, pas: d.pas, emprunte: d.emprunte };
    etapes.push(etapeRegrets(d.noeud, sep, egalites));
    etapes.push(etapeSeparation(d.noeud, sep, d.feuilles, d.suivante));
  });
  etapes.push(etapeFinale(res, symetrique));

  const noeuds = res.developpements.map((d: Developpement) => `- **${d.noeud.nom}** (borne ${d.noeud.borne}) : regret maximal sur ${libelleArc(d.arc)} = ${d.regretMax}`);
  return {
    enonce:
      `Résous ce problème du voyageur de commerce par l'algorithme de Little (${res.villes.length} villes, ${res.developpements.length} nœuds à développer). ` +
      `Les valeurs sont tirées au hasard : elles changent à chaque ouverture de l'exercice.\n\n${RAPPELS}\n\n${regle(egalites)}`,
    donnees: tableMarkdown('Matrice des coûts', res.villes, res.villes, res.couts),
    etapes,
    correction:
      `**Résultat : cycle ${res.cycle.join('-')}-${res.cycle[0]}, coût ${res.cout}.**\n\nNœuds développés dans l'ordre :\n\n${noeuds.join('\n')}\n\n${METHODE}`,
  };
}

/** Tire une matrice dont la racine a un regret maximal unique (ou règle alphabétique) et des regrets finis. */
function tirerRacine(alea: Alea, p: ParamsLittle): { couts: Matrice; villes: string[]; racine: Noeud; reduction: Reduction; sep: Separation } | null {
  const [min, max] = p.cout ?? [1, 30];
  const villes = VILLES.slice(0, p.n);
  const egalites = p.egalites ?? 'rejeter';
  for (let t = 0; t < 4000; t++) {
    const couts = matriceAleatoire(alea, p.n, { min, max, symetrique: p.symetrique, plan: p.plan });
    const racine = creerRacine(couts, villes);
    if (!racine) continue;
    const sep = developper(racine, egalites);
    if (!sep) continue;
    const reduction = reductionDe(couts);
    return { couts, villes, racine, reduction, sep };
  }
  return null;
}

function reductionDe(couts: Matrice): Reduction {
  return reduire(couts.map((l, i) => l.map((v, j) => (i === j ? INF : v))));
}

export function littleReduction(alea: Alea, p: ParamsLittle): ExerciceGenere | null {
  const t = tirerRacine(alea, p);
  if (!t) return null;
  const etape = etapeReduction(t.villes, t.reduction, t.racine);
  return {
    enonce: `Première étape de Little : la **matrice des coûts réduits** et la **borne de Little**. Les valeurs changent à chaque ouverture de l'exercice.\n\n${RAPPELS}`,
    donnees: tableMarkdown('Matrice des coûts', t.villes, t.villes, t.couts),
    etapes: [etape],
    correction: `Borne de Little : **${t.reduction.cout}**. ${etape.explication ?? ''}`,
  };
}

export function littleRegrets(alea: Alea, p: ParamsLittle): ExerciceGenere | null {
  const t = tirerRacine(alea, p);
  if (!t) return null;
  const egalites = p.egalites ?? 'rejeter';
  const etape = etapeRegrets(t.racine, t.sep, egalites);
  const complement = egalites === 'regle' ? "En cas d'égalité, prends le premier arc dans l'ordre alphabétique (ligne puis colonne)." : "La matrice est tirée sans égalité : le regret maximal est unique.";
  return {
    enonce: `On te donne une **matrice déjà réduite**. Calcule les regrets et trouve l'arc sur lequel séparer. Les valeurs changent à chaque ouverture de l'exercice.\n\n${RAPPELS}\n\n${complement}`,
    etapes: [etape],
    correction: etape.explication ?? '',
  };
}

export function littleSeparation(alea: Alea, p: ParamsLittle): ExerciceGenere | null {
  const t = tirerRacine(alea, p);
  if (!t) return null;
  const feuilles = [t.sep.pas, t.sep.emprunte];
  const egales = t.sep.pas.borne === t.sep.emprunte.borne;
  const etape = etapeSeparation(t.racine, t.sep, feuilles, egales ? null : [...feuilles].sort((a, b) => a.borne - b.borne)[0]);
  return {
    enonce:
      `On te donne la **matrice réduite de la racine** (borne ${t.racine.borne}) et l'arc de séparation **${libelleArc(t.sep.arc)}**. Construis les deux feuilles. ` +
      `Les valeurs changent à chaque ouverture de l'exercice.\n\n${RAPPELS}`,
    donnees: tableMarkdown('Matrice réduite', t.racine.lignes, t.racine.colonnes, t.racine.m),
    etapes: [etape],
    correction: etape.explication ?? '',
  };
}

// --- Questions de cours numériques -----------------------------------------------------------------------------------

function factorielle(n: number): bigint {
  let r = 1n;
  for (let k = 2n; k <= BigInt(n); k++) r *= k;
  return r;
}

const groupes = (x: bigint): string => x.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

/** Nombre de cycles hamiltoniens (n-1)! pour quatre valeurs de n. */
export function littleCycles(alea: Alea): ExerciceGenere {
  const valeurs = alea.melanger([4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]).slice(0, 4).sort((a, b) => a - b);
  const champs: ChampTableau[] = valeurs.map((n) => ({ etiquette: `n = ${n}`, reponses: [(factorielle(n - 1)).toString()] }));
  const detail = valeurs.map((n) => `(${n}-1)! = ${groupes(factorielle(n - 1))}`).join(' ; ');
  return {
    enonce:
      'Dans un graphe complet à *n* sommets, une méthode énumérative évalue **(n-1)!** cycles hamiltoniens (le cycle se lit à partir de n\'importe quelle ville de départ, on fixe donc la première). Calcule ce nombre.',
    etapes: [{ consigne: 'Donne le nombre de cycles hamiltoniens à évaluer.', champs, explication: `${detail}.` }],
    correction:
      `(n-1)! explose très vite : ${detail}. Le problème du voyageur de commerce est **NP-complet** : on ne connaît pas d'algorithme polynomial. ` +
      "La recherche arborescente de Little reste une méthode **exacte** : elle fournit une solution optimale, mais par une énumération **partielle et intelligente** : " +
      'les bornes permettent d\'écarter des branches entières sans les explorer.',
  };
}

/** Inégalité triangulaire sur des matrices tirées (distances dans le plan, puis matrice quelconque). */
export function littleEuclidien(alea: Alea): ExerciceGenere {
  const n = 5;
  const villes = VILLES.slice(0, n);
  const plan = matriceAleatoire(alea, n, { min: 0, max: 300, plan: true });
  let libre: Matrice = matriceAleatoire(alea, n, { min: 1, max: 15 });
  const violations = (m: Matrice): [number, number, number][] => {
    const v: [number, number, number][] = [];
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++)
        for (let k = 0; k < n; k++) if (i !== j && j !== k && i !== k && m[i][j] + m[j][k] < m[i][k]) v.push([i, j, k]);
    return v;
  };
  for (let t = 0; t < 200 && violations(libre).length === 0; t++) libre = matriceAleatoire(alea, n, { min: 1, max: 15 });

  const triplet = (m: Matrice, [i, j, k]: [number, number, number], matriceNom: string, final: boolean): EtapeTableaux => {
    const [x, y, z] = [villes[i], villes[j], villes[k]];
    const somme = m[i][j] + m[j][k];
    const ok = somme >= m[i][k];
    return {
      consigne: `${matriceNom}. Triplet (${x}, ${y}, ${z}) : calcule w(${x}${y}) + w(${y}${z}) et compare à w(${x}${z}).${final ? ' Cette matrice est-elle euclidienne ?' : ''}`,
      champs: [
        { etiquette: `w(${x}${y}) + w(${y}${z})`, reponses: [String(somme)] },
        { etiquette: `w(${x}${z})`, reponses: [String(m[i][k])] },
        final
          ? { etiquette: 'Matrice euclidienne ?', reponses: ['non', 'faux', 'n'] }
          : { etiquette: 'Inégalité triangulaire respectée ?', reponses: ok ? ['oui', 'vrai', 'o'] : ['non', 'faux', 'n'] },
      ],
      explication: final
        ? `${m[i][j]} + ${m[j][k]} = ${somme} < ${m[i][k]} : l'inégalité triangulaire est violée, la matrice n'est pas euclidienne. L'algorithme de Little ne l'exige pas : il fonctionne aussi pour des problèmes non euclidiens et non symétriques.`
        : `${m[i][j]} + ${m[j][k]} = ${somme}, et w(${x}${z}) = ${m[i][k]}. ${ok ? 'Respectée.' : 'Violée.'}`,
    };
  };
  const tirage = (): [number, number, number] => {
    const [i, j, k] = alea.melanger([0, 1, 2, 3, 4]);
    return [i, j, k];
  };
  const t1 = tirage();
  let t2 = tirage();
  while (t2.join() === t1.join()) t2 = tirage();
  const fautifs = violations(libre);
  const t3 = fautifs.length ? alea.choix(fautifs) : tirage();

  return {
    enonce:
      "Un problème est **euclidien** quand les coûts vérifient l'inégalité triangulaire : pour tout triplet (i, j, k), w(ij) + w(jk) ≥ w(ik). Teste-la sur quelques triplets. " +
      'Les valeurs changent à chaque ouverture de l\'exercice.',
    donnees:
      `${tableMarkdown('Matrice 1 (distances en km)', villes, villes, plan)}\n${tableMarkdown('Matrice 2 (coûts)', villes, villes, libre)}`,
    etapes: [triplet(plan, t1, 'Matrice 1', false), triplet(plan, t2, 'Matrice 1', false), triplet(libre, t3, 'Matrice 2', true)],
    correction:
      "Une matrice de distances calculées dans le plan vérifie l'inégalité triangulaire (aux arrondis près) : aller directement est toujours plus court. " +
      'Une matrice de coûts quelconque peut la violer. Little fonctionne dans les deux cas.',
  };
}

/** Arcs à interdire pour ne pas fermer un circuit trop court. */
export function littleSousCircuits(alea: Alea): ExerciceGenere {
  const scenario = (n: number, m: number, t: number, parasite: boolean): { consigne: string; reponse: Arc; explication: string } => {
    const villes = VILLES.slice(0, n);
    const chaine = alea.melanger(villes).slice(0, m);
    const emprunte: Arc = [chaine[t - 1], chaine[t]];
    const deja: Arc[] = [];
    for (let k = 0; k < m - 1; k++) if (k !== t - 1) deja.push([chaine[k], chaine[k + 1]]);
    if (parasite) {
      const libres = villes.filter((v) => !chaine.includes(v));
      if (libres.length >= 2) deja.push([libres[0], libres[1]]);
    }
    const dejaTexte = alea.melanger(deja).map(libelleArc);
    const interdit: Arc = [chaine[m - 1], chaine[0]];
    const restantes = villes.filter((v) => !chaine.includes(v));
    const fusion = chaine.join(' → ');
    const consigne =
      (dejaTexte.length ? `Arcs déjà empruntés : ${liste(dejaTexte)}` : 'Aucun arc emprunté pour l\'instant') +
      `, sur ${n} villes ${villes[0]} à ${villes[n - 1]}. On emprunte maintenant ${libelleArc(emprunte)}. Quelle est la chaîne obtenue, et quel arc faut-il interdire ?`;
    return {
      consigne,
      reponse: interdit,
      explication:
        `${libelleArc(emprunte)} donne la chaîne ${fusion}. Fermer ${chaine[m - 1]} → ${chaine[0]} ferait un circuit de ${m} villes` +
        `${restantes.length ? ` sans ${liste(restantes)}` : ''} : on interdit **${libelleArc(interdit)}**.`,
    };
  };
  const scenarios = [scenario(5, 2, 1, true), scenario(5, 4, alea.entier(1, 3), false), scenario(6, 5, alea.entier(1, 4), false)];
  return {
    enonce:
      'Quand on emprunte un arc, on le raccorde aux arcs déjà pris pour former des **chaînes**. Pour ne jamais fermer un circuit trop court ' +
      '(qui ne passerait pas par toutes les villes), on interdit l\'arc qui relierait la **fin** de la chaîne à son **début**. ' +
      'Dans le cours : après avoir emprunté (BD), on interdit (DB). Pour chaque situation, donne l\'arc à interdire (par exemple `DB`). ' +
      'Les situations changent à chaque ouverture de l\'exercice.',
    etapes: scenarios.map((s) => ({
      consigne: s.consigne,
      champs: [{ etiquette: 'Arc à interdire', reponses: variantesArc(s.reponse) }],
      explication: s.explication,
    })),
    correction:
      "Règle : après avoir emprunté un arc, on interdit l'arc qui relie la fin de la chaîne obtenue à son début, tant qu'il reste des villes hors de la chaîne.",
  };
}
