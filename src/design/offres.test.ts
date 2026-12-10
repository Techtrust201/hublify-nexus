import { describe, expect, it } from "vitest";
import {
  AU_DELA,
  INCLUS_TOUTES_OFFRES,
  OFFRES,
  libelleAnnoncesIncluses,
  QUESTIONS_FAQ,
  demandeCarte,
  estIdOffre,
  formaterEuros,
  lienParrainage,
  prixAnnuelCentimes,
  prixMoisRemise,
} from "@/design/offres";
import { estAccueilPortailPublic, estCheminAuth, estCheminMarketing } from "@/lib/routes-publiques";

describe("offres V1", () => {
  it("applique la remise annuelle de 20 % sans dérive de centimes", () => {
    expect(prixMoisRemise(1490, "annuel")).toBe(1192);
    expect(prixAnnuelCentimes(1490)).toBe(14304);
    expect(prixAnnuelCentimes(2990)).toBe(28704);
    expect(prixAnnuelCentimes(9990)).toBe(95904);
    expect(prixMoisRemise(null, "annuel")).toBeNull();
    expect(prixMoisRemise(2990, "mensuel")).toBe(2990);
  });

  it("Standard = 3 annonces partout, dérivé d'une seule valeur", () => {
    const standard = OFFRES.find((o) => o.id === "standard");
    expect(standard?.annonces).toBe(3);
    expect(standard?.annoncesLanding).toBe("3 annonces incluses");
    expect(standard?.pointsLanding[0]).toBe("3 annonces incluses");
    expect(standard?.detailChoix).toContain("3 annonces");
    expect(standard?.detailChoix).not.toMatch(/\b5 annonces/);
  });

  it("chaque offre à plafond annonce le même nombre sur la landing et dans le choix", () => {
    for (const o of OFFRES) {
      if (o.annonces == null) continue;
      expect(o.annoncesLanding).toBe(libelleAnnoncesIncluses(o.annonces));
      expect(o.pointsLanding[0]).toBe(libelleAnnoncesIncluses(o.annonces));
      if (o.id !== "professionnel") expect(o.detailChoix).toContain(`${o.annonces} annonce`);
    }
  });

  it("formate les euros comme la maquette, avec une virgule française", () => {
    expect(formaterEuros(1490)).toBe("14,90 €");
    expect(formaterEuros(0)).toBe("0,00 €");
  });

  it("ne demande pas de carte, y compris pour le freemium", () => {
    expect(demandeCarte("freemium")).toBe(false);
    expect(demandeCarte("solo")).toBe(false);
    expect(estIdOffre("standard")).toBe(true);
    expect(estIdOffre("agence")).toBe(false);
  });

  it("publie une réponse pour chaque question de la FAQ", () => {
    expect(QUESTIONS_FAQ.length).toBeGreaterThan(0);
    for (const item of QUESTIONS_FAQ) {
      expect(item.reponse.trim().length).toBeGreaterThan(40);
      expect(item.reponse.toLowerCase()).not.toContain("pas encore publiée");
    }
  });

  it("ne promet pas de channel manager, d'OTA ni de Price Labs", () => {
    const textes = [
      ...INCLUS_TOUTES_OFFRES,
      ...OFFRES.flatMap((o) => o.pointsLanding),
      ...AU_DELA.pointsLanding,
    ].join("\n");
    expect(textes.toLowerCase()).not.toMatch(/channel manager|ota|price labs|airbnb|booking/);
  });

  it("construit un lien de parrainage vers l'inscription", () => {
    expect(lienParrainage("https://hublify.example")).toBe(
      "https://hublify.example/inscription?parrainage=1",
    );
  });
});

describe("routes publiques", () => {
  it("distingue l'authentification et le marketing", () => {
    expect(estCheminAuth("/connexion")).toBe(true);
    expect(estCheminMarketing("/")).toBe(true);
    expect(estCheminMarketing("/faq")).toBe(true);
    expect(estCheminMarketing("/cgv")).toBe(true);
    expect(estCheminAuth("/faq")).toBe(false);
    expect(estCheminMarketing("/reservations")).toBe(false);
    expect(estAccueilPortailPublic("/espace")).toBe(true);
    expect(estAccueilPortailPublic("/espace/")).toBe(true);
    expect(estAccueilPortailPublic("/espace/documents")).toBe(false);
  });
});
