/**
 * Tirage pseudo-aléatoire reproductible (mulberry32) : une même graine redonne les mêmes valeurs,
 * ce qui permet de tester les générateurs d'exercices.
 */
export interface Alea {
  /** Nombre réel dans [0 ; 1[. */
  reel(): number;
  /** Entier dans [min ; max], bornes comprises. */
  entier(min: number, max: number): number;
  /** Nombre réel dans [min ; max[. */
  intervalle(min: number, max: number): number;
  /** Élément au hasard. */
  choix<T>(liste: readonly T[]): T;
  /** Copie mélangée (Fisher-Yates). */
  melanger<T>(liste: readonly T[]): T[];
}

export function creerAlea(graine: number): Alea {
  let a = graine >>> 0;
  const reel = (): number => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const entier = (min: number, max: number): number => min + Math.floor(reel() * (max - min + 1));
  return {
    reel,
    entier,
    intervalle: (min, max) => min + reel() * (max - min),
    choix: <T>(liste: readonly T[]): T => liste[entier(0, liste.length - 1)],
    melanger: <T>(liste: readonly T[]): T[] => {
      const copie = [...liste];
      for (let i = copie.length - 1; i > 0; i--) {
        const j = entier(0, i);
        [copie[i], copie[j]] = [copie[j], copie[i]];
      }
      return copie;
    },
  };
}

/** Graine fraîche pour une nouvelle série de valeurs. */
export function graineAleatoire(): number {
  return Math.floor(Math.random() * 2 ** 32);
}
