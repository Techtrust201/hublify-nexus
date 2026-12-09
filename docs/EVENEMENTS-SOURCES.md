# Événements spéciaux : sources des dates

Le catalogue des « Événements spéciaux » (Outils › Événements spéciaux et filtre « Événements
locaux » du planning) reprend les 19 événements de la maquette de Yannick. Les données sont dans
`src/lib/evenements-speciaux.ts` (`DEFINITIONS_EVENEMENTS`).

Chaque date de la maquette a été vérifiée le **9 décembre 2026** sur la source de l'événement.
Les dates de la maquette étaient souvent des exemples : quand elles diffèrent, c'est la date
officielle qui est retenue.

## Règles

- **Une ligne par édition annuelle** (`OccurrenceEvenement` : année, premier et dernier jour
  inclus, `estimee`, remarque). L'identifiant d'une édition est `spe-<slug>-<année>` ; il sert à
  enregistrer le choix « affiché / masqué » du compte (table `evenements_speciaux_choix`,
  migration 030). Les identifiants déjà utilisés avant ce lot sont conservés.
- **Date officielle** (`estimee: false`) : publiée par l'organisateur, la ville ou l'office de
  tourisme.
- **Date estimée** (`estimee: true`, libellé discret « date estimée » dans la liste et au survol
  dans le planning) : édition pas encore publiée, ou seulement annoncée par un agenda ou la presse.
- **Projection** : pour chaque année sans édition connue, jusqu'à l'horizon glissant
  `horizonCatalogue()` = année en cours + `ANNEES_PROJECTION_AVANCE` (2 par défaut, réglable), la dernière édition connue est décalée de 52 semaines par année (même semaine, même
  jour de la semaine — règle de la maquette). Une projection est toujours « date estimée ».
- **Mise à jour annuelle** : ajouter l'édition officielle dans `occurrences` ; elle remplace la
  projection de son année. Mettre à jour ce tableau en même temps.

## Où vit le catalogue, et comment le mettre à jour

Le catalogue est une **donnée versionnée** : `src/data/evenements-catalogue.json` (clé
`definitions`). Le code (`src/lib/evenements-speciaux.ts`) ne contient plus aucune date. Au
chargement, `validerDefinitions` contrôle le fichier (slug unique, catégorie et impact connus,
dates `AAAA-MM-JJ`, fin ≥ début, année cohérente avec le début) : une saisie fausse fait échouer
les tests et le build, jamais l'affichage d'un événement faux.

Marche à suivre :

1. **Nouvelle édition officielle** : ajouter une entrée dans `occurrences` de l'événement
   (`annee`, `debut`, `fin`, `estimee: false`). Elle remplace la projection de son année.
2. **Nouvel événement** : ajouter un objet dans `definitions` (`slug`, `titre`, `categorie`,
   `ville`, `impact`, `sourceUrl`, au moins une édition). Ajouter la ligne au tableau ci-dessous.
3. Lancer `npx vitest run src/lib/evenements-speciaux.test.ts`, ouvrir une PR. Aucune migration.
4. **Par organisation** : un compte peut déjà ajouter ses propres événements depuis
   Outils > Événements spéciaux (ils s'ajoutent au catalogue, sans le modifier), et activer ou
   masquer chaque édition (migration 030, identifiant `spe-<slug>-<année>`).

Les éditions sont projetées automatiquement jusqu'à l'**horizon glissant** (année en cours +
`ANNEES_PROJECTION_AVANCE`, 2 par défaut) : aucune année n'est écrite en dur.

**Évolution possible (non faite, à décider) : migration 038.** Une table `evenements_catalogue`
(par organisation, avec un jeu commun) permettrait de modifier ou masquer les événements du
catalogue depuis l'interface, sans livraison. À n'envisager que si le besoin d'édition par les
équipes se confirme ; elle devra avoir son fichier de rollback testé dans les deux sens.

## Tableau des sources

| Événement | Ville | Maquette | Retenu | Statut | Source |
|---|---|---|---|---|---|
| Salon Paris Photo | Paris | 1 → 8 nov. 2026 | 12 → 15 nov. 2026 ; 11 → 14 nov. 2027 | officiel (2028 projeté) | https://www.parisphoto.com/fr-fr/info.html · https://www.parisphoto.com/fr-fr.html |
| Salon du Chocolat | Paris | 27 → 29 nov. 2026 | 28 oct. → 1er nov. 2026 ; 28 oct. → 1er nov. 2027 | officiel (2028 projeté) | https://www.salon-du-chocolat.com/en/paris/practical-info/buy-my-ticket |
| Salon nautique (Paris Nautic Show, Le Bourget) | Paris | 4 → 6 déc. 2026 | 25 → 29 nov. 2026 ; 24 → 28 nov. 2027 | officiel (2028 projeté) | https://www.parisnauticshow.com/en/visit/ · https://www.cci-paris-idf.fr/evenements-salons/salons-foires-paris-ile-de-france/paris-nautic-show |
| Marché de Noël du Suquet | Cannes | 5 → 6 déc. 2026 | 28 nov. 2026 → 3 janv. 2027 | officiel (2027-2028 projetés) — dates du marché de Noël de la Ville (allées de la Liberté) : aucun marché propre au Suquet n'est publié | https://cotedazurfrance.fr/offres/noel-a-cannes-cannes-fr-5260369/ |
| MIDEM | Cannes | 24 → 27 janv. 2027 | 19 → 21 janv. 2027 | officiel (2028 projeté) | https://www.midem.com/informations-pratiques · https://www.cannes.com/fr/agenda/annee-2027/janvier/midem-2027.html |
| Festival international des jeux | Cannes | 26 → 28 févr. 2027 | 26 → 28 févr. 2027 | officiel (2028 projeté) | https://cannes.com/fr/agenda/evenements/saison-des-spectacles-du-palais-des-festivals-2026-2027/festival-international-des-jeux-2027.html |
| MIPIM | Cannes | 9 → 12 mars 2027 | 16 → 19 mars 2027 | officiel (2028 projeté) | https://www.mipim.com/en-gb/practical-information/hotels-and-travels.html |
| MIPTV | Cannes | 27 → 31 mars 2027 | 27 → 31 mars 2027 (maquette) | **estimé** — aucune édition cannoise annoncée : l'organisateur annonce « MIP TALKS » à Londres les 16-17 mars 2027 | https://www.miptv.com/ |
| Antibes Art Fair | Antibes | 16 → 25 avr. 2027 | 10 → 19 avr. 2027 | **estimé** — agenda ; le site de l'organisateur (salon-antibes.com) répondait en erreur 500 | https://www.fleamapket.com/event/antibes-art-fair/2027-04-10/ |
| Fête de la Saint-Pierre | Antibes | 30 avr. → 2 mai 2027 | 27 → 28 juin 2026 ; 26 → 27 juin 2027 | 2026 officiel ; 2027-2028 **estimés** (projection) | https://provence-alpes-cotedazur.com/que-faire/sortir/toutes-les-sorties/fete-de-la-saint-pierre-antibes-fr-3099151/ |
| Festival de Cannes | Cannes | 11 → 22 mai 2027 | 11 → 22 mai 2027 | officiel (2028 projeté) | https://www.festival-cannes.com/ |
| Voiles d'Antibes | Antibes | 26 → 30 mai 2027 | 2 → 6 juin 2027 | officiel (2028 projeté) | https://www.voilesdantibes.com/ |
| Cannes Lions | Cannes | 21 → 25 juin 2027 | 21 → 25 juin 2027 | officiel (2028 projeté) | https://www.canneslions.com/ |
| Jazz à Juan | Antibes | 9 → 21 juil. 2027 | 8 → 18 juil. 2027 | **estimé** — annoncé par les agendas, programme officiel pas encore publié | https://www.routedesfestivals.com/fr/festival/jazz-a-juan-1897 |
| Festival d'art pyrotechnique | Cannes | 14 juil. → 24 août 2027 | 4 juil. → 24 août 2026 (six soirées) ; 3 juil. → 23 août 2027 | 2026 officiel ; 2027-2028 **estimés** (projection) | https://www.palaisdesfestivals.com/actualite/le-festival-dart-pyrotechnique-de-cannes-devoile-son-palmares-et-annonce-le-lancement-du-cannes-sky-show-summit/ · https://x.com/villecannes/status/2071182944123707645 |
| Cannes Yachting Festival | Cannes | 7 → 12 sept. 2027 | 7 → 12 sept. 2027 | officiel (2028 projeté) | https://www.cannesyachtingfestival.com/fr-fr/infos-pratiques/preparer-votre-visit.html |
| Régates Royales | Cannes | 24 → 27 sept. 2027 | 19 → 26 sept. 2026 ; 18 → 25 sept. 2027 | 2026 officiel (avis de course) ; 2027 **estimé** (presse nautique) ; 2028 projeté | https://www.regatesroyales.com/ · https://www.dailynautica.com/en/eventi/regates-royales-cannes-2027/ |
| MIPCOM | Cannes | 11 → 14 oct. 2027 | 18 → 21 oct. 2027 | officiel (2028 projeté) | https://www.mipcom.com/en-gb/practical-info.html |
| Ironman Nice-Côte d'Azur | Nice | 30 oct. → 1er nov. 2027 (« étape Antibes ») | 12 sept. 2027 | officiel (2028 projeté) — course déplacée de juin à septembre ; ville retenue : Nice | https://www.ironman.com/races/im-france |

Dates de fin de la maquette : la maquette code une fin exclusive (`d < fin`) ; elles sont données
ici en dernier jour inclus.
