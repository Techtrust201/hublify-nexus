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
| `DashboardDialogs.tsx` : `CreateRegleDialog`                                            | Création d'une règle                                  | Type (`TypeRegle`), dates, logement, mode `TypeModifTarif` = `majoration` / `reduction` / `fixe`, valeur. **Le mode « Prix fixe » n'est pas enregistré** : la règle créée porte `variation: 0` et le prix saisi est perdu. Aucun séjour minimum. Si début = fin (valeur par défaut), `nuits` vaut 1 mais `prixDuJour` ne la voit jamais (fin exclue). |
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
* **Affichage des prix** : la grille utilise encore `prixDuJour`. Une nuit sans règle reçoit la majoration de son
  jour (150 € → 180 € le samedi à +20 %, arrondi du moteur) ; une nuit couverte par une règle existante garde le
  prix de la règle (le % d'une règle part du standard, comme dans le moteur).

Choix par défaut (à confirmer par Yannick) : un seul pourcentage pour tous les jours allumés (comme la maquette) ;
+20 % proposé (valeur de l'écran, il dit « 10 % » à l'oral) ; le bouton ± permet une réduction ; 0 % retire la
majoration ; plusieurs logements aux valeurs différentes : champ « Mixte », une saisie s'applique à tous ;
tarif standard de 1 à 100 000 € ; séjour minimum de 1 à 365 nuits.

Pas encore fait : le séjour minimum n'est pas imposé dans le formulaire de réservation ni envoyé aux plateformes ;
pas de « Recommandation Price Lab » ; en vue Mois, seul le logement affiché se coche.

## 4. Ce qui n'est pas branché

- L'onglet Tarifs (`PlanningGrid`) utilise toujours `prixDuJour` (T2 y ajoute seulement la majoration du jour). Il n'a **pas** été rebranché sur le moteur :
  le faire changerait l'affichage (règles cumulées par addition, `biens` ignoré, fin exclue, et 1 002 cas
  sur 600 000 testés où l'ancien arrondi se trompe d'un euro, par ex. 25 € à −34 %). T3 et T4 feront
  le changement en même temps que leurs écrans.
- T2 a ajouté deux colonnes (031) ; T3 à T5 décideront du stockage (le `payload` JSON de `public.regles`
  accepte déjà `prixFixe`, `modif` et `sejourMinimum`).
- Les événements spéciaux (P5) ne créent pas encore de règle de période (T4).
