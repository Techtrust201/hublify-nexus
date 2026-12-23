import { useCompteEntreprise } from "@/data/compte-gestionnaire";
import { useSession } from "@/data/session";
import { certification, estSocieteInitial } from "@/lib/mon-compte";
import { cn } from "@/lib/utils";

const CARTE = "rounded-2xl border border-[#e3e6ef] bg-white px-[22px] py-5";
const H3 = "m-0 text-[17px] font-bold text-[#151a33]";

type Niveau = {
  nom: string;
  seuil: number;
  couleur: string;
  anneau: string;
};

const NIVEAUX: readonly Niveau[] = [
  { nom: "Bronze", seuil: 0, couleur: "#a86b3c", anneau: "rgba(168, 107, 60, 0.22)" },
  { nom: "Argent", seuil: 500, couleur: "#7f8aa3", anneau: "rgba(127, 138, 163, 0.22)" },
  { nom: "Or", seuil: 1500, couleur: "#c99a1c", anneau: "rgba(201, 154, 28, 0.22)" },
  { nom: "Platine", seuil: 3500, couleur: "#002fa7", anneau: "rgba(0, 47, 167, 0.22)" },
  { nom: "Diamant", seuil: 7000, couleur: "#2b9bd1", anneau: "rgba(43, 155, 209, 0.22)" },
];

const ACTIONS_POINTS: readonly [string, number, string?][] = [
  ["Parrainage d’un utilisateur inscrit", 20],
  ["Filleul abonné à un forfait", 150],
  ["Filleul toujours abonné après 3 mois", 100],
  ["Mois d’ancienneté (abonnement actif)", 10],
  ["Première réservation", 20],
  ["Première signature électronique", 20],
  ["Première mise en location", 30],
  ["Utilisation régulière de la plateforme", 10, "par mois, plafonné"],
  ["Profil complété", 20],
  ["Nouvelle fonctionnalité activée", 15],
];

const BONUS_ANCIENNETE: readonly [number, number, string][] = [
  [6, 100, "6 mois"],
  [12, 250, "1 an"],
  [24, 500, "2 ans"],
  [36, 750, "3 ans"],
  [60, 1500, "5 ans"],
];

function boutiqueRecompenses(pro: boolean): readonly [string, string, number, string][] {
  return [
    ["m1", "1 mois d’abonnement offert", 1500, "Crédité sur votre prochaine échéance"],
    ["m50", "−50 % sur un mois d’abonnement", 800, "Appliqué sur la prochaine facture"],
    [
      "prem",
      "3 mois d’option premium",
      1000,
      pro
        ? "Price Lab avancé et rapports propriétaires"
        : "Price Lab avancé et statistiques détaillées",
    ],
    [
      "sto",
      "1 mois de stockage supplémentaire",
      500,
      pro ? "+50 Go pour vos documents" : "+10 Go pour vos documents",
    ],
    [
      "sig",
      pro ? "Pack de 25 signatures électroniques" : "Pack de 5 signatures électroniques",
      600,
      "Baux, mandats, états des lieux",
    ],
    ["ann", "Mise en avant d’une annonce", 400, "7 jours en tête des résultats partenaires"],
    ["beta", "Accès anticipé aux nouveautés", 1000, "Testez les fonctionnalités avant leur sortie"],
    ["sup", "Assistance prioritaire · 3 mois", 1200, "Réponse sous 2 h ouvrées"],
  ];
}

const AVANTAGES_NIVEAU: readonly [string, readonly string[]][] = [
  ["Bronze", ["Boutique de récompenses", "Points sur toutes les actions"]],
  ["Argent", ["Tous les avantages Bronze", "−5 % sur les packs de signatures"]],
  [
    "Or",
    ["Tous les avantages Argent", "1 mise en avant d’annonce offerte par an", "Webinaires experts"],
  ],
  ["Platine", ["Tous les avantages Or", "Accès aux fonctionnalités bêta", "Interlocuteur dédié"]],
  [
    "Diamant",
    [
      "Tous les avantages Platine",
      "Support prioritaire",
      "Réductions exclusives",
      "Invitations aux événements Hücasa",
    ],
  ],
];

const REGLES_PROGRAMME: readonly string[] = [
  "Un utilisateur ne peut être parrainé qu’une seule fois.",
  "Les points de parrainage sont attribués uniquement après le paiement du filleul.",
  "L’ancienneté n’est comptée que pendant les périodes d’abonnement payé et actif.",
  "Les points d’utilisation sont plafonnés chaque mois.",
  "Les points ne sont ni transférables ni convertibles en argent.",
  "Les récompenses ne sont pas cumulables avec toutes les promotions en cours.",
  "Le programme est ouvert aux professionnels comme aux particuliers, avec des récompenses adaptées.",
];

export function OngletFidelite() {
  const { compte } = useCompteEntreprise();
  const session = useSession();

  const nbLogements = session.biens.length;
  const nbReservations = session.reservationsDossier.length;
  const estSociete = estSocieteInitial(compte.estSociete, compte.raisonSociale, compte.siret);
  const pro = certification({
    prenom: "",
    nom: "",
    telephone: "",
    recto: false,
    verso: false,
    estSociete,
    raisonSociale: compte.raisonSociale,
    siret: compte.siret,
    detenteurCarteT: compte.detenteurCarteT,
    numeroAgrement: compte.numeroAgrement,
  }).pro;

  const moisAnciennete = 0;
  const pointsCumules = (nbLogements >= 1 ? 30 : 0) + (nbReservations >= 1 ? 20 : 0);
  const pointsDisponibles = pointsCumules;

  const niveauActuel: Niveau =
    [...NIVEAUX].reverse().find((n) => pointsCumules >= n.seuil) ?? NIVEAUX[0]!;
  const indexNiveau = NIVEAUX.indexOf(niveauActuel);
  const niveauSuivant = NIVEAUX[indexNiveau + 1];
  const pourcentage = niveauSuivant
    ? Math.round(
        ((indexNiveau +
          (pointsCumules - niveauActuel.seuil) / (niveauSuivant.seuil - niveauActuel.seuil)) /
          (NIVEAUX.length - 1)) *
          100,
      )
    : 100;
  const prochainBonus = BONUS_ANCIENNETE.find(([m]) => moisAnciennete < m);

  const badges: readonly [string, string, boolean][] = [
    ["🏠", "Premier logement", nbLogements >= 1],
    ["🏢", "10 logements", nbLogements >= 10],
    ["📅", "100 réservations", nbReservations >= 100],
    ["🤝", "Premier filleul converti", false],
    ["🌟", "5 filleuls", false],
    ["🎂", "1 an sur Hücasa", moisAnciennete >= 12],
    ["🏆", "3 ans sur Hücasa", moisAnciennete >= 36],
    ["📋", "100 états des lieux", false],
  ];

  const historique: { libelle: string; points: number }[] = [];
  if (nbLogements >= 1) historique.push({ libelle: "Première mise en location", points: 30 });
  if (nbReservations >= 1) historique.push({ libelle: "Première réservation", points: 20 });

  return (
    <>
      <section
        className={cn(
          CARTE,
          "grid grid-cols-1 gap-[18px] bg-gradient-to-br from-white to-[#f6f8fe] lg:grid-cols-[1.1fr_1.4fr]",
        )}
        aria-label="Synthèse fidélité"
      >
        <div className="flex items-center gap-3.5">
          <span
            className="grid size-16 flex-none place-items-center rounded-full text-[26px] font-extrabold text-white"
            style={{
              backgroundColor: niveauActuel.couleur,
              boxShadow: `0 0 0 5px ${niveauActuel.anneau}`,
            }}
            aria-hidden
          >
            {niveauActuel.nom[0]}
          </span>
          <div>
            <small className="block text-xs text-[#646a8a]">Votre niveau</small>
            <b className="block text-2xl font-extrabold" style={{ color: niveauActuel.couleur }}>
              {niveauActuel.nom}
            </b>
            <span className="text-xs text-[#646a8a]">Nouveau membre · {moisAnciennete} mois</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-[#e3e6ef] bg-white px-3.5 py-3">
            <small className="block text-xs text-[#646a8a]">Points cumulés</small>
            <b className="block text-[26px] font-extrabold leading-[1.2] text-[#151a33]">
              {pointsCumules.toLocaleString("fr-FR")}
            </b>
            <span className="text-xs text-[#646a8a]">déterminent votre niveau</span>
          </div>
          <div className="rounded-xl border border-[#b9c8ef] bg-[#f2f5fe] px-3.5 py-3">
            <small className="block text-xs text-[#646a8a]">Points disponibles</small>
            <b className="block text-[26px] font-extrabold leading-[1.2] text-[#002fa7]">
              {pointsDisponibles.toLocaleString("fr-FR")}
            </b>
            <span className="text-xs text-[#646a8a]">à utiliser dans la boutique</span>
          </div>
        </div>

        <div className="lg:col-span-2">
          <div className="h-2.5 overflow-hidden rounded-md bg-[#e3e9f7]">
            <i
              className="block h-full rounded-md"
              style={{ width: `${pourcentage}%`, backgroundColor: niveauActuel.couleur }}
            />
          </div>
          <div className="mt-1 flex justify-between">
            {NIVEAUX.map((niv, idx) => (
              <span
                key={niv.nom}
                className={cn(
                  "w-[60px] text-center text-[11px] text-[#646a8a]",
                  idx === 0 && "text-left",
                  idx === NIVEAUX.length - 1 && "text-right",
                  pointsCumules >= niv.seuil && "font-semibold text-[#151a33]",
                )}
              >
                {niv.nom}
                <small className="block text-[10px]">{niv.seuil.toLocaleString("fr-FR")}</small>
              </span>
            ))}
          </div>
          <p className="mt-1.5 text-[13px] text-[#646a8a]">
            {niveauSuivant ? (
              <>
                Plus que{" "}
                <b className="text-[#151a33]">
                  {(niveauSuivant.seuil - pointsCumules).toLocaleString("fr-FR")} points
                </b>{" "}
                pour atteindre le niveau <b className="text-[#151a33]">{niveauSuivant.nom}</b>.
              </>
            ) : (
              "Vous avez atteint le niveau maximal : merci pour votre fidélité !"
            )}
            {prochainBonus ? (
              <>
                {" "}
                Prochain bonus d’ancienneté :{" "}
                <b className="text-[#151a33]">+{prochainBonus[1]} points</b> à {prochainBonus[2]}.
              </>
            ) : null}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
        <section className={CARTE}>
          <h3 className={H3}>Comment gagner des points</h3>
          <table className="mt-2 w-full border-collapse text-[13px]">
            <tbody>
              {ACTIONS_POINTS.map(([libelle, pts, note]) => (
                <tr key={libelle} className="border-b border-[#e3e6ef] last:border-b-0">
                  <td className="px-1 py-[7px] text-[#151a33]">
                    {libelle}
                    {note ? <small className="text-[#646a8a]"> ({note})</small> : null}
                  </td>
                  <td className="px-1 py-[7px] text-right font-bold text-[#1e7b3a]">+{pts}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <h4 className="mb-2 mt-3.5 text-sm font-bold text-[#151a33]">Bonus d’ancienneté</h4>
          <div className="flex flex-wrap gap-1.5">
            {BONUS_ANCIENNETE.map(([mois, pts, lib]) => {
              const atteint = moisAnciennete >= mois;
              return (
                <span
                  key={lib}
                  className={cn(
                    "rounded-[10px] border border-[#e3e6ef] px-2.5 py-1.5 text-xs text-[#646a8a]",
                    atteint && "border-[#a9d9b9] bg-[#e6f4ea] text-[#1e7b3a]",
                  )}
                >
                  <b className="block text-[#151a33]">{lib}</b>+{pts}
                </span>
              );
            })}
          </div>
        </section>

        <section className={CARTE}>
          <h3 className={H3}>Badges</h3>
          <p className="mb-2.5 mt-0.5 text-[13px] text-[#646a8a]">
            Indépendants des niveaux : ils récompensent des étapes clés.
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {badges.map(([emoji, libelle, obtenu]) => (
              <div
                key={libelle}
                className={cn(
                  "rounded-xl border border-[#e3e6ef] px-1.5 py-2.5 text-center",
                  obtenu ? "border-[#b9c8ef] bg-[#f6f8fe]" : "opacity-55 grayscale",
                )}
              >
                <span className="block text-2xl" aria-hidden>
                  {emoji}
                </span>
                <b className="mt-1 block text-xs text-[#151a33]">{libelle}</b>
                <small className="text-[11px] text-[#646a8a]">
                  {obtenu ? "Obtenu" : "À débloquer"}
                </small>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className={CARTE}>
        <div className="mb-2.5">
          <h3 className={H3}>Boutique de récompenses</h3>
          <p className="mt-1 text-[13px] text-[#646a8a]">
            Échangez vos points disponibles. Récompenses adaptées à votre statut :{" "}
            <b className="text-[#151a33]">{pro ? "Professionnel vérifié" : "Particulier"}</b>.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {boutiqueRecompenses(pro).map(([cle, libelle, cout, detail]) => {
            const disponible = pointsDisponibles >= cout;
            return (
              <div key={cle} className="flex flex-col gap-1 rounded-xl border border-[#e3e6ef] p-3">
                <b className="text-[13px] text-[#151a33]">{libelle}</b>
                <small className="flex-1 text-xs text-[#646a8a]">{detail}</small>
                <div className="mt-1.5 flex items-center justify-between gap-1.5">
                  <em className="text-[13px] font-bold not-italic text-[#002fa7]">
                    {cout.toLocaleString("fr-FR")} pts
                  </em>
                  <button
                    type="button"
                    disabled={!disponible}
                    className={cn(
                      "inline-flex min-h-8 items-center justify-center rounded-[10px] px-2.5 py-1 text-xs font-bold",
                      disponible
                        ? "bg-[#002fa7] text-white hover:bg-[#002382]"
                        : "cursor-not-allowed border border-[#e3e6ef] bg-white text-[#151a33] opacity-55",
                    )}
                  >
                    {disponible
                      ? "Échanger"
                      : `Encore ${(cout - pointsDisponibles).toLocaleString("fr-FR")} pts`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className={CARTE}>
        <h3 className={H3}>Avantages par niveau</h3>
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {AVANTAGES_NIVEAU.map(([nom, avantages], idx) => {
            const niv = NIVEAUX[idx]!;
            const suivant = NIVEAUX[idx + 1];
            const courant = niveauActuel.nom === nom;
            const plage = suivant
              ? `${niv.seuil.toLocaleString("fr-FR")} – ${(suivant.seuil - 1).toLocaleString("fr-FR")} pts`
              : `${niv.seuil.toLocaleString("fr-FR")} pts et +`;
            return (
              <div
                key={nom}
                className="rounded-xl border border-[#e3e6ef] border-t-4 px-3 py-2.5"
                style={{
                  borderTopColor: niv.couleur,
                  boxShadow: courant ? `0 0 0 2px ${niv.couleur}` : undefined,
                }}
              >
                <b className="text-sm font-bold" style={{ color: niv.couleur }}>
                  {nom}
                </b>
                <small className="block text-[11px] text-[#646a8a]">{plage}</small>
                <ul className="mt-2 list-disc pl-4 text-xs text-[#151a33]">
                  {avantages.map((a) => (
                    <li key={a} className="my-0.5">
                      {a}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      <section className={CARTE}>
        <h3 className={H3}>Historique des points</h3>
        {historique.length > 0 ? (
          <div className="mt-2.5 flex flex-col divide-y divide-[#e3e6ef]">
            {historique.map((h) => (
              <div key={h.libelle} className="flex items-center justify-between gap-3 py-2.5">
                <b className="text-sm text-[#151a33]">{h.libelle}</b>
                <span className="rounded-full bg-[#e3e9f8] px-2.5 py-0.5 text-xs font-bold text-[#002fa7]">
                  +{h.points} pts
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-[13px] text-[#646a8a]">
            Aucun point enregistré pour le moment. Vos premières actions apparaîtront ici.
          </p>
        )}
      </section>

      <section className={CARTE}>
        <h3 className={H3}>Règles du programme</h3>
        <ul className="mt-1.5 list-disc pl-[18px] text-[13px] text-[#646a8a]">
          {REGLES_PROGRAMME.map((regle) => (
            <li key={regle} className="my-0.5">
              {regle}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
