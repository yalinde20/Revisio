import { fusionner, horodatage } from './synchro';

interface Ligne {
  cle: string;
  v: string;
  t: string;
}
const l = (cle: string, t: string, v = 'x'): Ligne => ({ cle, v, t });
const h = (x: Ligne) => horodatage(x.t);

describe('fusionner', () => {
  it('copie dans les deux sens les lignes présentes d\'un seul côté', () => {
    const r = fusionner([l('a', '2026-11-01')], [l('b', '2026-11-01')], h);
    expect(r.versDistant.map((x) => x.cle)).toEqual(['a']);
    expect(r.versLocal.map((x) => x.cle)).toEqual(['b']);
  });

  it('garde la version la plus récente quand les deux existent', () => {
    const r = fusionner(
      [l('a', '2026-11-05', 'local'), l('b', '2026-11-01', 'local')],
      [l('a', '2026-11-02', 'distant'), l('b', '2026-11-09', 'distant')],
      h,
    );
    expect(r.versDistant).toEqual([l('a', '2026-11-05', 'local')]);
    expect(r.versLocal).toEqual([l('b', '2026-11-09', 'distant')]);
  });

  it('ne fait rien quand les deux versions sont identiques', () => {
    const r = fusionner([l('a', '2026-11-01')], [l('a', '2026-11-01')], h);
    expect(r.versLocal).toEqual([]);
    expect(r.versDistant).toEqual([]);
  });

  it('traite une date absente ou invalide comme la plus ancienne', () => {
    expect(horodatage(undefined)).toBe(0);
    expect(horodatage('pas une date')).toBe(0);
    const r = fusionner([l('a', '')], [l('a', '2026-11-01')], h);
    expect(r.versLocal.length).toBe(1);
  });
});
