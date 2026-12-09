# Promotions, règles de période, modèles, report et Price Lab (écarts lot 4)

Ce document décrit la logique du lot 4. Principe directeur (règle de Hugo) : **aucun chiffre de la
maquette n'est une règle**. Les seuils, pourcentages, délais et durées sont des valeurs
modifiables ; les valeurs de la maquette ne servent que de préréglages ou d'exemples de départ.

Code de référence : `src/lib/moteur-tarifs.ts` (moteur, fonctions pures),
`src/lib/promotions-auto.ts`, `src/lib/modeles-regles.ts`, `src/lib/report-annee.ts`,
`src/lib/price-lab.ts`, `src/lib/legende-tarifs.ts`, `src/lib/loyer-bail.ts`.

## 1. Ordre de calcul d'un prix de nuit

1. tarif standard du logement ;
2. majoration du jour de la semaine ;
3. règle de période (prix fixe, pourcentage ou montant en €) ;
4. ajustement ponctuel ;
5. promotion automatique (étape décrite ci-dessous).

## 2. Promotions automatiques : conditions génériques

Une promotion = un **pourcentage** (remise −1 à −99 %, majoration +1 à +100 %), des **logements**
(tous ou une sélection) et une **condition**. La condition est l'une de ces trois formes, avec
tous ses seuils éditables dans la fenêtre « Règle automatique de promotion » :

| Genre     | Contenu                                                         | Bornes                            |
| --------- | --------------------------------------------------------------- | --------------------------------- |
| `delai`   | « au moins » ou « au plus » _N_ heures ou jours avant l'arrivée | jusqu'à 730 jours (17 520 heures) |
| `creneau` | trou entre deux réservations de _min_ à _max_ nuits             | jusqu'à 60 nuits                  |
| `duree`   | séjour d'au moins _min_ nuits (et au plus _max_)                | jusqu'à 365 nuits                 |

Les sept promotions de la maquette (créneau vacant, nuit isolée, réservation anticipée, très
anticipée, dernière minute, moins de 48 h, durée du séjour) sont des **préréglages**
(`PREREGLAGES_PROMOTION`) : ils remplissent la condition, que l'on peut ensuite modifier. Le
pourcentage proposé par défaut (−12 %) est lui aussi un réglage du compte (« Proposer X % par
défaut »).

- Un délai en heures se calcule en heure de Paris, à partir de **l'heure d'arrivée réelle du
  logement** lue dans la fiche lieu (`biens.fiche -> heureArrivee`). `15:00` n'est qu'un secours
  quand le logement n'a pas d'heure valide (`HEURE_ARRIVEE_DEFAUT`). Sans droit de lecture des
  fiches, le secours s'applique aussi.
- Une réservation existante compte comme occupée ; un blocage non.
- Les règles créées avant le lot 4 (sans `condition`, seuil dans la colonne `parametre`)
  gardent exactement leur comportement.
- Au plus 50 règles par compte.

### Résolution de plusieurs promotions

Réglage du compte (`promotions_reglages.resolution`) :

- **`reduction_prioritaire`** (défaut) : la meilleure réduction pour le voyageur s'applique ; une
  majoration ne s'applique que si aucune réduction ne se déclenche.
- **`compensation`** : la plus forte réduction et la plus forte majoration s'additionnent
  (−15 % et +10 % donnent −5 %).

Dans les deux cas, jamais deux réductions ensemble, jamais deux majorations ensemble.

## 3. Règles de période et modèles

Une règle de période a un mode (prix fixe, ajustement en % ou en €), un séjour minimum, une
couleur et un type. Elle porte ses dates et ses logements.

Un **modèle** (`modeles_regles`) enregistre la règle **seule** : mode, prix fixe, %, montant en €,
séjour minimum, couleur, type et nombre de nuits indicatif. **Jamais de dates ni de logements** :
l'appliquer garde les dates et les logements déjà choisis dans le panneau. Un modèle s'applique donc
à n'importe quelle période et à n'importe quels logements.

- « Enregistrer comme modèle » (bouton du panneau de règle) crée ou remplace un modèle du nom
  saisi ; « Supprimer le modèle » le retire.
- Le sélecteur « Partir d'une règle enregistrée » a deux groupes : **Modèles** et **Règles en
  place**.
- Écriture : droit « mod-finances ». Lecture : tout compte connecté. 100 modèles au plus.
- Sans la migration 037, la lecture renvoie « indisponible » et l'écriture est refusée
  (`migration_absente`).

## 4. Reporter sur l'année N+k

Dans le panneau de règle : on choisit **k** (entier de 1 à 50), puis :

- **Garder les jours de la semaine** (défaut) : la date de début est décalée de k années puis
  alignée sur le jour de semaine d'origine (à 3 jours près au plus) ; le nombre de nuits est conservé.
- **Garder les dates** : mêmes jour et mois, k années plus tard. Le **29 février** devient le
  **1er mars** quand l'année cible n'est pas bissextile (aux deux bornes) : une période qui couvre
  le 29 février peut donc perdre une nuit. Une période réduite à la seule nuit du 29 février est
  refusée sur une année non bissextile. Une année cible bissextile conserve le 29 février.

La règle reportée n'est pas enregistrée : elle remplit le panneau, que l'on valide ensuite.
Tests : `src/lib/report-annee.test.ts` (années bissextiles, fins d'année, périodes à cheval sur
deux années).

## 5. Price Lab

`Outils > Price Lab` recommande un **tarif standard** à partir de l'occupation réelle d'un mois :

- occupation = nuits réservées ÷ nuits disponibles ; les réservations annulées et les baux ne
  comptent pas comme occupation ; les nuits **bloquées** ou de **bail** ne sont pas disponibles
  (sauf si elles sont réservées) ;
- sous le **seuil bas** : baisse du **pas** ; au-dessus du **seuil haut** : hausse du pas ; entre
  les deux (bornes incluses) : on maintient ;
- prix recommandé = tarif standard × (1 ± pas), arrondi à l'euro, jamais sous 1 € ; une variation
  qui ne change pas le prix arrondi n'est pas une recommandation ;
- réglages modifiables : seuil bas, seuil haut, pas (1 à 50 %), nuits disponibles minimum (1 à 31).
  Les défauts (40 %, 80 %, 5 %, 14 nuits) sont de simples points de départ, mémorisés dans le
  navigateur par compte (`price-lab-reglages:<compte>`) ; « Valeurs par défaut » les rétablit ;
- « Appliquer les recommandations cochées » écrit le tarif standard de chaque logement coché (même
  chemin que le champ « Tarif standard » de l'onglet Tarifs, droit « mod-finances »).

**États vides honnêtes** : aucune valeur n'est affichée sans donnée. Aucune réservation dans le
compte, aucun logement, mois invalide : message explicite, pas de tableau. Un logement avec trop peu
de nuits disponibles ou sans tarif standard n'a aucun prix recommandé et indique pourquoi.

## 6. Loyer mensuel sur la barre « Période bail »

Dans la vue Mois, la barre d'un logement en bail affiche « Période bail · X €/mois CC ». X vient de
la **fiche lieu** (`montantLoyer`) : loyer + charges pour un bail classique, forfait pour un bail
forfaitaire. Loyer absent ou nul : « Période bail · loyer non renseigné ». Fiche non lue (droit
manquant, chargement) : « Période bail » seul. Dans l'onglet Tarifs, les logements en bail
affichent « Bail · X €/mois CC » sous leur nom. **Aucune migration** : la donnée existe déjà.

## 7. Légende de l'onglet Tarifs

Elle est calculée à partir de ce que la grille affiche (jours et logements visibles) :

- **Bail (loyer mensuel CC)** : s'il y a au moins une nuit de bail visible (cases teintées) ;
- **Événements** : un par titre, pour les événements actifs qui touchent la fenêtre et les logements
  affichés (trait rouge en vue Mois, barre jaune ou verte selon l'impact en vues 3 et 5 jours) ;
- **Vacances** : quand le bouton « Vacances scolaires » est allumé, une ligne par vacances visible
  (zones A, B, C), avec un trait vert sous les jours concernés.

Rien n'est listé « par défaut » : sans occurrence à l'écran, pas de ligne.

## 8. Migration 037

`db/migrations/037-promotions-conditions-modeles.sql` (additive, idempotente) :

- `promotions_auto.condition jsonb null` avec la contrainte `promotions_auto_condition_forme` ;
- table `promotions_reglages` (`org_id`, `resolution`, `pourcentage_defaut`) ;
- table `modeles_regles` (`org_id`, `id`, `nom`, `contenu`, `updated_at`).

Retour arrière : `db/rollback/037-promotions-conditions-modeles.down.sql` (idempotent ; recopie les
conditions compatibles dans `parametre` avant de supprimer la colonne ; supprime les deux tables et
la ligne de `schema_migrations`). Testée en local dans les deux sens, rejouée deux fois.

Le code fonctionne **avant** la migration : il détecte le schéma et reste sur le comportement
actuel (promotions à paramètre unique, pas de modèles, résolution « réduction prioritaire »).

**Application en production** : uniquement avec l'accord explicite de Hugo, **avant** la fusion de
la PR, en une seule transaction, vérifiée, avec la ligne `schema_migrations` (somme = 16 premiers
caractères hexadécimaux du SHA-256 du fichier). Cette migration n'est pas appliquée en production.
