# Cadre commun — mesures de l'artefact Claude

Source : https://claude.ai/artifact/9aT84NjPU6k7PSwdSbA5tc  
Relevé par `getComputedStyle` dans le frame de l'artefact (`_f/1796218868-5ac0`), mode clair.  
Les px ci-dessous sont ceux du CSS source (le Chrome de mesure avait un `devicePixelRatio` de 0,984, qui gonflait 1 px à 1,016 px).

## Couleurs

| Jeton | Valeur |
| --- | --- |
| `--brand` | `#1d2fa0` |
| `--brand2` | `#2c45d1` |
| `--red` | `#e2412e` |
| `--ink` | `#151a33` |
| `--mute` | `#646a8a` |
| `--line` | `#e3e6ef` |
| `--soft` | `#eff1f7` |
| fond de page | `#f3f4f8` |
| montagnes | `#c4352b`, `#e2412e` |
| papillon | `#f4c430`, `#d7a312` |

Police : Plus Jakarta Sans, corps 15 px / 1,5.

## Menu

- Colonne 236 px, fond blanc, bordure droite 1 px `#e3e6ef`, padding 22 px 12 px, écart 2 px.
- Logo « HÜblify » : 30 px, graisse 800, bleu, Ü rouge `#e2412e`, centrée, suivi −0,5 px. Le clic ne change pas de page.
- Entrée : hauteur 40 px, padding 8 px 12 px, rayon 10 px, écart icône 12 px, texte 15 px.
  - Inactif : graisse 500, `#151a33`, fond transparent.
  - Survol : fond `#eff1f7`.
  - Actif : fond `#eff1f7`, texte `#1d2fa0`, graisse 700, liseré intérieur 1 px bleu. Le survol d'un actif ne change rien.
- Icônes : svg 20 px, trait 1,8, sans remplissage.
- Titres de groupe (Formations, Team mate, Assistance) : 12 px, graisse 700, `#646a8a`, marge 16 px 12 px 4 px.
- Team mates : pastille 28 px, fond `#eff1f7`, initiales 11 px graisse 700.
- Libellés exacts : Vue générale, Réservations, Gestion, Patrimoine, Messagerie, Analyse, Outils, Se former, Masterclass, Parrainage, Gérer l’équipe, Prise en main Hüblify, Contact 24/24h, Paramètres du compte.

## Bandeau

Fond uni `#1d2fa0`, rayon 18 px, pas d'ombre. Décor svg : `M80 220 210 118 300 168 430 70 560 132V220Z`, `M0 220 150 150 270 202 400 140 560 196V220Z`, `M300 62 392 26 356 92Z`, `M300 62 356 92 346 70Z`.

- Accueil : padding 24 px 30 px 92 px, titre « Bonjour {prénom}, » 44 px graisse 800, date 22 px graisse 700, cloche 40 px à `top 14 / right 54`, avatar 30 px blanc lettre bleue à `top 19 / right 18`.
- Autres pages : padding 26 px 30 px 66 px, date centrée 28 px graisse 700, avatar 34 px à gauche (`left 26 / top 22`), cloche à `right 18`.
- Sans bandeau : Parrainage, Prise en main, Contact 24/24h, Paramètres du compte.
- Date réelle, forme « Mercredi 2 décembre 2026 » (mois en minuscule).

## Encart d'aide

`button`, fond blanc, rayon 16 px, ombre `0 8px 24px rgba(20,30,80,.06)`, padding 20 px 24 px, marge haute −36 px, bordure `#e3e6ef`. Titre 14 px graisse 600 `#151a33` : « Aide, tips de fonctionnement et infos divers ». Corps 14 px `#646a8a`. Lien « Astuce suivante → » 13 px graisse 700 bleu, seulement s'il y a plusieurs astuces.

| Page | Astuces |
| --- | --- |
| Accueil, Messagerie, Parrainage, Prise en main, Contact, Paramètres | aucune |
| Réservations | « Cliquez une ligne pour ouvrir la carte de la réservation ; le stylo à droite de « Détails » permet de la modifier. » · « Les missions check-in, check-out et ménage sont créées automatiquement à chaque réservation : attribuez-les depuis le planning. » · « Une réservation « En attente » est une réservation directe dont aucun paiement n’a encore été reçu. » |
| Gestion | « Ajoutez les diagnostics manquants depuis l’alerte rouge : ils disparaissent dès qu’un document est déposé. » |
| Patrimoine | « La fiche logement affiche les configurations de couchage possibles : l’occupant choisit la sienne au check-in. » |
| Analyse | « Les chiffres sont recalculés en direct à partir des réservations de la simulation. » |
| Outils | « Les prix des upsells sont ceux proposés à l’occupant lors de son check-in dans l’application. » |
| Équipe | « Cliquez un team mate dans le menu de gauche pour voir ses missions à venir. » · « Le rôle propose des droits d’accès par défaut ; vous pouvez les ajuster module par module. » · « Un team mate retiré perd son accès : ses missions à venir repassent en attente d’attribution. » |

Le code de la maquette contient aussi deux astuces « planning » qui ne s'affichent jamais. Elles ne sont pas reprises.

## Bouton « + Nouvelle action »

Fond `#1d2fa0`, texte blanc 15 px graisse 700, hauteur 44 px, padding 10 px 16 px, rayon 10 px. Survol `#2c45d1`.

Le clic ouvre une modale « Nouvelle action » (560 px, rayon 16 px, ombre `0 20px 60px rgba(0,0,0,.3)`, voile `rgba(10,14,35,.45)`), avec Logement, Du, Au, puis :

- Location : Réservation (« Séjour courte durée, à partir du 1 déc.. »), Bail (« Location longue durée pour un locataire. »)
- Disponibilité : Bloquer des dates (« Usage du propriétaire, travaux… »)
- Mission : Ménage, Check-in, Check-out, État des lieux, Inventaire logement, Inventaire mobilier, Autre prestation
- Note et alerte : Note avec alerte (« Une action à planifier, rappelée à la date choisie et partagée avec un team mate. »)

## Réactions relevées

- Menu : chaque entrée `go` change de rubrique. Se former et Masterclass affichent un toast « n’est pas inclus dans cette simulation » et ne naviguent pas. Dans Hublify ces deux pages existent : le menu y va, le toast n'est pas recopié.
- Logo : aucun effet.
- Cloche : panneau « Alertes », vide dans la maquette. Hublify ouvre les notifications réelles du compte.
- Avatar : aucun effet.
- « Astuce suivante » : fait défiler les astuces de la rubrique, sans changer de page.
