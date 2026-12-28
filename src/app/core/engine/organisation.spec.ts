import { EntreeCatalogue } from '../models/paquet';
import {
  Preferences,
  correspond,
  coursDesEtudes,
  coursVisibles,
  etudesDisponibles,
  lirePreferences,
  organiser,
} from './organisation';

const c = (id: string, etudes?: string[], groupe?: string, titre = id): EntreeCatalogue => ({
  id, titre, matiere: 'Matière', etudes, groupe, genereLe: '2026-12-28', nbCartes: 1, nbQcm: 0, nbExercices: 0,
});
const prefs = (etudes: string[], masques: string[] = []): Preferences => ({ etudes, masques, majLe: '2026-12-28T10:00:00.000Z' });
const ids = (l: EntreeCatalogue[]) => l.map((x) => x.id);

const CATALOGUE = [
  c('nosql', ['but-info-3']),
  c('zoo', ['bts-me'], 'UE12'),
  c('eco', ['bts-me'], 'Autres matières'),
  c('pac', ['bts-me'], 'UE7'),
  c('libre'),
];

describe('etudesDisponibles', () => {
  it('suit l\'ordre connu, garde les études inconnues et ignore les absentes', () => {
    expect(etudesDisponibles([c('x', ['zzz']), ...CATALOGUE]).map((e) => e.nom)).toEqual(['BUT Informatique 3', 'BTS ME', 'zzz']);
    expect(etudesDisponibles([c('libre')])).toEqual([]);
  });
});

describe('coursVisibles', () => {
  it('garde les cours des études choisies et ceux sans étude, moins les masqués', () => {
    expect(ids(coursVisibles(CATALOGUE, prefs(['bts-me'], ['eco'])))).toEqual(['zoo', 'pac', 'libre']);
  });
  it('montre tout tant que les préférences sont inconnues', () => {
    expect(coursVisibles(CATALOGUE, null).length).toBe(5);
  });
  it('coursDesEtudes garde les cours masqués, pour les Paramètres', () => {
    expect(ids(coursDesEtudes(CATALOGUE, ['but-info-3']))).toEqual(['nosql', 'libre']);
  });
});

describe('organiser', () => {
  it('range par étude puis par groupe : UE7 avant UE12, Autres matières en dernier', () => {
    const s = organiser(CATALOGUE, (x) => x, []);
    expect(s.map((x) => x.nom)).toEqual(['BUT Informatique 3', 'BTS ME', 'Autres cours']);
    expect(ids(s[0].directs)).toEqual(['nosql']);
    expect(s[1].groupes.map((g) => g.nom)).toEqual(['UE7', 'UE12', 'Autres matières']);
  });
  it('n\'affiche qu\'une fois un cours commun, dans une étude choisie', () => {
    const commun = [c('anglais', ['but-info-3', 'bts-me'])];
    expect(organiser(commun, (x) => x, []).length).toBe(1);
    expect(organiser(commun, (x) => x, ['bts-me']).map((x) => x.id)).toEqual(['bts-me']);
  });
});

describe('correspond', () => {
  const cours = c('x', ['bts-me'], 'UE12', 'Génétique, sélection et reproduction');
  it('ignore accents, casse et ordre des mots', () => {
    expect(correspond(cours, 'REPRODUCTION genetique')).toBeTrue();
    expect(correspond(cours, 'ue12')).toBeTrue();
    expect(correspond(cours, 'genetique azote')).toBeFalse();
  });
  it('accepte une recherche vide', () => expect(correspond(cours, '  ')).toBeTrue());
});

describe('lirePreferences', () => {
  it('rejette ce qui est mal formé', () => {
    expect(lirePreferences(prefs(['bts-me']))).toEqual(prefs(['bts-me']));
    for (const x of [null, 'x', {}, { etudes: [1], masques: [], majLe: '' }]) expect(lirePreferences(x)).toBeNull();
  });
});
