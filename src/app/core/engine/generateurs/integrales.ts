/**
 * Exercices « calcul approché d'intégrales » générés : rectangles (point milieu), trapèzes, Simpson,
 * Monte-Carlo (points aléatoires, abscisses aléatoires) et prédictions de sorties de fonctions Python.
 */
import { EtapeTableaux, GrilleTableau } from '../../models/paquet';
import { Alea } from './alea';
import { ExerciceGenere } from './little-exercices';

/** Arrondi à 4 décimales, écrit sans zéros inutiles. */
export function fmt(x: number, decimales = 4): string {
  const v = Number(x.toFixed(decimales));
  return String(Object.is(v, -0) ? 0 : v);
}

export interface FonctionTiree {
  /** Écriture mathématique, ex. `3x² - 2x + 5`. */
  texte: string;
  f: (x: number) => number;
  /** Primitive (valeur exacte de l'intégrale par F(b) - F(a)). */
  primitive: (x: number) => number;
  a: number;
  b: number;
  /** Valeur exacte lisible, ex. `28/3` ou `π`, si connue. */
  exacte?: string;
}

type Modele = (alea: Alea) => FonctionTiree;

function polynome(alea: Alea): FonctionTiree {
  const a2 = alea.entier(1, 4);
  const a1 = alea.entier(-4, 4);
  const a0 = alea.entier(0, 6);
  const terme = (c: number, mono: string, premier: boolean): string => {
    if (c === 0) return '';
    const signe = c < 0 ? (premier ? '-' : ' - ') : premier ? '' : ' + ';
    const abs = Math.abs(c);
    const coef = abs === 1 && mono !== '' ? '' : String(abs);
    return `${signe}${coef}${mono}`;
  };
  const texte = `${terme(a2, 'x²', true)}${terme(a1, 'x', false)}${terme(a0, '', false)}`;
  const a = alea.entier(0, 2);
  return {
    texte,
    f: (x) => a2 * x * x + a1 * x + a0,
    primitive: (x) => (a2 * x ** 3) / 3 + (a1 * x * x) / 2 + a0 * x,
    a,
    b: a + alea.entier(3, 6),
  };
}

export const MODELES: Record<string, Modele> = {
  x2: (alea) => {
    const a = alea.entier(-2, 1);
    return { texte: 'x²', f: (x) => x * x, primitive: (x) => x ** 3 / 3, a, b: a + alea.entier(2, 4) };
  },
  x3: (alea) => {
    const a = alea.entier(0, 1);
    return { texte: 'x³', f: (x) => x ** 3, primitive: (x) => x ** 4 / 4, a, b: a + alea.entier(1, 3) };
  },
  poly: polynome,
  inverse: (alea) => {
    const a = alea.entier(1, 2);
    return { texte: '1/x', f: (x) => 1 / x, primitive: (x) => Math.log(x), a, b: a + alea.entier(1, 3) };
  },
  racine: (alea) => {
    const [a, b] = alea.choix([[0, 4], [1, 4], [1, 9], [0, 9]] as const);
    return { texte: '√x', f: (x) => Math.sqrt(x), primitive: (x) => (2 / 3) * x ** 1.5, a, b };
  },
  exp: (alea) => {
    const a = alea.entier(0, 1);
    return { texte: 'e^x', f: (x) => Math.exp(x), primitive: (x) => Math.exp(x), a, b: a + alea.entier(1, 2) };
  },
  sin: (alea) => {
    const a = alea.entier(0, 1);
    return { texte: 'sin(x)', f: (x) => Math.sin(x), primitive: (x) => -Math.cos(x), a, b: a + alea.entier(2, 3) };
  },
  arctan: (alea) => {
    const a = alea.entier(0, 1);
    return { texte: '1/(1 + x²)', f: (x) => 1 / (1 + x * x), primitive: (x) => Math.atan(x), a, b: a + alea.entier(1, 2) };
  },
};

export const exacte = (m: FonctionTiree): number => m.primitive(m.b) - m.primitive(m.a);

export function rectangles(f: (x: number) => number, a: number, b: number, n: number): number {
  const h = (b - a) / n;
  let s = 0;
  for (let i = 0; i < n; i++) s += f(a + i * h + h / 2);
  return h * s;
}

export function trapezes(f: (x: number) => number, a: number, b: number, n: number): number {
  const h = (b - a) / n;
  let s = (f(a) + f(b)) / 2;
  for (let i = 1; i < n; i++) s += f(a + i * h);
  return h * s;
}

export function simpson(f: (x: number) => number, a: number, b: number, n: number): number {
  const h = (b - a) / n;
  let s = 0;
  for (let i = 0; i < n; i++) s += f(a + i * h) + 4 * f(a + i * h + h / 2) + f(a + (i + 1) * h);
  return (h / 6) * s;
}

const TOL_CASE = 0.0001;
const TOL_CHAMP = 0.0005;

function choisirModele(alea: Alea, ids: string[]): FonctionTiree {
  return MODELES[alea.choix(ids)](alea);
}

function idsModeles(demandes: unknown, defaut: string[]): string[] {
  const l = Array.isArray(demandes) ? demandes.filter((x): x is string => typeof x === 'string' && x in MODELES) : [];
  return l.length ? l : defaut;
}

const intervalleOuDefaut = (v: unknown, defaut: [number, number]): [number, number] =>
  Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === 'number') ? [v[0], v[1]] : defaut;

const REPONSES_METHODE: Record<string, string[]> = {
  rectangles: ['rectangles', 'rectangle', 'rectangles(pointmilieu)', 'pointmilieu', 'milieu'],
  trapezes: ['trapezes', 'trapèzes', 'trapeze', 'trapèze'],
  simpson: ['simpson'],
};
const NOM_METHODE: Record<string, string> = { rectangles: 'rectangles', trapezes: 'trapèzes', simpson: 'Simpson' };

/** Les trois méthodes déterministes, calculées pas à pas. */
export function integraleMain(alea: Alea, params: { modeles?: unknown; n?: unknown }): ExerciceGenere | null {
  const [nMin, nMax] = intervalleOuDefaut(params.n, [1, 4]);
  const ids = idsModeles(params.modeles, ['x2', 'poly', 'x3', 'inverse', 'racine', 'exp', 'sin', 'arctan']);
  for (let essai = 0; essai < 200; essai++) {
    const m = choisirModele(alea, ids);
    const n = alea.entier(nMin, nMax);
    const { f, a, b } = m;
    const h = (b - a) / n;
    const x = Array.from({ length: n + 1 }, (_, i) => a + i * h);
    const mi = Array.from({ length: n }, (_, i) => a + i * h + h / 2);
    const R = rectangles(f, a, b, n);
    const T = trapezes(f, a, b, n);
    const S = simpson(f, a, b, n);
    const I = exacte(m);
    const erreurs: [string, number][] = [
      ['rectangles', Math.abs(R - I)],
      ['trapezes', Math.abs(T - I)],
      ['simpson', Math.abs(S - I)],
    ];
    erreurs.sort((p, q) => p[1] - q[1]);
    if (erreurs[1][1] - erreurs[0][1] < 0.002) continue; // meilleure méthode ambiguë
    if (Math.max(...x.map(f), ...mi.map(f)) > 60 || [...x, ...mi].some((v) => !Number.isFinite(f(v)))) continue;
    const meilleure = erreurs[0][0];

    const grilleBornes: GrilleTableau = {
      titre: 'Bornes des sous-intervalles',
      lignes: ['x_i', 'f(x_i)'],
      colonnes: x.map((_, i) => String(i)),
      attendu: [x.map((v) => fmt(v)), x.map((v) => fmt(f(v)))],
      tolerance: TOL_CASE,
    };
    const grilleMilieux: GrilleTableau = {
      titre: 'Milieux des sous-intervalles',
      lignes: ['m_i', 'f(m_i)'],
      colonnes: mi.map((_, i) => String(i)),
      attendu: [mi.map((v) => fmt(v)), mi.map((v) => fmt(f(v)))],
      tolerance: TOL_CASE,
    };
    const fx = x.map((v) => fmt(f(v)));
    const fm = mi.map((v) => fmt(f(v)));
    const hTxt = fmt(h);
    const termesT = n === 1 ? `${fx[0]}/2 + ${fx[1]}/2` : `${fx[0]}/2 + ${fx.slice(1, n).join(' + ')} + ${fx[n]}/2`;
    const termesS = Array.from({ length: n }, (_, i) => `(${hTxt}/6) × (${fx[i]} + 4×${fm[i]} + ${fx[i + 1]})`).join(' + ');

    const etapes: EtapeTableaux[] = [
      {
        consigne: `**Découpage.** L'intervalle [${a} ; ${b}] est coupé en n = ${n} sous-intervalle(s) de pas h = (b - a) / n. Donne h, puis les bornes x_i = a + i·h et les valeurs f(x_i).`,
        tableaux: [grilleBornes],
        champs: [{ etiquette: 'Pas h', reponses: [hTxt], tolerance: TOL_CASE }],
        explication: `h = (${b} - ${a < 0 ? `(${a})` : a}) / ${n} = ${hTxt}.`,
      },
      {
        consigne:
          '**Rectangles (points milieu).** Sur chaque sous-intervalle, f est remplacée par la constante f(m_i), où m_i = x_i + h/2 est le milieu. Complète le tableau puis donne R = h × somme des f(m_i).',
        tableaux: [grilleMilieux],
        champs: [{ etiquette: 'Rectangles R', reponses: [fmt(R)], tolerance: TOL_CHAMP }],
        explication: `R = ${hTxt} × (${fm.join(' + ')}) = **${fmt(R)}**.`,
      },
      {
        consigne:
          '**Trapèzes.** Sur chaque sous-intervalle, f est remplacée par une fonction affine. T = h × ( f(x_0)/2 + f(x_1) + … + f(x_(n-1)) + f(x_n)/2 ). Donne T à partir de ton premier tableau.',
        champs: [{ etiquette: 'Trapèzes T', reponses: [fmt(T)], tolerance: TOL_CHAMP }],
        explication: `T = ${hTxt} × ( ${termesT} ) = **${fmt(T)}**.`,
      },
      {
        consigne:
          '**Simpson.** Sur chaque sous-intervalle, f est remplacée par une fonction du second degré qui passe par f(x_i), f(m_i) et f(x_(i+1)). S = somme, sur les sous-intervalles, de h/6 × ( f(x_i) + 4·f(m_i) + f(x_(i+1)) ).',
        champs: [{ etiquette: 'Simpson S', reponses: [fmt(S)], tolerance: TOL_CHAMP }],
        explication: `S = ${termesS} = **${fmt(S)}**.`,
      },
      {
        consigne: '**Bilan.** Compare avec la valeur exacte de l\'intégrale.',
        champs: [
          { etiquette: 'Valeur exacte', reponses: [fmt(I)], tolerance: TOL_CHAMP },
          { etiquette: 'Méthode la plus proche de la valeur exacte', reponses: REPONSES_METHODE[meilleure] },
        ],
        explication: `Erreurs : rectangles ${fmt(Math.abs(R - I))}, trapèzes ${fmt(Math.abs(T - I))}, Simpson ${fmt(Math.abs(S - I))}. La plus précise ici : **${NOM_METHODE[meilleure]}**.`,
      },
    ];
    return {
      enonce:
        `Calcule à la main une valeur approchée de l'intégrale **I = ∫ de ${a} à ${b} de ${m.texte} dx** avec n = ${n} sous-intervalle(s), ` +
        `par les trois méthodes déterministes du cours (rectangles aux points milieu, trapèzes, Simpson). ` +
        `Arrondis à 10⁻⁴ (une tolérance de 0,0005 est acceptée). Les valeurs changent à chaque ouverture de l'exercice.`,
      etapes,
      correction: `R = ${fmt(R)}, T = ${fmt(T)}, S = ${fmt(S)} ; valeur exacte ${fmt(I)}. Plus précise : ${NOM_METHODE[meilleure]}.`,
    };
  }
  return null;
}

// --- Prédictions de sorties de fonctions Python ---------------------------------------------------------------------

interface AppelPython {
  texte: string;
  f: (x: number) => number;
  methode: 'rectangles' | 'trapezes' | 'simpson';
  a: number;
  b: number;
  n: number;
}

export function integraleSorties(alea: Alea): ExerciceGenere {
  const lambdas: { py: string; f: (x: number) => number }[] = [
    { py: 'x', f: (x) => x },
    { py: 'x**2', f: (x) => x * x },
    { py: 'x**3', f: (x) => x ** 3 },
    { py: '2*x + 1', f: (x) => 2 * x + 1 },
    { py: 'x**2 + 1', f: (x) => x * x + 1 },
  ];
  const calculer: Record<AppelPython['methode'], typeof rectangles> = { rectangles, trapezes, simpson };
  const appels: AppelPython[] = alea.melanger(['rectangles', 'trapezes', 'simpson'] as const).map((methode) => {
    const l = alea.choix(lambdas);
    const a = alea.entier(0, 2);
    const b = a + alea.entier(2, 4);
    const n = alea.choix([1, 2, 4]);
    return { texte: `${methode}(lambda x: ${l.py}, ${a}, ${b}, ${n})`, f: l.f, methode, a, b, n };
  });
  const valeurs = appels.map((c) => calculer[c.methode](c.f, c.a, c.b, c.n));
  const details = appels.map((c, i) => `- \`${c.texte}\` : pas h = (${c.b} - ${c.a}) / ${c.n} = ${fmt((c.b - c.a) / c.n)}, résultat **${fmt(valeurs[i])}**.`);
  return {
    enonce:
      'Avec les fonctions `rectangles`, `trapezes` et `simpson` écrites comme dans les exercices précédents, donne la valeur renvoyée par chaque appel (calcule à la main). ' +
      "Les appels changent à chaque ouverture de l'exercice.",
    etapes: [
      {
        consigne: 'Donne le résultat numérique de chaque appel (tu peux écrire 3 ou 3.0).',
        champs: appels.map((c, i) => ({ etiquette: c.texte, reponses: [fmt(valeurs[i])], tolerance: TOL_CHAMP })),
        explication: 'Voir la correction détaillée ci-dessous.',
      },
    ],
    correction: `${details.join('\n')}\n\n\`rectangles\` utilise les milieux, \`trapezes\` pondère les extrémités par 1/2, \`simpson\` combine extrémités et milieu avec les poids 1, 4, 1 (divisés par 6).`,
  };
}

// --- Monte-Carlo ------------------------------------------------------------------------------------------------------

/** Points aléatoires : (b - a) × M × (points sous la courbe) / n. */
export function integraleMonteCarloPA(alea: Alea): ExerciceGenere {
  const modeles: { texte: string; f: (x: number) => number; a: number; b: number; M: number; I: number; exacte: string }[] = [
    { texte: 'x²', f: (x) => x * x, a: 0, b: 4, M: 16, I: 64 / 3, exacte: '64/3' },
    { texte: 'x²', f: (x) => x * x, a: 0, b: 3, M: 9, I: 9, exacte: '9' },
    { texte: 'x²', f: (x) => x * x, a: 0, b: 2, M: 4, I: 8 / 3, exacte: '8/3' },
    { texte: 'x³', f: (x) => x ** 3, a: 0, b: 2, M: 8, I: 4, exacte: '4' },
    { texte: '√x', f: (x) => Math.sqrt(x), a: 0, b: 4, M: 2, I: 16 / 3, exacte: '16/3' },
  ];
  const m = alea.choix(modeles);
  const n = alea.choix([8, 8, 10]);
  const xs: number[] = [];
  const ys: number[] = [];
  while (xs.length < n) {
    const x = Math.round(alea.intervalle(m.a, m.b) * 10) / 10;
    const y = Math.round(alea.intervalle(0, m.M) * 10) / 10;
    if (x === m.a || x === m.b || Math.abs(y - m.f(x)) < 0.05) continue; // bord ou point trop proche de la courbe : cas ambigu
    xs.push(x);
    ys.push(y);
  }
  const fx = xs.map((x) => m.f(x));
  const sous = ys.map((y, i) => (y <= fx[i] ? 1 : 0));
  const k = sous.reduce<number>((s, v) => s + v, 0);
  const estimation = ((m.b - m.a) * m.M * k) / n;
  const colonnes = xs.map((_, i) => String(i + 1));
  const grille: GrilleTableau = {
    titre: `Les ${n} points tirés`,
    lignes: ['x', 'y', `f(x)`, 'sous la courbe ?'],
    colonnes,
    attendu: [xs.map((x) => fmt(x)), ys.map((y) => fmt(y)), fx.map((v) => fmt(v, 2)), sous.map(String)],
    fixes: [xs.map(() => true), xs.map(() => true), xs.map(() => false), xs.map(() => false)],
    tolerance: 0.01,
  };
  return {
    enonce:
      `On estime I = ∫ de ${m.a} à ${m.b} de ${m.texte} dx (valeur exacte ${m.exacte}${Number.isInteger(m.I) ? '' : ` ≈ ${fmt(m.I, 2).replace('.', ',')}`}) par la méthode des points aléatoires, ` +
      `avec le majorant M = ${m.M} et n = ${n} points tirés dans [${m.a} ; ${m.b}] × [0 ; ${m.M}]. Les points changent à chaque ouverture de l'exercice.`,
    etapes: [
      {
        consigne: `Pour chaque point (x, y), calcule f(x) = ${m.texte} puis écris **1** si le point est sous la courbe (y ≤ f(x)), **0** sinon.`,
        tableaux: [grille],
        explication: `Points sous la courbe : ${k}.`,
      },
      {
        consigne: 'Estime l\'intégrale : I ≈ (b - a) × M × (nombre de points sous la courbe) / n.',
        champs: [
          { etiquette: 'Nombre de points sous la courbe', reponses: [String(k)] },
          { etiquette: 'Estimation de I', reponses: [fmt(estimation, 2)], tolerance: 0.01 },
        ],
        explication: `I ≈ ${m.b - m.a} × ${m.M} × ${k} / ${n} = ${fmt(estimation, 2)}.`,
      },
    ],
    correction: `${k} point(s) sous la courbe sur ${n} : I ≈ ${m.b - m.a} × ${m.M} × ${k} / ${n} = **${fmt(estimation, 2)}**, à comparer à la valeur exacte ${m.exacte}${Number.isInteger(m.I) ? '' : ` (${fmt(m.I, 4)})`}. Avec si peu de points, l'écart est normal : il diminue quand n augmente (loi des grands nombres).`,
  };
}

/** Abscisses aléatoires : (b - a) × moyenne des f(x_i). */
export function integraleMonteCarloAA(alea: Alea): ExerciceGenere {
  const modeles: { texte: string; f: (x: number) => number; a: number; b: number; exacte: string; I: number }[] = [
    { texte: '1/(1 + x²)', f: (x) => 1 / (1 + x * x), a: 0, b: 1, exacte: 'π/4', I: Math.PI / 4 },
    { texte: 'x²', f: (x) => x * x, a: 0, b: 2, exacte: '8/3', I: 8 / 3 },
    { texte: 'e^x', f: (x) => Math.exp(x), a: 0, b: 1, exacte: 'e - 1', I: Math.E - 1 },
    { texte: 'sin(x)', f: (x) => Math.sin(x), a: 0, b: 2, exacte: '1 - cos(2)', I: 1 - Math.cos(2) },
  ];
  const m = alea.choix(modeles);
  const n = alea.choix([5, 5, 6]);
  const xs = new Set<number>();
  while (xs.size < n) xs.add(Math.round(alea.intervalle(m.a, m.b) * 10) / 10);
  const x = [...xs].sort((p, q) => p - q);
  const fx = x.map(m.f);
  const moyenne = fx.reduce((s, v) => s + v, 0) / n;
  const estimation = (m.b - m.a) * moyenne;
  const grille: GrilleTableau = {
    titre: 'Abscisses tirées',
    lignes: ['x_i', 'f(x_i)'],
    colonnes: x.map((_, i) => String(i + 1)),
    attendu: [x.map((v) => fmt(v)), fx.map((v) => fmt(v))],
    fixes: [x.map(() => true), x.map(() => false)],
    tolerance: 0.0002,
  };
  return {
    enonce:
      `On estime I = ∫ de ${m.a} à ${m.b} de ${m.texte} dx (valeur exacte ${m.exacte} ≈ ${fmt(m.I).replace('.', ',')}) par la méthode des abscisses aléatoires, ` +
      `avec n = ${n} abscisses tirées dans [${m.a} ; ${m.b}]. Les abscisses changent à chaque ouverture de l'exercice.`,
    etapes: [
      { consigne: `Calcule f(x_i) = ${m.texte} pour chaque abscisse (arrondis à 10⁻⁴).`, tableaux: [grille] },
      {
        consigne: 'Estime l\'intégrale : I ≈ (b - a) × moyenne des f(x_i).',
        champs: [
          { etiquette: 'Moyenne des f(x_i)', reponses: [fmt(moyenne)], tolerance: 0.0003 },
          { etiquette: 'Estimation de I', reponses: [fmt(estimation)], tolerance: 0.0006 },
        ],
        explication: `I ≈ (${m.b} - ${m.a}) × ${fmt(moyenne)} = ${fmt(estimation)}.`,
      },
    ],
    correction: `Moyenne des f(x_i) = ${fmt(moyenne)}, donc I ≈ ${fmt(estimation)}, à comparer à la valeur exacte ${m.exacte} (${fmt(m.I)}). L'écart diminue quand n augmente.`,
  };
}
