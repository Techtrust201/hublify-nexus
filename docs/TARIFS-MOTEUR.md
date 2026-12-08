# Moteur de calcul des tarifs (T1)

Chantier « tarifs » de Yannick (plan Hublify, étape T1). Un seul module pur,
`src/lib/moteur-tarifs.ts`, donne le prix et le séjour minimum de chaque nuit d'un logement.
Les écrans T2 (paramétrage de l'annonce), T3 (ajustement ponctuel), T4 (règle de période) et T5
(promotions) viendront se brancher dessus. Cette étape ne contient aucun écran.

## 1. Exploration : ce qui calcule ou affiche déjà un prix (état de main, fe0bc4e)

| Où | Quoi | Ce que ça fait |
| --- | --- | --- |
| `src/data/planning-mo1.ts` : `prixDuJour(bien, jour, ensembles, regles)` | Seul calcul de prix de nuit de l'appli | `Math.round(baseNuit × (1 + Σ variations / 100))`. Somme les variations de TOUTES les règles dont l'ensemble est actif et où `debut <= jour < fin` (fin exclue). **Ignore `regle.biens`** : une règle créée pour un logement s'affiche sur tous. Renvoie aussi la première règle active (emoji + pourcentage affichés). |
| `PlanningGrid.tsx` (onglet « Tarifs », vues mois et jours, deux appels à `prixDuJour`) | Affichage | Prix en gras, ancien prix barré si variation ≠ 0, pastille de la règle. Un clic sur une case ouvre `CreateRegleDialog` (T3 remplacera ce clic). |
| `DashboardDialogs.tsx` : `CreateRegleDialog` | Création d'une règle | Type (`TypeRegle`), dates, logement, mode `TypeModifTarif` = `majoration` / `reduction` / `fixe`, valeur. **Le mode « Prix fixe » n'est pas enregistré** : la règle créée porte `variation: 0` et le prix saisi est perdu. Aucun séjour minimum. Si début = fin (valeur par défaut), `nuits` vaut 1 mais `prixDuJour` ne la voit jamais (fin exclue). |
| Types `RegleTarif`, `EnsembleRegles`, `TypeRegle`, `TypeModifTarif` (`planning-mo1.ts`) | Règles existantes | `variation` en % (signée), `biens: "tous" | idLogement`, `debut`/`fin` (fin exclue : « Week-end mars » 06→08 = 2 nuits). Enregistrées dans `public.regles` / `public.ensembles` (colonne `payload jsonb`, donc aucun champ à migrer pour en ajouter). |
| `REGLES_MO1`, `ENSEMBLES_MO1`, `BIENS_MO1` | Données de démo (maquette MO1) | Week-end mars +25 %, Week-end prolongé +30 %, Haute saison été +40 %, Basse saison hiver −20 %, Festival Jazz +50 % ; bases 120 / 180 / 95 / 75 €. |
| `BienSession.baseNuit` (`etat-session.ts`), colonne `base_nuit` (`metier.ts`) | Prix de base d'un logement | Entier en **euros**. C'est le futur « tarif standard ». |
| `FormulaireReservation.tsx`, `outils.debuter.tsx`, `DossierPortail.tsx` | Usages de `baseNuit` | Pré-remplissage du prix de nuit d'une réservation, loyer indicatif. Non touchés. |
| `TARIFS` (`mock.ts`) / `TarifBien` (`types.ts`) | Grille nuit / week-end / haute saison | Données mortes : `store.tarifs` est vide, aucun écran ne les lit. Non réutilisées. |
| `tarifs_org`, `tarifs_prestataire` (migration 023) | Tarifs de **missions** en centimes | Sans rapport avec le prix des nuits. Non réutilisés. |
| `evenements-speciaux.ts` (P5) | Événements (Festival de Cannes…), bornes **incluses** | Source possible d'une règle de période en T4. |

**Conventions reprises** : montants de nuit en euros entiers (comme `baseNuit`, `variation`),
dates `AAAA-MM-JJ` sans fuseau, calcul de dates à midi UTC (`decalerJour`, `ecartJours`,
`estJourValide` de `poignees-periode.ts`, déjà à l'épreuve du changement d'heure), une
réservation occupe les nuits `[arrivée, départ[`.

**Différences assumées avec `prixDuJour`** (le moteur ne le copie pas) : une seule règle de période
s'applique (pas de somme), `biens` est respecté, la fin d'une règle est incluse, un prix fixe est
possible. La passerelle `regleDepuisRegleTarif` convertit une règle existante (fin exclue → incluse).
