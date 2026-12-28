# Revisio

Révise tes cours avec des flashcards (vrai/faux et réponse courte) à répétition espacée FSRS, des QCM chronométrés, des exercices corrigés, des fiches et des cartes mentales.

Le contenu n'est pas écrit à la main : il est généré à partir des cours (PDF, docx, notes) par la commande `/reviser` du Jarvis de Yoan, qui produit un **paquet de cours** JSON (format dans `schema/paquet.schema.json`). L'app ne fait que lire ces paquets : aucun appel à une API d'IA, aucune clé.

## Lancer en local

```bash
npm install
npm start            # http://localhost:4200
npm run test:ci      # tests unitaires (Chrome sans interface)
```

## Ajouter un cours (en local)

1. Générer le paquet avec `/reviser` (dans le Jarvis), puis le copier dans `public/content/<id>.json`.
2. `npm run valider -- public/content/<id>.json` : contrôle le paquet.
3. `npm run indexer` : met à jour `public/content/index.json` (catalogue).

`public/content/` n'est **pas versionné** et n'est jamais déployé : le contenu dérive des cours des enseignants. En développement (`npm start`), l'app lit ces fichiers sans connexion. En production, elle lit Firestore.

## Études et groupes

Chaque paquet indique ses `etudes` et, si besoin, un `groupe` (ex. `UE7`). L'accueil n'affiche que les cours des études choisies par l'élève, et ceux qui n'ont pas d'étude. Pour ajouter une étude : `src/app/core/etudes.ts`, `scripts/valider-paquet.mjs` et `schema/paquet.schema.json`.

## Firebase (projet `revisio-6da4f`)

- **Connexion** Google ; accès réservé aux e-mails de la collection `autorises`.
- **Contenu** : `catalogue/{id}` (fiche du cours) et `cours/{id}` (paquet), en lecture seule pour les comptes autorisés.
- **Progression** : `utilisateurs/{uid}/cartes` et `utilisateurs/{uid}/resultats`, synchronisée avec IndexedDB (la version la plus récente gagne, fonctionne hors ligne).
- **Réglages** : `utilisateurs/{uid}/reglages/affichage` (études suivies, cours masqués), gardés aussi sur l'appareil. C'est un filtre d'affichage, pas un contrôle d'accès : tout compte autorisé peut lire tous les cours.
- **Règles** : `firestore.rules`, testées sur l'émulateur avec `npm run test:rules` (Java requis).
- Tester Firebase en local : `localStorage.setItem('revisio.firebase', '1')` dans la console du navigateur, puis recharger.

### Scripts d'administration

Ils utilisent la clé du compte de service, rangée **hors des dépôts** dans `~/.revisio/serviceAccount.json` (ou `REVISIO_CLE`). Ne jamais la committer ni la coller dans un chat.

```bash
npm run publier -- chemin/vers/paquet.json     # publie un cours (le valide d'abord)
npm run publier -- --fiches a.json b.json      # met à jour le catalogue seul (études, groupe, titre)
npm run publier -- --retirer <id>              # retire un cours
npm run autoriser -- eleve@gmail.com           # ajoute un e-mail à la liste blanche
npm run autoriser -- --retirer eleve@gmail.com
npm run autoriser -- --liste
npm run deployer                               # build + règles Firestore + hébergement (firebase login requis)
```

## État

- Fait : catalogue, page de cours, flashcards FSRS, QCM (entraînement et examen chronométré), exercices (Parsons, auto-évaluation), fiche et carte mentale, connexion Google avec liste blanche, contenu et progression dans Firestore, règles testées.
- À faire : premier déploiement, export Anki, audit de sécurité avant d'inviter des camarades.

## Commits

Commits conventionnels (`feat:`, `fix:`, ...) : release-please s'en sert pour les versions.
