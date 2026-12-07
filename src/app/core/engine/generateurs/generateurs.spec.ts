import { Exercice } from '../../models/paquet';
import { solutionEtape, saisiesInitiales, verifierEtape } from '../tableaux';
import { creerAlea } from './alea';
import { generateursConnus, genererExercice } from './index';
import { rectangles, simpson, trapezes } from './integrales';
import { INF, Matrice, coutForceBrute, regrets, resoudre, tirerResolution } from './little';
import { arange, fraction, inverse, linspace, produit } from './numpy';

const exercice = (generateur: Exercice['generateur']): Exercice => ({
  id: 'test',
  type: 'tableaux',
  titre: 'Test',
  enonce: 'statique',
  correction: 'statique',
  difficulte: 1,
  source: { fichier: 'cours.pdf' },
  generateur,
});

describe('Tirage aléatoire reproductible', () => {
  it('redonne les mêmes valeurs pour une même graine', () => {
    const a = creerAlea(42);
    const b = creerAlea(42);
    expect([a.reel(), a.entier(0, 99), a.entier(5, 6)]).toEqual([b.reel(), b.entier(0, 99), b.entier(5, 6)]);
  });

  it('respecte les bornes de entier()', () => {
    const a = creerAlea(7);
    const valeurs = Array.from({ length: 500 }, () => a.entier(3, 5));
    expect(Math.min(...valeurs)).toBe(3);
    expect(Math.max(...valeurs)).toBe(5);
  });

  it('mélange sans perdre d\'élément', () => {
    expect(creerAlea(1).melanger([1, 2, 3, 4, 5]).sort()).toEqual([1, 2, 3, 4, 5]);
  });
});

describe('Algorithme de Little', () => {
  const villes = ['A', 'B', 'C', 'D'];
  const couts: Matrice = [
    [INF, 17, 4, 18],
    [11, INF, 25, 8],
    [21, 23, INF, 7],
    [15, 9, 23, INF],
  ];

  it('résout un exemple connu (borne 31, cycle A-C-D-B-A)', () => {
    const r = resoudre(couts, villes, 'regle');
    expect(r).not.toBeNull();
    expect(r!.racine.borne).toBe(31);
    expect(r!.developpements.map((d) => d.arc.join(''))).toEqual(['AC', 'DB']);
    expect(r!.developpements.map((d) => d.regretMax)).toEqual([27, 19]);
    expect(r!.cycle).toEqual(['A', 'C', 'D', 'B']);
    expect(r!.cout).toBe(31);
  });

  it('retrouve le coût optimal par force brute', () => {
    expect(coutForceBrute(couts)).toBe(31);
  });

  it('calcule le regret d\'un zéro (minimum de la ligne et de la colonne hors lui)', () => {
    const m: Matrice = [
      [INF, 0, 3],
      [2, INF, 0],
      [0, 5, INF],
    ];
    const par = Object.fromEntries(regrets(m).map((r) => [`${r.i}${r.j}`, r.valeur]));
    expect(par['01']).toBe(3 + 5); // ligne 0 hors (0,1) : 3 ; colonne 1 hors (0,1) : 5
    expect(par['12']).toBe(2 + 3);
    expect(par['20']).toBe(5 + 2);
  });

  it('retrouve toujours le coût optimal sur des matrices tirées, sans égalité à trancher', () => {
    for (const [n, cout] of [[4, [2, 30]], [5, [1, 20]], [6, [5, 40]]] as [number, [number, number]][]) {
      for (let graine = 1; graine <= 40; graine++) {
        const r = tirerResolution(creerAlea(graine * 977), { n, cout });
        expect(r).withContext(`n=${n} graine=${graine}`).not.toBeNull();
        expect(r!.cout).toBe(coutForceBrute(r!.couts));
        // un seul regret maximal à chaque nœud développé
        r!.developpements.forEach((d) => {
          expect(d.regrets.filter((g) => g.valeur === d.regretMax).length).toBe(1);
        });
        // une seule feuille de plus petite borne à chaque étape
        r!.developpements.forEach((d) => {
          expect(d.feuilles.filter((f) => f.borne === d.feuilles[0].borne).length).toBe(1);
        });
      }
    }
  });

  it('respecte les paramètres : nombre de nœuds et retour à une ancienne feuille', () => {
    const r = tirerResolution(creerAlea(5), { n: 5, cout: [1, 20], retour: true, extra: [1, 2] });
    expect(r).not.toBeNull();
    expect(r!.retours).toBeGreaterThan(0);
    expect(r!.developpements.length).toBeGreaterThan(3);
  });

  it('applique la règle alphabétique sur des matrices symétriques', () => {
    const r = tirerResolution(creerAlea(11), { n: 6, plan: true, cout: [0, 600], egalites: 'regle' });
    expect(r).not.toBeNull();
    expect(r!.cout).toBe(coutForceBrute(r!.couts));
  });
});

describe('Générateurs d\'exercices', () => {
  const generateurs: Exercice['generateur'][] = [
    { type: 'little-complet', n: 4, cout: [2, 30], extra: [0, 1] },
    { type: 'little-complet', n: 5, cout: [1, 20], retour: true, extra: [1, 2] },
    { type: 'little-complet', n: 6, plan: true, cout: [0, 600], egalites: 'regle' },
    { type: 'little-reduction', n: 5, cout: [1, 25] },
    { type: 'little-regrets', n: 5, cout: [1, 20] },
    { type: 'little-separation', n: 5, cout: [1, 20] },
    { type: 'little-sous-circuits' },
    { type: 'little-cycles' },
    { type: 'little-euclidien' },
    { type: 'integrale-main' },
    { type: 'integrale-sorties' },
    { type: 'integrale-mc-pa' },
    { type: 'integrale-mc-aa' },
    { type: 'numpy-linspace' },
    { type: 'numpy-matrice' },
    { type: 'numpy-carre' },
    { type: 'numpy-vectorisation' },
    { type: 'numpy-indicateurs' },
    { type: 'numpy-axes' },
    { type: 'numpy-markov-site' },
    { type: 'numpy-markov-invariante' },
  ];

  it('connaît tous les générateurs du schéma', () => {
    const connus = generateursConnus();
    generateurs.forEach((g) => expect(connus).toContain(g!.type));
  });

  for (const g of generateurs) {
    it(`${g!.type} : exercice complet dont la solution est acceptée (40 tirages)`, () => {
      for (let graine = 1; graine <= 40; graine++) {
        const e = genererExercice(exercice(g), graine * 7919);
        expect(e).withContext(`graine ${graine}`).not.toBeNull();
        expect(e!.etapes!.length).toBeGreaterThan(0);
        expect(e!.enonce).not.toBe('statique');
        e!.etapes!.forEach((et, n) => {
          expect((et.tableaux?.length ?? 0) + (et.champs?.length ?? 0)).withContext(`étape ${n}`).toBeGreaterThan(0);
          (et.tableaux ?? []).forEach((t) => {
            expect(t.attendu.length).toBe(t.lignes.length);
            t.attendu.forEach((l) => expect(l.length).toBe(t.colonnes.length));
          });
          const solution = { ...saisiesInitiales(et), ...solutionEtape(et) };
          expect(verifierEtape(et, solution).reussi).withContext(`étape ${n}`).toBeTrue();
        });
      }
    });
  }

  it('est reproductible pour une même graine et varie d\'une graine à l\'autre', () => {
    const g = exercice({ type: 'little-complet', n: 5, cout: [1, 20] });
    expect(JSON.stringify(genererExercice(g, 123))).toBe(JSON.stringify(genererExercice(g, 123)));
    const distincts = new Set(Array.from({ length: 10 }, (_, k) => genererExercice(g, 1000 + k)!.donnees));
    expect(distincts.size).toBeGreaterThan(8);
  });

  it('renvoie null sans générateur ou avec un générateur inconnu (contenu statique conservé)', () => {
    expect(genererExercice(exercice(undefined), 1)).toBeNull();
    expect(genererExercice(exercice({ type: 'inconnu' }), 1)).toBeNull();
  });

  it('une résolution complète enchaîne réduction, regrets, séparation et cycle final', () => {
    const e = genererExercice(exercice({ type: 'little-complet', n: 4, cout: [2, 30] }), 3)!;
    const nb = e.etapes!.length;
    expect(nb % 2).toBe(0); // 1 réduction + 2 par nœud + 1 finale
    expect(e.etapes![0].champs!.map((c) => c.etiquette)).toContain('Borne de Little (racine)');
    expect(e.etapes![nb - 1].champs!.map((c) => c.etiquette)).toContain('Cycle hamiltonien optimal');
  });
});

describe('Calculs numériques', () => {
  it('rectangles, trapèzes et Simpson : x² sur [-1 ; 3] (valeurs du cours)', () => {
    const f = (x: number): number => x * x;
    expect(rectangles(f, -1, 3, 2)).toBeCloseTo(8, 9);
    expect(trapezes(f, -1, 3, 2)).toBeCloseTo(12, 9);
    expect(simpson(f, -1, 3, 2)).toBeCloseTo(28 / 3, 9);
    expect(rectangles(f, -1, 3, 1)).toBe(4); // milieu 1, f(1) = 1, h = 4
    expect(trapezes(f, -1, 3, 1)).toBe(20);
  });

  it('arange exclut la borne et reproduit la taille de NumPy', () => {
    expect(arange(-1, 1, 1 / 20).length).toBe(40);
    expect(arange(-1, 1 + 1 / 20, 1 / 20).length).toBe(41);
    expect(linspace(-1, 1, 41)[20]).toBeCloseTo(0, 12);
    expect(linspace(-1, 1, 41)[40]).toBe(1);
  });

  it('inverse et produit matriciels', () => {
    const m = [[2, 1], [1, 3]];
    const inv = inverse(m)!;
    const id = produit(m, inv);
    expect(id[0][0]).toBeCloseTo(1, 12);
    expect(id[0][1]).toBeCloseTo(0, 12);
    expect(inverse([[1, 2], [2, 4]])).toBeNull();
  });

  it('écrit les fractions réduites', () => {
    expect(fraction(35, 79)).toBe('35/79');
    expect(fraction(6, 10)).toBe('3/5');
    expect(fraction(10, 10)).toBe('1');
  });
});
