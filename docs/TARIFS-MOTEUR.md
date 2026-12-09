# Moteur de calcul des tarifs (T1)

Chantier « tarifs » de Yannick (plan Hublify, étape T1). Un seul module pur,
`src/lib/moteur-tarifs.ts`, donne le prix et le séjour minimum de chaque nuit d'un logement.
Les écrans T2 (paramétrage de l'annonce), T3 (ajustement ponctuel), T4 (règle de période) et T5
(promotions) viendront se brancher dessus. Cette étape ne contient aucun écran.

## 1. Exploration : ce qui calcule ou affiche déjà un prix (état de main, fe0bc4e)

| Où                                                                                      | Quoi                                                  | Ce que ça fait                                                                                                                                                                                                                                                                                                                                        |
| --------------------------------------------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/data/planning-mo1.ts` : `prixDuJour(bien, jour, ensembles, regles)`                | Seul calcul de prix de nuit de l'appli                | `Math.round(baseNuit × (1 + Σ variations / 100))`. Somme les variations de TOUTES les règles dont l'ensemble est actif et où `debut <= jour < fin` (fin exclue). **Ignore `regle.biens`** : une règle créée pour un logement s'affiche sur tous. Renvoie aussi la première règle active (emoji + pourcentage affichés).                               |
| `PlanningGrid.tsx` (onglet « Tarifs », vues mois et jours, deux appels à `prixDuJour`)  | Affichage                                             | Prix en gras, ancien prix barré si variation ≠ 0, pastille de la règle. Un clic sur une case ouvre `CreateRegleDialog` (T3 remplacera ce clic).                                                                                                                                                                                                       |
| `DashboardDialogs.tsx` : `CreateRegleDialog` (supprimé, écarts lot 2)                   | Création d'une règle                                  | Type (`TypeRegle`), dates, logement, mode `TypeModifTarif` = `majoration` / `reduction` / `fixe`, valeur. **Le mode « Prix fixe » n'est pas enregistré** : la règle créée porte `variation: 0` et le prix saisi est perdu. Aucun séjour minimum. Si début = fin (valeur par défaut), `nuits` vaut 1 mais `prixDuJour` ne la voit jamais (fin exclue). |
| Types `RegleTarif`, `EnsembleRegles`, `TypeRegle`, `TypeModifTarif` (`planning-mo1.ts`) | Règles existantes                                     | `variation` en % (signée), `biens: "tous"                                                                                                                                                                                                                                                                                                             | idLogement`, `debut`/`fin`(fin exclue : « Week-end mars » 06→08 = 2 nuits). Enregistrées dans`public.regles`/`public.ensembles`(colonne`payload jsonb`, donc aucun champ à migrer pour en ajouter). |
| `REGLES_MO1`, `ENSEMBLES_MO1`, `BIENS_MO1`                                              | Données de démo (maquette MO1)                        | Week-end mars +25 %, Week-end prolongé +30 %, Haute saison été +40 %, Basse saison hiver −20 %, Festival Jazz +50 % ; bases 120 / 180 / 95 / 75 €.                                                                                                                                                                                                    |
| `BienSession.baseNuit` (`etat-session.ts`), colonne `base_nuit` (`metier.ts`)           | Prix de base d'un logement                            | Entier en **euros**. C'est le futur « tarif standard ».                                                                                                                                                                                                                                                                                               |
| `FormulaireReservation.tsx`, `outils.debuter.tsx`, `DossierPortail.tsx`                 | Usages de `baseNuit`                                  | Pré-remplissage du prix de nuit d'une réservation, loyer indicatif. Non touchés.                                                                                                                                                                                                                                                                      |
| `TARIFS` (`mock.ts`) / `TarifBien` (`types.ts`)                                         | Grille nuit / week-end / haute saison                 | Données mortes : `store.tarifs` est vide, aucun écran ne les lit. Non réutilisées.                                                                                                                                                                                                                                                                    |
| `tarifs_org`, `tarifs_prestataire` (migration 023)                                      | Tarifs de **missions** en centimes                    | Sans rapport avec le prix des nuits. Non réutilisés.                                                                                                                                                                                                                                                                                                  |
| `evenements-speciaux.ts` (P5)                                                           | Événements (Festival de Cannes…), bornes **incluses** | Source possible d'une règle de période en T4.                                                                                                                                                                                                                                                                                                         |

**Conventions reprises** : montants de nuit en euros entiers (comme `baseNuit`, `variation`),
dates `AAAA-MM-JJ` sans fuseau, calcul de dates à midi UTC (`decalerJour`, `ecartJours`,
`estJourValide` de `poignees-periode.ts`, déjà à l'épreuve du changement d'heure), une
réservation occupe les nuits `[arrivée, départ[`.

**Différences assumées avec `prixDuJour`** (le moteur ne le copie pas) : une seule règle de période
s'applique (pas de somme), `biens` est respecté, la fin d'une règle est incluse, un prix fixe est
possible. La passerelle `regleDepuisRegleTarif` convertit une règle existante (fin exclue → incluse).

## 2. Règles choisies par défaut (à confirmer par Yannick)

Elles sont aussi écrites en tête de `moteur-tarifs.ts`.

| Sujet                                | Règle                                                                                                                                                                         |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ordre                                | tarif standard → majoration de jour → règle de période → ajustement ponctuel → promotion.                                                                                     |
| Unités                               | euros entiers par nuit (comme `baseNuit`) ; dates `AAAA-MM-JJ`, calcul à midi UTC ; la nuit du 12 est celle qui commence le soir du 12.                                       |
| Arrondi                              | à l'euro le plus proche, demi vers le haut, **à chaque étape** ; plancher 1 €. 198 € à −10 % → 178 €.                                                                         |
| Règles de période qui se chevauchent | une seule s'applique. Priorité : ciblée sur le logement avant « tous », puis la plus courte, puis la plus tardive, puis l'identifiant le plus grand.                          |
| Pourcentage d'une règle de période   | part du tarif **standard** (la majoration de jour ne s'ajoute pas) ; option `base: "apres_majoration"` pour partir du prix majoré. Un prix fixe remplace tout ce qui précède. |
| Séjour minimum de période            | remplace le standard (plus haut ou plus bas). Une règle sans séjour minimum garde le standard.                                                                                |
| Ajustement ponctuel                  | un seul par nuit (le plus court, puis le plus tardif, puis l'identifiant), jamais cumulé ; part du prix après les étapes 1 à 3.                                               |
| Promotions                           | pas de cumul : seule la plus forte remise s'applique ; égalité → ordre `ORDRE_PROMOTIONS` puis identifiant. Les autres sont listées dans `promotionsEcartees`.                |
| Créneau vacant / nuit isolée         | nuits libres consécutives (1 à 3 / exactement 1) encadrées à gauche et à droite par une réservation ; les blocages ne comptent pas.                                           |
| Délais                               | jours calendaires entre aujourd'hui et l'arrivée ; « moins de 48 h » = arrivée aujourd'hui ou demain ; nuit passée : aucune promo de délai.                                   |
| Séjour minimum d'un séjour           | celui de la nuit d'arrivée.                                                                                                                                                   |
| Sans tarif standard                  | prix `null` ; seul un prix fixe de période donne un prix ; séjour minimum toujours calculé.                                                                                   |
| Valeurs invalides                    | `verifierConfiguration` liste les messages ; `calculerNuits` / `calculerSejour` lèvent `ErreurTarifs`.                                                                        |

## 3. T2 : paramétrage de l'annonce (premier écran branché sur le moteur)

Onglet Tarifs : barre « Paramétrage de l'annonce » (maquette Yannick, vidéo 2, 01:41 à 02:57). On coche un
ou plusieurs logements, puis : séjour minimum (nuits), tarif standard (€), tarifs spéciaux (jours de la semaine

- pourcentage). Chaque champ s'enregistre seul, sans bouton « Appliquer ».

* **Logique** : `src/lib/parametrage-annonce.ts`. Elle réutilise les types et la validation du moteur
  (`ParametrageAnnonce`, `verifierConfiguration`, `appliquerPourcentage`, `jourSemaineDe`) ; rien n'est recopié.
* **Stockage** : tarif standard = `biens.base_nuit` (inchangé) ; séjour minimum = `biens.sejour_minimum`,
  majorations = `biens.majorations_jour` (jsonb, ex. `{"samedi":20,"dimanche":20}`), migration
  `031-parametrage-annonce.sql` (deux colonnes nullables, additive). Sans la 031, la lecture ne renvoie rien et
  seul le tarif standard est enregistrable (message clair pour le reste).
* **Serveur** : `src/data/parametrage-annonce-serveur.ts`. Droit « Modifier les finances », tous les logements
  doivent appartenir au compte sinon rien n'est écrit (une seule requête).
* **Affichage des prix** (état de T2, remplacé en T3, voir § 4) : la grille utilisait encore `prixDuJour`. Une nuit sans règle reçoit la majoration de son
  jour (150 € → 180 € le samedi à +20 %, arrondi du moteur) ; une nuit couverte par une règle existante garde le
  prix de la règle (le % d'une règle part du standard, comme dans le moteur).

Choix par défaut (à confirmer par Yannick) : un seul pourcentage pour tous les jours allumés (comme la maquette) ;
+20 % proposé (valeur de l'écran, il dit « 10 % » à l'oral) ; le bouton ± permet une réduction ; 0 % retire la
majoration ; plusieurs logements aux valeurs différentes : champ « Mixte », une saisie s'applique à tous ;
tarif standard de 1 à 100 000 € ; séjour minimum de 1 à 365 nuits.

Pas encore fait : le séjour minimum n'est pas imposé dans le formulaire de réservation ni envoyé aux plateformes ;
pas de « Recommandation Price Lab ».

## 4. T3 : ajustement ponctuel des prix et affichage de l'onglet Tarifs par le moteur

- **Usage** : dans l'onglet Tarifs, un clic sélectionne une nuit, Maj + clic étend la sélection (rectangle, plusieurs
  logements possibles). Le réglage « Ajuster les prix [−][10][%] Appliquer » (en haut, ou dans la barre sombre en bas)
  change aussitôt le prix des nuits choisies (198 € devient 178 € à −10 %). « Retirer l'ajustement » le supprime,
  « Règle tarifaire » ouvre l'ancien formulaire (un seul logement sélectionné). Le clic sur une case n'ouvre plus
  « Créer une règle de tarification ».
- **Stockage** : migration `032-ajustements-tarif.sql` : table `public.ajustements_tarif` (une ligne par logement et
  par nuit, `pourcentage` de −100 exclu à +1 000, 0 interdit). Retour arrière : `db/rollback/032-ajustements-tarif.down.sql`.
  La table `regles` n'a pas de colonne pour un ajustement d'une seule nuit ; c'est pourquoi la 032 était nécessaire.
- **Moteur** : l'ajustement est une étape `ajustement` du moteur T1 (après la règle de période, avant la promotion),
  donc il s'applique au prix déjà réglé. Un nouvel ajustement remplace l'ancien sur la même nuit (pas d'empilement).
- **Affichage** : `src/lib/tarifs-affichage.ts` (`prixOngletTarifs`) remplace `prixDuJour` et `prixAvecMajoration` dans la grille.
  Trois défauts disparaissent : une règle réservée à un logement ne s'applique plus à tous ; deux règles qui se
  chevauchent ne s'additionnent plus (une seule règle s'applique : celle du logement, puis la plus courte, puis la
  plus récente) ; l'arrondi est celui du moteur (25 € à −34 % donne 17 €). Les prix affichés **changent donc** là
  où des règles se chevauchent (relevé sur la base locale : `/workspace/hublify-t3/releve-prix-local.txt`, hors dépôt).
- **Serveur** : `src/data/ajustements-tarif-serveur.ts`, droit « Modifier les finances » ; tous les logements doivent
  appartenir au compte, sinon rien n'est écrit (une seule requête). Lecture : nuits des 400 derniers jours et à venir.
- **Trait rouge** : les événements spéciaux (trait sous la ligne et marque dans l'en-tête) s'affichent aussi en vues 3 et 5 jours.

Choix par défaut (à confirmer par Yannick) : −10 % proposé ; un ajustement remplace le précédent ; sélection en
rectangle en ordre d'affichage des logements ; un clic sur la seule case sélectionnée la désélectionne ; au plus
366 nuits et 200 logements par envoi ; le message dit « du 13 mai au 15 mai » (jour de départ, comme la maquette) ;
« Hausse » pour un pourcentage positif.

- **Vue Mois (écarts lot 2)** : grille de la maquette, un mois en colonnes × tous les logements en lignes (filtre
  « Voir les tarifs de : » conservé). La sélection (clic puis Maj + clic) forme un rectangle sur plusieurs logements ;
  l'ajustement ponctuel, la règle tarifaire et « Bloquer » s'appliquent à tous les logements sélectionnés. Les cases
  y sont resserrées (prix, majoration, ajustement, pastille sans libellé).

Pas encore fait (T3) : Price Lab.

## 5. T4 : règle tarifaire de période

- **Usage** : panneau latéral « Règle tarifaire » (maquette Yannick, vidéo 2, 04:45 à 05:23) : « Partir d'une règle
  enregistrée », logements, première nuit et départ (non inclus), mode « Prix fixe » (€ par nuit) ou « Ajustement »
  (+/− % ou +/− € par nuit, bouton « € / % » ; écarts lot 2), séjour minimum de la période, « Reporter en 2027 », couleur, nom, « Appliquer · N nuitées ».
  Il s'ouvre depuis le bouton « Règle tarifaire » de l'onglet Tarifs (barre d'outils), depuis la barre sombre de
  sélection T3 (prérempli avec les nuits et les logements sélectionnés) et depuis Outils › Événements spéciaux
  (prérempli avec le nom et les dates de l'événement, et ses logements). Droit « Modifier les finances » requis.
- **Stockage** : migration `033-regles-periode.sql`, quatre colonnes nullables sur `public.regles` : `modif`
  (majoration / réduction / fixe), `prix_fixe` (1 à 100 000), `sejour_minimum` (1 à 365), `couleur` (#rrggbb).
  Additive et idempotente ; retour arrière : `db/rollback/033-regles-periode.down.sql`. Tant qu'elle n'est pas appliquée,
  le code ne lit ni n'écrit ces colonnes (`src/data/regles-periode-serveur.ts`, `CHAMPS_MIGRES` de `metier.ts`) et la règle
  s'enregistre comme avant, sans prix fixe.
- **Logique** : `src/lib/regle-periode.ts` (validation, construction des lignes, report d'un an, préremplissages). Le prix
  reste celui du moteur T1 (`regleDepuisRegleTarif` lit désormais `modif`, `prixFixe`, `sejourMinimum`).
- **Ajustement en € (écarts lot 2)** : migration `036-regles-montant.sql` (empreinte `f944f6d5c2c4f440`) : colonne
  `montant` (entier non nul de −100 000 à 100 000) et valeur `modif = 'montant'`. Prix = tarif standard + montant,
  plancher 1 € ; pastille « +30 € ». Retour arrière : `db/rollback/036-regles-montant.down.sql` (les règles en € perdent
  leur ajustement). Tant que 036 n'est pas appliquée, le bouton « € » affiche « L'ajustement en euros sera disponible
  après la mise à jour de la base. » et le % fonctionne comme avant.
- **« Gérer les ensembles de règles »** : « Ajouter une règle » ouvre ce panneau ; l'ancien formulaire
  `CreateRegleDialog` (« Créer une règle de tarification ») est supprimé.
- **Affichage** : la pastille de la règle dans la grille est teintée de la couleur choisie.
- **Barre de sélection T3** : « Règle tarifaire » ouvre le panneau (plusieurs logements possibles) ; « Bloquer » réutilise
  la fenêtre « Bloquer des dates » (P2), préremplie avec tous les logements sélectionnés (liste à cocher, compteur
  N/total) ; un blocage est créé par logement, l'un après l'autre ; en cas d'échec partiel, les logements bloqués sont
  annoncés et retirés de la liste, les autres restent à corriger.

Choix par défaut (à confirmer par Yannick) : plusieurs logements cochés donnent une règle par logement (la colonne `biens`
ne contient que « tous » ou un logement), tous cochés une seule règle « tous » ; séjour minimum « Comme le logement » par
défaut ; +20 % proposé ; « Reporter en 2027 » décale les dates d'un an (29 février → 28) ; depuis un événement, le départ
est le lendemain du dernier jour ; sans ensemble de règles, un ensemble « Règles de période » est créé ; « Sauvegarder la
modification » modifie la règle choisie, décoché une nouvelle règle est créée à partir d'elle.

Pas encore fait : Price Lab ; envoi aux plateformes. L'ajustement ponctuel (T3) reste en %.

## 6. T5 : promotions automatiques

- **Usage** : onglet Tarifs, bouton « Règle automatique de promotion » (maquette Yannick, vidéo 2, 02:57 à 04:34). La
  fenêtre propose : appartements concernés (« Tous les logements » par défaut), condition de déclenchement (créneau
  vacant, nuit isolée, réservation anticipée, très anticipée, dernière minute, moins de 48h, durée du séjour), le
  paramètre de la condition, la réduction en %. « Ajouter la règle » l'ajoute à « Règles définies » (supprimable),
  « Appliquer » enregistre la liste entière, « Annuler » ne change rien.
- **Calcul** : étape 5 du moteur T1, inchangée : après le tarif standard, la majoration du jour, la règle de période et
  l'ajustement ponctuel ; pas de cumul, seule la plus forte remise s'applique (les autres sont dans
  `promotionsEcartees`). Créneau vacant et nuit isolée lisent les réservations non annulées du logement (les blocages
  ne comptent pas).
- **Affichage** : la grille de l'onglet Tarifs montre le prix remisé, l'ancien prix barré et une pastille rouge
  « Nuit isolée −20 % ». Chaque case est chiffrée comme l'arrivée d'un séjour d'une nuit (`calculerNuits`) : la
  promotion « Durée du séjour » ne s'y voit donc jamais ; elle ne joue que dans `calculerSejour`.
- **Stockage** : migration `034-promotions-auto.sql` : table `public.promotions_auto` (une ligne par règle ; `type`,
  `pourcentage` de −99 à −1, `biens` text[] ou NULL = tous, `parametre`, `actif`). Retour arrière :
  `db/rollback/034-promotions-auto.down.sql`. Sans la 034 : lecture vide, « Appliquer » désactivé.
- **Code** : logique `src/lib/promotions-auto.ts` ; serveur `src/data/promotions-auto-serveur.ts` (droit « Modifier les
  finances », tous les logements visés doivent appartenir au compte, écriture atomique) ; magasin
  `src/data/promotions-auto-client.ts` ; fenêtre `src/components/tarifs/ReglePromotionDialog.tsx` ; affichage
  `prixOngletTarifs` (champ `promotion`).

Choix par défaut (à confirmer par Yannick) : réduction seulement (la maquette écrit « − réduction · + majoration », le
moteur n'accepte que des remises) ; −10 % proposé ; créneau vacant 1 à 3 nuits ; dernière minute 7 jours ; anticipée
30 jours ; très anticipée 90 jours ; durée du séjour 7 nuits ; « moins de 48h » = arrivée aujourd'hui ou demain ; au
plus 50 règles ; « tous les logements » cochés = la règle suit aussi les logements ajoutés plus tard.

Mis à jour par le lot 1 des écarts (voir section 7) : majorations, paramètre dans la phrase, pause, indicateur de
durée, application dans le formulaire de réservation.

## 6 bis. Écarts maquette, lot 1 : réservation et promotions

- **Majorations** : une règle automatique peut être une réduction (−1 à −99 %) ou une majoration (+1 à +100 %),
  bouton −/+ de la fenêtre (« − réduction · + majoration », comme la maquette). Une seule règle s'applique : la plus
  forte réduction déclenchée, sinon la plus forte majoration. Demande la migration
  `035-promotions-majoration.sql` (contrainte `promotions_auto_pourcentage_signe`, −99 à +100 sauf 0 ; retour arrière
  `db/rollback/035-promotions-majoration.down.sql`, qui supprime les majorations). Sans la 035, le serveur refuse une
  liste contenant une majoration (`migration_absente`), les réductions restent enregistrables.
- **Phrase** : le paramètre est un champ dans la phrase (« Pour les séjours de [7] nuits ou plus… »,
  `partiesCondition`).
- **Pause** : chaque règle définie a un bouton « Mettre en pause » / « Réactiver » (colonne `actif`, déjà créée par
  la 034) ; une règle en pause est conservée, grisée, et ne s'applique plus.
- **Durée du séjour dans la grille** : elle ne change pas le prix d'une case (une nuit seule n'est pas un séjour) ;
  la ligne du logement porte « Séjours de 7 nuits ou plus : −10 % » (vue jours, et en-tête de la vue mois).
- **Formulaire de réservation** : `src/lib/devis-reservation.ts` chiffre le séjour avec `calculerSejour` (toutes les
  étapes du moteur, promotions comprises), affiche « Tarif Hublify : 630 € pour 7 nuits », la promotion appliquée,
  et préremplit « Prix / nuit » (moyenne au centime) tant que le gestionnaire ne l'a pas modifié (« Reprendre le
  tarif Hublify » sinon). Le séjour minimum de la nuit d'arrivée (logement, ou règle de période) est imposé :
  message « Ce logement demande un séjour minimum de 3 nuits pour une arrivée le 01/05/2031 : ce séjour en compte 2. »
- **Serveur** : `src/data/sejour-minimum-serveur.ts`, appelé par `insererEntite` : une NOUVELLE réservation
  saisonnière directe sous le séjour minimum est refusée (`invalide`) ; une ligne déjà enregistrée ne l'est jamais.

Choix par défaut (à confirmer par Yannick) : séjour minimum imposé aux « Location saisonnière » en direct (Canal
Direct, Autre) ; Airbnb et Booking.com seulement avertis (la plateforme a déjà accepté la réservation) ; baux non
concernés ; une modification n'est contrôlée que si les dates ou le logement changent ; le prix reste modifiable à la
main ; réductions avant majorations.

## 7. Ce qui n'est pas branché

- Le séjour minimum, les prix et les promotions ne sont pas envoyés aux plateformes (aucune synchronisation
  Airbnb / Booking / iCal / channel manager dans le dépôt).
