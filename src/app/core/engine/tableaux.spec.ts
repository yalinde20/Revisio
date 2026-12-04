import { EtapeTableaux } from '../models/paquet';
import { cleCase, cleChamp, memeValeur, normaliserValeur, saisiesInitiales, solutionEtape, verifierEtape } from './tableaux';

describe('Tableaux à compléter', () => {
  const etape: EtapeTableaux = {
    consigne: 'Réduis la matrice',
    tableaux: [
      {
        lignes: ['A', 'B'],
        colonnes: ['A', 'B'],
        attendu: [
          [null, '0'],
          ['3', 'inf'],
        ],
        fixes: [
          [false, false],
          [true, false],
        ],
      },
    ],
    champs: [{ etiquette: 'Borne', reponses: ['38'] }],
  };

  it('accepte la virgule, les espaces et les écritures de l\'infini', () => {
    expect(normaliserValeur(' 3,5 ')).toBe('3.5');
    expect(normaliserValeur('∞')).toBe('inf');
    expect(normaliserValeur('Inf.')).toBe('inf');
    expect(memeValeur('2,0', '2')).toBeTrue();
    expect(memeValeur('∞', 'inf')).toBeTrue();
    expect(memeValeur('', '0')).toBeFalse();
    expect(memeValeur('0', 'inf')).toBeFalse();
  });

  it('accepte les fractions', () => {
    expect(memeValeur('35/79', '0.4430', 0.0005)).toBeTrue();
    expect(memeValeur('1/2', '0.5')).toBeTrue();
    expect(memeValeur('1/0', '0.5')).toBeFalse();
    expect(memeValeur('3/5', '0.5')).toBeFalse();
  });

  it('applique la tolérance d\'une grille à ses cases', () => {
    const e: EtapeTableaux = { consigne: 'x', tableaux: [{ lignes: ['f'], colonnes: ['a'], attendu: [['0.6931']], tolerance: 0.0001 }] };
    expect(verifierEtape(e, { [cleCase(0, 0, 0)]: '0.69312' }).reussi).toBeTrue();
    expect(verifierEtape(e, { [cleCase(0, 0, 0)]: '0.69' }).reussi).toBeFalse();
  });

  it('respecte la tolérance absolue', () => {
    expect(memeValeur('0.6931', '0.69315', 0.0001)).toBeTrue();
    expect(memeValeur('0.69', '0.6931', 0.0001)).toBeFalse();
  });

  it('préremplit les cases données et ignore les cases grisées', () => {
    expect(saisiesInitiales(etape)).toEqual({ [cleCase(0, 1, 0)]: '3' });
  });

  it('vérifie case par case et champ par champ', () => {
    const s = { ...saisiesInitiales(etape), [cleCase(0, 0, 1)]: '0', [cleCase(0, 1, 1)]: '5', [cleChamp(0)]: '38' };
    const r = verifierEtape(etape, s);
    expect(r.resultats[cleCase(0, 0, 1)]).toBeTrue();
    expect(r.resultats[cleCase(0, 1, 1)]).toBeFalse();
    expect(r.resultats[cleChamp(0)]).toBeTrue();
    expect(cleCase(0, 1, 0) in r.resultats).toBeFalse();
    expect(r.reussi).toBeFalse();
  });

  it('valide une étape complète et fournit la solution', () => {
    const solution = solutionEtape(etape);
    expect(verifierEtape(etape, solution).reussi).toBeTrue();
    expect(solution[cleChamp(0)]).toBe('38');
    expect(cleCase(0, 0, 0) in solution).toBeFalse();
  });
});
