import { describe, expect, it } from "vitest";
import { lireRechercheInscription } from "@/design/offres";
import {
  codeValide,
  extraireCode,
  genererCode,
  initiales,
  lienPersonnel,
  mailtoInvitation,
  messageInvitationParDefaut,
  MOIS_MAX,
  resumer,
  validerInvitation,
} from "./parrainage";

describe("parrainage", () => {
  it("génère un code lisible, valide et stable pour un même tirage", () => {
    const c = genererCode("Tech Trust Agency — Éç", 1234567);
    expect(c).toMatch(/^techtrustagencyec-\d{4}$/);
    expect(codeValide(c)).toBe(true);
    expect(genererCode("Tech Trust Agency — Éç", 1234567)).toBe(c);
    expect(genererCode("!!!", 0)).toBe("hublify-1000");
  });

  it("extrait le code d'un code nu ou d'un lien, refuse le reste", () => {
    expect(extraireCode("  TechTrust-4821 ")).toBe("techtrust-4821");
    expect(extraireCode("https://hublify.fr/inscription?parrainage=1&code=abcd-1234")).toBe(
      "abcd-1234",
    );
    expect(extraireCode("https://hublify.com/parrainage/redris-ya4821")).toBe("redris-ya4821");
    expect(extraireCode("")).toBeNull();
    expect(extraireCode("a b")).toBeNull();
    expect(extraireCode("x'; drop table")).toBeNull();
  });

  it("lien personnel : avec code s'il existe, générique sinon", () => {
    expect(lienPersonnel("https://hublify.fr", "abcd-1234")).toBe(
      "https://hublify.fr/inscription?parrainage=1&code=abcd-1234",
    );
    expect(lienPersonnel("https://hublify.fr", null)).toBe(
      "https://hublify.fr/inscription?parrainage=1",
    );
  });

  it("l'inscription ne retient qu'un code au bon format", () => {
    expect(lireRechercheInscription({ parrainage: "1", code: "abcd-1234" }).code).toBe("abcd-1234");
    expect(lireRechercheInscription({ code: "<script>" }).code).toBeUndefined();
  });

  it("compteurs réels : aucun mois gagné sans filleul abonné, plafond respecté", () => {
    expect(resumer(3, 0, 5)).toEqual({
      filleulsInscrits: 3,
      filleulsAbonnes: 0,
      moisGagnes: 0,
      invitations: 5,
      ambassadeurRestant: 10,
    });
    expect(resumer(9, 7, 0).moisGagnes).toBe(MOIS_MAX);
    expect(resumer(-2, -1, -3).filleulsInscrits).toBe(0);
  });

  it("valide l'invitation et prépare un mailto encodé", () => {
    expect(validerInvitation("", "a@b.fr")).toMatch(/prénom/);
    expect(validerInvitation("Marie", "pas-un-mail")).toMatch(/invalide/);
    expect(validerInvitation("Marie Dupont", "marie@exemple.fr")).toBeNull();
    const m = mailtoInvitation(
      "marie@exemple.fr",
      messageInvitationParDefaut("https://x.fr/i?a=1&b=2"),
    );
    expect(m.startsWith("mailto:marie%40exemple.fr?subject=")).toBe(true);
    expect(m).toContain(encodeURIComponent("https://x.fr/i?a=1&b=2"));
    expect(initiales("marie dupont")).toBe("MD");
    expect(initiales("")).toBe("?");
  });
});
