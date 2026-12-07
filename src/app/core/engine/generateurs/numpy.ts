/**
 * Exercices NumPy générés : valeurs lues ou prédites (linspace, arange, reshape, masques, axes) et chaînes de Markov
 * (matrice potentielle, absorption, loi invariante). Les résultats sont calculés avec les mêmes formules que NumPy.
 */
import { EtapeTableaux, GrilleTableau } from '../../models/paquet';
import { Alea } from './alea';
import { fmt } from './integrales';
import { ExerciceGenere } from './little-exercices';

// --- Algèbre minimale ------------------------------------------------------------------------------------------------

type Mat = number[][];

export const produit = (a: Mat, b: Mat): Mat => a.map((l) => b[0].map((_, j) => l.reduce((s, v, k) => s + v * b[k][j], 0)));
export const identite = (n: number): Mat => Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));

export function puissance(a: Mat, k: number): Mat {
  let r = identite(a.length);
  for (let i = 0; i < k; i++) r = produit(r, a);
  return r;
}

/** Inverse par pivot de Gauss-Jordan ; `null` si la matrice est singulière. */
export function inverse(a: Mat): Mat | null {
  const n = a.length;
  const m = a.map((l, i) => [...l, ...identite(n)[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let i = c + 1; i < n; i++) if (Math.abs(m[i][c]) > Math.abs(m[p][c])) p = i;
    if (Math.abs(m[p][c]) < 1e-12) return null;
    [m[c], m[p]] = [m[p], m[c]];
    const d = m[c][c];
    m[c] = m[c].map((v) => v / d);
    for (let i = 0; i < n; i++) {
      if (i === c) continue;
      const f = m[i][c];
      m[i] = m[i].map((v, j) => v - f * m[c][j]);
    }
  }
  return m.map((l) => l.slice(n));
}

const pgcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : pgcd(b, a % b));

/** Fraction réduite « p/q » d'un rapport d'entiers (ou « p » si q = 1). */
export function fraction(p: number, q: number): string {
  const g = pgcd(p, q) || 1;
  const [n, d] = [p / g, q / g];
  return d === 1 ? String(n) : `${n}/${d}`;
}

// --- Tableaux 1D et 2D ------------------------------------------------------------------------------------------------

/** `np.arange(debut, fin, pas)` : même nombre d'éléments et mêmes valeurs que NumPy (arithmétique flottante identique). */
export function arange(debut: number, fin: number, pas: number): number[] {
  const n = Math.max(0, Math.ceil((fin - debut) / pas));
  const delta = debut + pas - debut;
  return Array.from({ length: n }, (_, i) => debut + i * delta);
}

export function linspace(debut: number, fin: number, n: number): number[] {
  const pas = (fin - debut) / (n - 1);
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? fin : debut + i * pas));
}

const tuple = (a: number, b: number): string[] => [`(${a}, ${b})`, `(${a},${b})`, `${a}, ${b}`, `${a},${b}`];

/** Écritures acceptées d'un tableau 1D : `[5 7 9]`, `[5, 7, 9]`, `5 7 9`... */
const tableau1D = (v: number[]): string[] => [`[${v.join(' ')}]`, `[${v.join(', ')}]`, `[${v.join(',')}]`, v.join(' '), v.join(', '), v.join(',')];

function etape(consigne: string, champs: { etiquette: string; reponses: string[]; tolerance?: number }[], explication?: string): EtapeTableaux {
  return { consigne, champs, ...(explication ? { explication } : {}) };
}

// --- linspace / arange ------------------------------------------------------------------------------------------------

export function numpyLinspace(alea: Alea): ExerciceGenere {
  const k = alea.choix([4, 5, 10, 20]);
  const a = alea.choix([-3, -2, -1, 0]);
  const L = alea.choix([1, 2, 3]);
  const b = a + L;
  const N = L * k + 1;
  const pas = `1/${k}`;
  const x = linspace(a, b, N);
  const y = arange(a, b, 1 / k);
  const z = arange(a, b + 1 / k, 1 / k);
  const idx = alea.entier(1, N - 2);
  const code = `import numpy as np\nx = np.linspace(${a}, ${b}, ${N})\ny = np.arange(${a}, ${b}, ${pas})\nz = np.arange(${a}, ${b} + ${pas}, ${pas})`;
  return {
    enonce: `On veut le tableau 1D x des valeurs x_i = ${a} + i/${k} pour i de 0 à ${N - 1}. Prédis la taille et le contenu de ces tableaux. Les valeurs changent à chaque ouverture de l'exercice.`,
    donnees: '```python\n' + code + '\n```',
    etapes: [
      etape('Donne les valeurs demandées.', [
        { etiquette: 'x.size', reponses: [String(N)] },
        { etiquette: `x[${idx}]`, reponses: [fmt(x[idx])], tolerance: 0.0001 },
        { etiquette: 'x[-1]', reponses: [fmt(x[N - 1])], tolerance: 0.0001 },
        { etiquette: 'y.size', reponses: [String(y.length)] },
        { etiquette: 'y[-1]', reponses: [fmt(y[y.length - 1])], tolerance: 0.0001 },
        { etiquette: 'z.size', reponses: [String(z.length)] },
      ]),
    ],
    correction:
      `\`np.linspace(${a}, ${b}, ${N})\` donne exactement ${N} valeurs, **bornes comprises** : x[0] = ${a} et x[-1] = ${b}, avec un pas de 1/${k}. ` +
      `\`np.arange(${a}, ${b}, ${pas})\` **exclut** la borne ${b} : ${y.length} valeurs, la dernière vaut ${fmt(y[y.length - 1])}. ` +
      `Pour inclure ${b} avec \`arange\`, on pousse la borne d'un pas : \`np.arange(${a}, ${b} + ${pas}, ${pas})\` donne ${z.length} valeurs (attention aux arrondis flottants : \`linspace\` est plus sûr).`,
  };
}

// --- reshape, masques, axes -------------------------------------------------------------------------------------------

export function numpyMatrice(alea: Alea): ExerciceGenere {
  const r = alea.entier(8, 30);
  const c = alea.entier(4, 12);
  const i = alea.entier(1, r - 2);
  const j = alea.entier(1, c - 2);
  const col = alea.entier(1, c - 1);
  const q = alea.choix([3, 4, 5, 6, 7]);
  const total = r * c;
  const somme = Array.from({ length: r }, (_, k) => k * c + col).reduce((s, v) => s + v, 0);
  const nbMultiples = Math.floor((total - 1) / q) + 1;
  return {
    enonce:
      `On crée \`m = np.arange(${total}).reshape(${r}, ${c})\` : une matrice de ${r} lignes et ${c} colonnes qui contient 0 à ${c - 1} sur la première ligne, ` +
      `${c} à ${2 * c - 1} sur la deuxième, etc. Réponds en comptant à partir de 0 comme Python. Les dimensions changent à chaque ouverture de l'exercice.`,
    donnees: '```python\nm = np.arange(' + total + ').reshape(' + r + ', ' + c + ')\n```',
    etapes: [
      etape('Donne les valeurs demandées (les couples s\'écrivent par exemple `(3, 4)`).', [
        { etiquette: 'm.shape', reponses: tuple(r, c) },
        { etiquette: `m[${i}, ${j}]`, reponses: [String(i * c + j)] },
        { etiquette: `m[${r - 1}, ${c - 1}]`, reponses: [String(total - 1)] },
        { etiquette: `m[:, ${col}].sum()`, reponses: [String(somme)] },
        { etiquette: `m[m % ${q} == 0].size`, reponses: [String(nbMultiples)] },
      ]),
    ],
    correction:
      `\`reshape(${r}, ${c})\` range les valeurs ligne par ligne : m[i, j] = i × ${c} + j, donc m[${i}, ${j}] = ${i * c + j}. ` +
      `La colonne ${col} contient ${col}, ${c + col}, ${2 * c + col}, … (une valeur tous les ${c}), de somme ${somme}. ` +
      `Les multiples de ${q} entre 0 et ${total - 1} sont au nombre de ⌊${total - 1} / ${q}⌋ + 1 = ${nbMultiples} (0 compte).`,
  };
}

export function numpyCarre(alea: Alea): ExerciceGenere {
  const [r, c] = alea.choix([[25, 10], [12, 5], [8, 8], [6, 6], [10, 4], [7, 3]] as const);
  const carree = r === c;
  const oui = ['oui', 'vrai', 'o'];
  const non = ['non', 'faux', 'n'];
  return {
    enonce: `Avec \`m\` de forme (${r}, ${c}), que donnent \`m ** 2\`, \`m @ m\` et \`np.linalg.matrix_power(m, 2)\` ? La forme change à chaque ouverture de l'exercice.`,
    etapes: [
      etape('Réponds par oui ou non.', [
        { etiquette: 'm ** 2 s\'exécute sans erreur ?', reponses: oui },
        { etiquette: 'm ** 2 est le produit matriciel m × m ?', reponses: non },
        { etiquette: 'm @ m s\'exécute sans erreur ?', reponses: carree ? oui : non },
        { etiquette: 'np.linalg.matrix_power(m, 2) s\'exécute sans erreur ?', reponses: carree ? oui : non },
      ]),
    ],
    correction:
      '`m ** 2` élève **chaque case** au carré (terme à terme) : il marche pour toute forme et ne donne pas le produit matriciel. ' +
      (carree
        ? `Ici la matrice est **carrée** (${r} × ${c}) : \`m @ m\` et \`np.linalg.matrix_power(m, 2)\` fonctionnent et donnent le produit matriciel m × m.`
        : `Ici la matrice n'est **pas carrée** (${r} × ${c}) : \`m @ m\` exige que le nombre de colonnes (${c}) égale le nombre de lignes (${r}), et \`matrix_power\` exige une matrice carrée. Les deux lèvent une erreur.`),
  };
}

export function numpyVectorisation(alea: Alea): ExerciceGenere {
  const L = alea.choix([2, 3, 4]);
  const k = alea.choix([5, 10]);
  const sigma = alea.choix([1, 2]);
  const N = 2 * L * k + 1;
  const xt = linspace(-L, L, N);
  const f = (x: number): number => (1 / (sigma * Math.sqrt(2 * Math.PI))) * Math.exp((-x * x) / (2 * sigma * sigma));
  const idx = alea.entier(1, Math.floor(N / 2) - 1);
  const milieu = (N - 1) / 2;
  const codeF = sigma === 1 ? '1 / np.sqrt(2 * np.pi) * np.exp(-xt ** 2 / 2)' : `1 / (${sigma} * np.sqrt(2 * np.pi)) * np.exp(-xt ** 2 / (2 * ${sigma} ** 2))`;
  return {
    enonce:
      `On exécute :\n\`\`\`python\nxt = np.linspace(${-L}, ${L}, ${N})\nft = ${codeF}\n\`\`\`\n` +
      `Sans boucle \`for\`, \`ft\` contient f(x) = (1/(${sigma}√(2π))) e^(-x²/${2 * sigma * sigma}) pour chaque valeur de \`xt\`. Les paramètres changent à chaque ouverture de l'exercice.`,
    etapes: [
      etape('Donne les valeurs (arrondies à 10⁻⁴).', [
        { etiquette: 'xt.size', reponses: [String(N)] },
        { etiquette: 'xt[1] - xt[0]', reponses: [fmt(xt[1] - xt[0])], tolerance: 0.0001 },
        { etiquette: `xt[${idx}]`, reponses: [fmt(xt[idx])], tolerance: 0.0001 },
        { etiquette: `ft[${milieu}]`, reponses: [fmt(f(0))], tolerance: 0.0001 },
        { etiquette: 'ft[0]', reponses: [fmt(f(-L))], tolerance: 0.0001 },
        { etiquette: 'ft[0] == ft[-1] (aux erreurs d\'arrondi près) ?', reponses: ['oui', 'vrai', 'o'] },
      ]),
    ],
    correction:
      `\`np.linspace(${-L}, ${L}, ${N})\` donne ${N} points espacés de ${fmt(2 * L / (N - 1))}, centrés en 0 (xt[${milieu}] = 0). ` +
      `Les opérations \`**\`, \`np.exp\`, \`np.sqrt\` s'appliquent à tout le tableau d'un coup (vectorisation). ` +
      `f est paire : ft[0] = ft[-1] = ${fmt(f(-L))}, et le maximum ft[${milieu}] = ${fmt(f(0))}.`,
  };
}

export function numpyIndicateurs(alea: Alea): ExerciceGenere {
  const [n, p] = alea.choix([[10, 0.3], [10, 0.5], [20, 0.25], [20, 0.5], [50, 0.2], [100, 0.1], [100, 0.3]] as const);
  const a = alea.choix([0, 1, 2, 5]);
  const b = a + alea.choix([10, 12, 20, 30]);
  const mu = alea.choix([0, 5, 10, 20, 50]);
  const sigma = alea.choix([1, 2, 3, 5, 10]);
  const moyBin = n * p;
  const stdBin = Math.sqrt(n * p * (1 - p));
  const lignes = [`Binomiale B(${n} ; ${String(p).replace('.', ',')})`, `Uniforme [${a} ; ${b}]`, `Normale (${mu} ; écart-type ${sigma})`];
  const attendu = [
    [fmt(moyBin, 2), fmt(moyBin, 2), fmt(stdBin, 2)],
    [fmt((a + b) / 2, 2), fmt((a + b) / 2, 2), fmt((b - a) / Math.sqrt(12), 2)],
    [fmt(mu, 2), fmt(mu, 2), fmt(sigma, 2)],
  ];
  const grille: GrilleTableau = { titre: 'Valeurs théoriques', lignes, colonnes: ['moyenne', 'médiane', 'écart-type'], attendu, tolerance: 0.01 };
  return {
    enonce:
      `On crée \`valeurs = np.zeros((101, 3))\` puis \`valeurs[:, 0] = np.random.binomial(${n}, ${p}, 101)\`, \`valeurs[:, 1] = np.random.uniform(${a}, ${b}, 101)\` ` +
      `et \`valeurs[:, 2] = np.random.normal(${mu}, ${sigma}, 101)\` (moyenne ${mu}, écart-type ${sigma}). Pour chaque colonne, quelles valeurs théoriques attendre pour la moyenne, la médiane et l'écart-type ? ` +
      `Les lois changent à chaque ouverture de l'exercice.`,
    etapes: [{ consigne: 'Remplis les valeurs théoriques (arrondis à 10⁻²).', tableaux: [grille] }],
    correction:
      `Binomiale : moyenne n·p = ${fmt(moyBin, 2)}, médiane égale à n·p (entier), écart-type √(n·p·(1-p)) = ${fmt(stdBin, 2)}. ` +
      `Uniforme sur [${a} ; ${b}] : moyenne et médiane (a + b) / 2 = ${fmt((a + b) / 2, 2)}, écart-type (b - a) / √12 = ${fmt((b - a) / Math.sqrt(12), 2)}. ` +
      `Normale : moyenne et médiane ${mu}, écart-type ${sigma}. Sur 101 tirages, les valeurs observées sont proches de ces valeurs théoriques sans être égales.`,
  };
}

export function numpyAxes(alea: Alea): ExerciceGenere {
  const [r, c] = alea.choix([[2, 3], [2, 4], [3, 4], [3, 2], [4, 3]] as const);
  const a: Mat = Array.from({ length: r }, () => Array.from({ length: c }, () => alea.entier(1, 9)));
  const plat = a.flat();
  const colonnes = Array.from({ length: c }, (_, j) => a.reduce((s, l) => s + l[j], 0));
  const lignes = a.map((l) => l.reduce((s, v) => s + v, 0));
  const i = alea.entier(0, c - 1);
  const j = alea.entier(0, r - 1);
  const reshaped = plat[i * r + j];
  const code = `a = np.array(${JSON.stringify(a).replace(/,/g, ', ')})`;
  return {
    enonce:
      `On exécute :\n\`\`\`python\n${code}\n\`\`\`\nDonne le résultat de chaque expression (tableaux écrits sur une ligne, par exemple \`[5 7 9]\`). Les valeurs changent à chaque ouverture de l'exercice.`,
    etapes: [
      etape('Donne les résultats.', [
        { etiquette: 'a.sum(axis=0)', reponses: tableau1D(colonnes) },
        { etiquette: 'a.sum(axis=1)', reponses: tableau1D(lignes) },
        { etiquette: 'a.T.shape', reponses: tuple(c, r) },
        { etiquette: `a.reshape(${c}, ${r})[${i}, ${j}]`, reponses: [String(reshaped)] },
        { etiquette: 'a.size', reponses: [String(r * c)] },
      ]),
    ],
    correction:
      `\`axis=0\` somme **le long des lignes** (une valeur par colonne) : ${colonnes.join(', ')}. \`axis=1\` somme chaque ligne : ${lignes.join(', ')}. ` +
      `\`a.T\` est la transposée, de forme (${c}, ${r}). \`reshape(${c}, ${r})\` relit les valeurs dans l'ordre ligne par ligne (${plat.join(', ')}) et les range sur ${c} lignes de ${r} : ` +
      `la case [${i}, ${j}] est la valeur d'indice ${i} × ${r} + ${j} = ${i * r + j}, soit ${reshaped}. \`a.size\` = ${r} × ${c} = ${r * c}.`,
  };
}

// --- Chaînes de Markov --------------------------------------------------------------------------------------------------

const ABSORBANTES = ['Liens utiles', 'Contacts', 'Carte'];
const TRANSITOIRES = ['Accueil', 'Visites', 'Déguster', 'Découvrir'];

const virgule = (x: number): string => String(x).replace('.', ',');

/** Répartit 10 dixièmes entre k destinations (chaque destination reçoit au moins un dixième). */
function repartir(alea: Alea, k: number): number[] {
  const parts = new Array<number>(k).fill(1);
  for (let reste = 10 - k; reste > 0; reste--) parts[alea.entier(0, k - 1)]++;
  return parts;
}

export function numpyMarkovSite(alea: Alea): ExerciceGenere | null {
  const pages = [...ABSORBANTES, ...TRANSITOIRES];
  for (let essai = 0; essai < 500; essai++) {
    const M: Mat = pages.map(() => new Array<number>(7).fill(0));
    ABSORBANTES.forEach((_, i) => (M[i][i] = 1));
    const arcs: { de: string; vers: string; p: number }[] = [];
    TRANSITOIRES.forEach((de, t) => {
      const i = 3 + t;
      const autres = pages.map((_, v) => v).filter((v) => v !== i);
      const cibles = alea.melanger(autres).slice(0, alea.choix([2, 3, 3]));
      repartir(alea, cibles.length).forEach((dixiemes, k) => {
        M[i][cibles[k]] = dixiemes / 10;
        arcs.push({ de, vers: pages[cibles[k]], p: dixiemes / 10 });
      });
    });
    const Q = M.slice(3).map((l) => l.slice(3));
    const R = M.slice(3).map((l) => l.slice(0, 3));
    const N = inverse(identite(4).map((l, i) => l.map((v, j) => v - Q[i][j])));
    if (!N || N.some((l) => l.some((v) => !Number.isFinite(v) || v < -1e-9))) continue;
    const B = produit(N, R);
    const Q7 = puissance(Q, 7);
    const ligneB = B[0];
    const tri = [...ligneB].sort((p, q) => q - p);
    if (tri[0] - tri[1] < 0.01) continue; // page la plus probable ambiguë
    if (Q7[0][1] < 0.005) continue; // valeur trop proche de 0 pour être instructive
    const sommesN = N.map((l) => l.reduce((s, v) => s + v, 0));
    const meilleure = pages[ligneB.indexOf(tri[0])];
    const arcsTable = arcs.map((a) => `| ${a.de} | ${a.vers} | ${virgule(a.p)} |`).join('\n');
    const gQ: GrilleTableau = {
      titre: 'Q', lignes: TRANSITOIRES, colonnes: TRANSITOIRES, attendu: Q.map((l) => l.map((v) => fmt(v))),
    };
    const gR: GrilleTableau = { titre: 'R', lignes: TRANSITOIRES, colonnes: ABSORBANTES, attendu: R.map((l) => l.map((v) => fmt(v))) };
    const sorties =
      '```\n' +
      `Q7[0, 1]         = ${fmt(Q7[0][1])}\n` +
      `N.sum(axis=1)    = [${sommesN.map((v) => fmt(v)).join(' ')}]\n` +
      `B = N @ R (ligne Accueil) = [${ligneB.map((v) => fmt(v)).join(' ')}]\n` +
      '```';
    return {
      enonce:
        `Un site a 7 pages. La navigation suit le graphe probabiliste ci-dessous. Les pages sont prises dans l'ordre (${pages.join(', ')}) : les 3 premières sont **absorbantes** (on y reste), ` +
        `les 4 dernières sont **transitoires**. La matrice M se découpe en blocs : C = identité 3×3, Z = zéros, **R** (4×3, des pages transitoires vers les absorbantes) et **Q** (4×4, entre pages transitoires). ` +
        `Le graphe change à chaque ouverture de l'exercice.`,
      donnees: `**Arcs du graphe**\n\n| De | Vers | Probabilité |\n|---|---|:-:|\n${arcsTable}\n| Liens utiles, Contacts, Carte | (elles-mêmes) | 1 |\n`,
      etapes: [
        {
          consigne: '**Lire le graphe.** Écris la matrice **Q** (transitions entre pages transitoires, 0 si pas d\'arc).',
          tableaux: [gQ],
          explication: 'Chaque ligne de M somme à 1 : les arcs vers une page absorbante vont dans R, les autres dans Q.',
        },
        { consigne: 'Écris la matrice **R** (des pages transitoires vers les pages absorbantes).', tableaux: [gR] },
        {
          consigne: `**Lire des sorties Python** (valeurs arrondies à 10⁻⁴) :\n\n${sorties}\n\nRéponds aux questions.`,
          champs: [
            { etiquette: `Probabilité de passer d'Accueil à Visites après 7 changements de pages`, reponses: [fmt(Q7[0][1])], tolerance: 0.0001 },
            { etiquette: `Nombre moyen de changements de pages depuis Accueil avant d'atteindre Liens utiles, Contacts ou Carte`, reponses: [fmt(sommesN[0])], tolerance: 0.0002 },
            { etiquette: "Probabilité de finir sur Contacts en partant d'Accueil", reponses: [fmt(ligneB[1])], tolerance: 0.0001 },
            { etiquette: "Page absorbante la plus probable depuis Accueil", reponses: [meilleure, meilleure.toLowerCase(), meilleure.split(' ')[0]] },
            { etiquette: 'Somme de la ligne Accueil de B', reponses: ['1'], tolerance: 0.0001 },
          ],
        },
      ],
      correction:
        `Q : lignes ${TRANSITOIRES.join(', ')} ; colonnes dans le même ordre. R : mêmes lignes, colonnes ${ABSORBANTES.join(', ')}. ` +
        `\`Q7 = np.linalg.matrix_power(Q, 7)\` donne les probabilités de passer d'une page transitoire à une autre en 7 clics : Q7[0, 1] = **${fmt(Q7[0][1])}** (Accueil → Visites). ` +
        `\`N = np.linalg.inv(np.eye(4) - Q)\` est la **matrice potentielle** : N[i, j] est le nombre moyen de passages par j en partant de i avant absorption ; ` +
        `la somme de la ligne Accueil vaut **${fmt(sommesN[0])}** changements de pages en moyenne. ` +
        `\`B = N @ R\` donne les probabilités d'être absorbé par chaque page absorbante : depuis Accueil, ${ABSORBANTES.map((p, k) => `${p} ${fmt(ligneB[k])}`).join(', ')} (somme 1, on finit forcément sur l'une des trois).`,
    };
  }
  return null;
}

/** Résout μ(M - I) = 0 avec Σμ = 1 par élimination de Gauss ; `null` si la loi n'est pas unique. */
function loiInvariante(M: Mat): number[] | null {
  const n = M.length;
  // Équations : (Mᵗ - I) μ = 0, avec la dernière remplacée par Σμ = 1
  const A: Mat = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => M[j][i] - (i === j ? 1 : 0)));
  A[n - 1] = new Array<number>(n).fill(1);
  const inv = inverse(A);
  if (!inv) return null;
  return inv.map((l) => l[n - 1]);
}

export function numpyMarkovInvariante(alea: Alea): ExerciceGenere | null {
  const etats = ['P', 'G', 'N'];
  for (let essai = 0; essai < 500; essai++) {
    const dix: number[][] = etats.map(() => [0, 0, 0]);
    dix.forEach((l) => {
      const nb = alea.choix([2, 3, 3]);
      const cibles = alea.melanger([0, 1, 2]).slice(0, nb);
      repartir(alea, nb).forEach((d, k) => (l[cibles[k]] = d));
    });
    const M = dix.map((l) => l.map((d) => d / 10));
    // chaîne irréductible : (I + M)² n'a que des cases positives
    const I_M = M.map((l, i) => l.map((v, j) => v + (i === j ? 1 : 0)));
    const P = puissance(I_M, 2);
    if (P.some((l) => l.some((v) => v <= 1e-12))) continue;
    const mu = loiInvariante(M);
    if (!mu || mu.some((v) => v <= 0)) continue;
    // fraction exacte : dénominateur commun obtenu en résolvant avec des entiers (dixièmes)
    const den = trouverDenominateur(mu);
    if (den === null || den > 400) continue;
    const M2 = produit(M, M);
    const fr = (p: number, q: number): string => fraction(p, q);
    const texteTransitions = etats
      .map((e, i) => {
        const dest = etats.map((f, j) => ({ f, d: dix[i][j] })).filter((x) => x.d > 0);
        const morceaux = dest.map((x, k) => `${x.f === e ? 'on reste en' : 'on va en'} ${x.f} avec ${fr(x.d, 10)}${k < dest.length - 1 ? (k === dest.length - 2 ? ' ou ' : ', ') : ''}`);
        return `de ${e}, ${morceaux.join('')}`;
      })
      .join(' ; ');
    const fracs = mu.map((v) => fr(Math.round(v * den), den));
    return {
      enonce:
        `Une chaîne de Markov a trois états P, G, N. Transitions : ${texteTransitions}. Écris la matrice M (ordre P, G, N, lignes = départ), calcule M², ` +
        `puis détermine la **loi invariante** μ (vecteur ligne tel que μM = μ et somme des coefficients = 1). Les transitions changent à chaque ouverture de l'exercice.`,
      etapes: [
        {
          consigne: 'Écris la matrice **M** (tu peux écrire des fractions comme `3/5`).',
          tableaux: [{ titre: 'M', lignes: etats, colonnes: etats, attendu: M.map((l) => l.map((v) => fmt(v))), tolerance: 0.0001 }],
          explication: 'Chaque ligne somme à 1.',
        },
        {
          consigne: 'Calcule **M²** (produit matriciel : ligne de M × colonne de M).',
          tableaux: [{ titre: 'M²', lignes: etats, colonnes: etats, attendu: M2.map((l) => l.map((v) => fmt(v))), tolerance: 0.0001 }],
          explication: `Exemple : (M²)[P,P] = ${M[0].map((v, k) => `${virgule(v)}×${virgule(M[k][0])}`).join(' + ')} = ${virgule(Number(M2[0][0].toFixed(4)))}.`,
        },
        {
          consigne: 'Détermine la loi invariante μ = (μ_P, μ_G, μ_N). Les fractions sont acceptées.',
          champs: etats.map((e, k) => ({ etiquette: `μ_${e}`, reponses: [fracs[k], fmt(mu[k])], tolerance: 0.0005 })),
          explication: `μ = (${fracs.join(', ')}) ≈ (${mu.map((v) => virgule(Number(v.toFixed(4)))).join(' ; ')}).`,
        },
      ],
      correction:
        `On résout μM = μ avec μ_P + μ_G + μ_N = 1 : le système est μ(M - I) = 0 complété par la somme égale à 1. ` +
        `Résultat : μ = (${fracs.join(', ')}). Avec NumPy : on cherche un vecteur propre de la **transposée** de M pour la valeur propre 1, ` +
        `puis on le normalise pour que sa somme vaille 1. Vérification : μM = μ et μ_P + μ_G + μ_N = 1.`,
    };
  }
  return null;
}

/** Plus petit dénominateur d ≤ 400 tel que tous les μ_i × d soient (presque) entiers. */
function trouverDenominateur(mu: number[]): number | null {
  for (let d = 1; d <= 400; d++) if (mu.every((v) => Math.abs(v * d - Math.round(v * d)) < 1e-7)) return d;
  return null;
}
