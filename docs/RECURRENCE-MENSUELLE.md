# Récurrence mensuelle des missions (écarts lot 6)

Code : `src/lib/assistant-mission.ts` (`RegleRecurrence`, `datesSelonRegle`, `dateDuMois`).
Interface : assistant « Configurer la mission », étape « Prestataire et paiement »,
Récurrence › Fréquence « Personnalisée… » › Unité « mois ».

## Deux façons de choisir le jour

| Mode                                   | Exemple                                  | Champs                                                                    |
| -------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------- |
| `jour` : le N du mois                  | « le 15 de chaque mois »                 | `jourDuMois` (1 à 31)                                                     |
| `rang` : le Ne jour de semaine du mois | « le 2e mardi », « le dernier vendredi » | `rang` (1 à 5, ou -1 = dernier), `jourSemaine` (1 = lundi … 7 = dimanche) |

Sans choix explicite, les valeurs viennent de la date de début : un début le mardi 12 donne
« le 12 » en mode jour et « le 2e mardi » en mode rang (rang = ⌈jour ÷ 7⌉).
L'intervalle « tous les N mois » s'applique aux deux modes. Aucun passage n'est créé avant la
date de début ni après la date « Jusqu'au ».

## Mois où le jour n'existe pas

Cas concernés : le 29, le 30 ou le 31 dans un mois plus court, et le 5e jour de semaine
(un mois n'a que 4 ou 5 mardis). Le réglage `siJourAbsent` décide :

- `dernier` (par défaut) : le passage a lieu le dernier jour qui existe : le 30 avril, le
  28 février (29 une année bissextile), ou le dernier mardi du mois. Une série de ménage ne perd
  donc aucun passage sans le dire.
- `sauter` : pas de passage ce mois-là.

Le choix n'apparaît dans l'assistant que lorsqu'il compte (jour 29 à 31, ou rang 5e). « Le
dernier » n'est jamais absent. Le résumé sous la récurrence le rappelle, par exemple
« le 31 de chaque mois (à défaut, le dernier jour du mois) ».

Le raccourci de la maquette « Chaque mois » reste « le jour de début, chaque mois », avec la
même règle `dernier`.
