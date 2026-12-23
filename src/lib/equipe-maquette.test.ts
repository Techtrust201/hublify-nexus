import { describe, expect, it } from "vitest";
import { ACCES_RESTREINT } from "@/auth/permissions";
import type { MembreEquipe } from "@/data/messagerie-mo1";
import {
  badgeStatut,
  chiffresEquipe,
  droitModifiable,
  droitsApresBascule,
  droitsApresBasculeModule,
  moduleActif,
  moduleModifiable,
  MODULES_DROITS_EQUIPE,
  estAssigneeA,
  estNonAssignee,
  logementsDuMembre,
  membreEditeAJour,
  memesDroits,
  missionsDuMembre,
  sousTitreEquipe,
} from "@/lib/equipe-maquette";

function membre(partiel: Partial<MembreEquipe> & { id: string }): MembreEquipe {
  return {
    prenom: "Léa",
    nom: "Rossi",
    initiales: "LR",
    statut: "actif",
    role: "Gestionnaire",
    affectation: "",
    droits: [],
    email: "lea.rossi@redris.fr",
    ...partiel,
  };
}

const LEA = membre({ id: "lea", droits: ["voir-biens", "messagerie"] });
const KARIM = membre({
  id: "karim",
  prenom: "Karim",
  nom: "Benali",
  email: "karim.benali@redris.fr",
  role: "Prestataire",
  droits: ["mod-missions"],
});
const ADMIN = membre({
  id: "yr",
  prenom: "Yannick",
  nom: "Ratti",
  role: "Super-administrateur",
  protege: true,
  email: "y@redris.fr",
});

describe("estAssigneeA", () => {
  it("reconnaît l'e-mail ou le nom complet, sans casse ni accents", () => {
    expect(estAssigneeA("LEA.ROSSI@redris.fr ", LEA)).toBe(true);
    expect(estAssigneeA("lea  rossi", LEA)).toBe(true);
    expect(estAssigneeA("Léa", LEA)).toBe(false);
    expect(estAssigneeA("", LEA)).toBe(false);
  });
});

describe("missions et chiffres", () => {
  const missions = [
    { date: "2026-12-10", assigne: "lea.rossi@redris.fr", statut: "a_faire" },
    { date: "2026-12-04", assigne: "Léa Rossi", statut: "en_cours" },
    { date: "2026-11-02", assigne: "Léa Rossi", statut: "terminee" },
    { date: "2026-12-20", assigne: "Léa Rossi", statut: "terminee" },
    { date: "2026-12-05", assigne: "", statut: "a_faire" },
    { date: "2026-11-05", assigne: "", statut: "a_faire" },
    { date: "2026-12-06", assigne: "Plomberie Dupont", statut: "a_faire" },
    { date: "2026-12-07", assigne: "Non assigné", statut: "a_faire" },
    { date: "2026-12-08", assigne: " non  assigné ", statut: "a_faire" },
    { date: "2026-11-08", assigne: "Non assigné", statut: "a_faire" },
  ];

  it("compte les missions à venir et réalisées d'un membre", () => {
    expect(missionsDuMembre(missions, LEA, "2026-12-04")).toEqual({ aVenir: 2, realisees: 2 });
    expect(missionsDuMembre(missions, KARIM, "2026-12-04")).toEqual({ aVenir: 0, realisees: 0 });
  });

  it("calcule les trois chiffres du haut", () => {
    expect(
      chiffresEquipe([LEA, KARIM, { ...ADMIN, statut: "attente" }], missions, "2026-12-04"),
    ).toEqual({ actifs: 2, aVenirAttribuees: 2, aAttribuer: 3 });
  });
});

describe("estNonAssignee", () => {
  it("reconnaît le vide et « Non assigné », pas un nom ni le propriétaire", () => {
    expect(estNonAssignee("")).toBe(true);
    expect(estNonAssignee("Non assigné")).toBe(true);
    expect(estNonAssignee("NON ASSIGNE")).toBe(true);
    expect(estNonAssignee("Propriétaire")).toBe(false);
    expect(estNonAssignee("Léa Rossi")).toBe(false);
  });
});

describe("textes", () => {
  it("accorde le sous-titre et ajoute l'organisation", () => {
    expect(sousTitreEquipe(2, "REDRIS")).toBe("2 team mates · REDRIS");
    expect(sousTitreEquipe(2, "Redris")).toBe("2 team mates · REDRIS");
    expect(sousTitreEquipe(1, " ")).toBe("1 team mate");
    expect(sousTitreEquipe(0, undefined)).toBe("0 team mate");
  });

  it("donne le badge de statut", () => {
    expect(badgeStatut(ADMIN)).toBe("Admin");
    expect(badgeStatut({ ...LEA, role: "Administrateur" })).toBe("Admin");
    expect(badgeStatut(LEA)).toBe("Actif");
    expect(badgeStatut({ ...LEA, statut: "attente" })).toBe("En attente");
    expect(badgeStatut({ ...LEA, statut: "externe" })).toBe("En externe");
  });

  it("liste les logements du membre", () => {
    const perso = [
      { id: "d1", nom: "Bien · Studio Opéra", description: "", membresIds: ["karim"] },
      { id: "d2", nom: "Accès compta", description: "", membresIds: ["karim"] },
    ];
    expect(logementsDuMembre(LEA, perso)).toBe("Tous les logements");
    expect(logementsDuMembre(KARIM, perso)).toBe("Studio Opéra");
    expect(logementsDuMembre(KARIM, [])).toBe("—");
  });

  it("relit le membre du panneau dans la liste à jour", () => {
    const fige = { ...LEA, droits: ["voir-biens"] };
    const aJour = { ...LEA, droits: ["voir-biens", "messagerie"] };
    expect(membreEditeAJour(fige, [aJour, KARIM])?.droits).toEqual(["voir-biens", "messagerie"]);
    expect(membreEditeAJour(fige, [KARIM])).toBeNull();
    expect(membreEditeAJour(null, [LEA])).toBeNull();
  });

  it("garde l'objet ouvert si seuls la référence ou l'ordre des droits changent", () => {
    const ouvert = { ...LEA, droits: ["voir-biens", "messagerie"] };
    const recharge = { ...LEA, droits: ["messagerie", "voir-biens"] };
    expect(memesDroits(ouvert.droits, recharge.droits)).toBe(true);
    expect(membreEditeAJour(ouvert, [recharge, KARIM])).toBe(ouvert);
  });
});

describe("matrice des droits", () => {
  it("bloque les comptes protégés et les droits hors du rôle", () => {
    expect(droitModifiable(ADMIN, "messagerie")).toBe(false);
    expect(droitModifiable(KARIM, "mod-missions")).toBe(true);
    expect(droitModifiable(KARIM, "voir-finances")).toBe(false);
    expect(droitModifiable(LEA, "gerer-equipe")).toBe(false);
    expect(droitModifiable(LEA, "mod-finances")).toBe(true);
  });

  it("enregistre une liste explicite après la bascule, plafonnée au rôle", () => {
    expect(droitsApresBascule(LEA, "mod-finances", true)).toEqual([
      ACCES_RESTREINT,
      "voir-biens",
      "messagerie",
      "mod-finances",
    ]);
    expect(droitsApresBascule(LEA, "messagerie", false)).toEqual([ACCES_RESTREINT, "voir-biens"]);
    // Décocher le dernier droit garde une liste vide explicite, pas le profil complet.
    expect(droitsApresBascule(KARIM, "mod-missions", false)).toEqual([ACCES_RESTREINT]);
    expect(droitsApresBascule(KARIM, "voir-finances", true)).toEqual([
      ACCES_RESTREINT,
      "mod-missions",
    ]);
  });
});

describe("modules fonctionnels de la matrice", () => {
  it("reprend les 7 modules fonctionnels de la maquette", () => {
    expect(MODULES_DROITS_EQUIPE.map((m) => m.label)).toEqual([
      "Planning et calendrier",
      "Réservations et baux",
      "Missions et prestataires",
      "Messagerie",
      "Gestion documentaire",
      "Paiements et facturation",
      "Analyse",
    ]);
  });

  it("lit et bascule les droits sous-jacents d'un module sans dépasser le rôle", () => {
    const modMsg = MODULES_DROITS_EQUIPE.find((m) => m.id === "msg")!;
    const modFin = MODULES_DROITS_EQUIPE.find((m) => m.id === "fin")!;
    expect(moduleActif(LEA, modMsg)).toBe(true);
    expect(moduleActif(LEA, modFin)).toBe(false);
    expect(moduleModifiable(ADMIN, modMsg)).toBe(false);
    expect(moduleModifiable(KARIM, modFin)).toBe(false);
    expect(moduleModifiable(LEA, modFin)).toBe(true);
    expect(droitsApresBasculeModule(LEA, modFin, true)).toContain("voir-finances");
    expect(droitsApresBasculeModule(LEA, modFin, true)).toContain("mod-finances");
    expect(droitsApresBasculeModule(LEA, modMsg, false)).not.toContain("messagerie");
  });
});
