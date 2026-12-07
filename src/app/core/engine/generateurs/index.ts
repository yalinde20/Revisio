/**
 * Registre des générateurs d'exercices : un exercice qui porte un champ `generateur` voit son énoncé,
 * ses données, ses étapes et sa correction recalculés à partir d'une graine (valeurs différentes à chaque ouverture).
 */
import { Exercice, Generateur } from '../../models/paquet';
import { Alea, creerAlea } from './alea';
import {
  ExerciceGenere,
  littleComplet,
  littleCycles,
  littleEuclidien,
  littleReduction,
  littleRegrets,
  littleSeparation,
  littleSousCircuits,
} from './little-exercices';
import { Egalites, ParamsLittle } from './little';
import {
  numpyAxes,
  numpyCarre,
  numpyIndicateurs,
  numpyLinspace,
  numpyMarkovInvariante,
  numpyMarkovSite,
  numpyMatrice,
  numpyVectorisation,
} from './numpy';
import { integraleMain, integraleMonteCarloAA, integraleMonteCarloPA, integraleSorties } from './integrales';

function nombre(g: Generateur, cle: string, defaut: number): number {
  const v = g[cle];
  return typeof v === 'number' && Number.isFinite(v) ? v : defaut;
}

function intervalle(g: Generateur, cle: string): [number, number] | undefined {
  const v = g[cle];
  return Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === 'number') ? [v[0], v[1]] : undefined;
}

function paramsLittle(g: Generateur): ParamsLittle {
  return {
    n: nombre(g, 'n', 5),
    cout: intervalle(g, 'cout'),
    extra: intervalle(g, 'extra'),
    symetrique: g['symetrique'] === true,
    plan: g['plan'] === true,
    retour: g['retour'] === true,
    egalites: (g['egalites'] === 'regle' ? 'regle' : 'rejeter') as Egalites,
  };
}

type Constructeur = (alea: Alea, g: Generateur) => ExerciceGenere | null;

const CONSTRUCTEURS: Record<string, Constructeur> = {
  'little-complet': (a, g) => littleComplet(a, paramsLittle(g)),
  'little-reduction': (a, g) => littleReduction(a, paramsLittle(g)),
  'little-regrets': (a, g) => littleRegrets(a, paramsLittle(g)),
  'little-separation': (a, g) => littleSeparation(a, paramsLittle(g)),
  'little-sous-circuits': (a) => littleSousCircuits(a),
  'little-cycles': (a) => littleCycles(a),
  'little-euclidien': (a) => littleEuclidien(a),
  'integrale-main': (a, g) => integraleMain(a, { modeles: g['modeles'], n: g['n'] }),
  'integrale-sorties': (a) => integraleSorties(a),
  'integrale-mc-pa': (a) => integraleMonteCarloPA(a),
  'integrale-mc-aa': (a) => integraleMonteCarloAA(a),
  'numpy-linspace': (a) => numpyLinspace(a),
  'numpy-matrice': (a) => numpyMatrice(a),
  'numpy-carre': (a) => numpyCarre(a),
  'numpy-vectorisation': (a) => numpyVectorisation(a),
  'numpy-indicateurs': (a) => numpyIndicateurs(a),
  'numpy-axes': (a) => numpyAxes(a),
  'numpy-markov-site': (a) => numpyMarkovSite(a),
  'numpy-markov-invariante': (a) => numpyMarkovInvariante(a),
};

export function generateursConnus(): string[] {
  return Object.keys(CONSTRUCTEURS);
}

/** Exercice avec de nouvelles valeurs, ou `null` si le générateur est inconnu ou n'a pas trouvé d'instance (contenu statique conservé). */
export function genererExercice(e: Exercice, graine: number): Exercice | null {
  const g = e.generateur;
  const construire = g ? CONSTRUCTEURS[g.type] : undefined;
  if (!g || !construire) return null;
  try {
    const r = construire(creerAlea(graine), g);
    if (!r) return null;
    return { ...e, enonce: r.enonce, donnees: r.donnees, etapes: r.etapes, correction: r.correction };
  } catch {
    return null;
  }
}
