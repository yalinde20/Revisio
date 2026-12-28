/**
 * Études connues de l'app. Pour en ajouter une : ici, puis dans la liste `ETUDES` de
 * `scripts/valider-paquet.mjs` et dans `schema/paquet.schema.json` (et leurs copies du Jarvis).
 */
export const ETUDES: readonly { id: string; nom: string }[] = [
  { id: 'but-info-3', nom: 'BUT Informatique 3' },
  { id: 'bts-me', nom: 'BTS ME' },
];
