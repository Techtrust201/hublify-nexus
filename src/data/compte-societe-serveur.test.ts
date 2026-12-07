import { beforeEach, describe, expect, it, vi } from "vitest";
import { COMPTE_DEFAUT, messageCompte, normaliserCompte } from "@/data/compte-gestionnaire";
import {
  COLONNES_SOCIETE,
  oublierSchemaSociete,
  schemaSocietePret,
  valeurSociete,
} from "@/data/compte-societe-serveur";
import type { Sql } from "@/lib/sql";

function faux(n: number) {
  const query = vi.fn(async () => [{ n }]);
  return { sql: { query } as unknown as Sql, query };
}

describe("schemaSocietePret (migration 026)", () => {
  beforeEach(() => oublierSchemaSociete());
  it("faux tant que les neuf colonnes ne sont pas toutes là, et relit à chaque appel", async () => {
    const { sql, query } = faux(3);
    expect(await schemaSocietePret(sql)).toBe(false);
    expect(await schemaSocietePret(sql)).toBe(false);
    expect(query).toHaveBeenCalledTimes(2);
  });
  it("vrai une fois appliquée, puis mis en cache", async () => {
    const { sql, query } = faux(COLONNES_SOCIETE.length);
    expect(await schemaSocietePret(sql)).toBe(true);
    expect(await schemaSocietePret(sql)).toBe(true);
    expect(query).toHaveBeenCalledTimes(1);
  });
});

describe("normalisation et validation de la fiche société", () => {
  it("valeurs absentes ou non textuelles → vide ; estSociete null par défaut", () => {
    const c = normaliserCompte({ raisonSociale: "X", rcs: 12, tvaIntra: null });
    expect(c.rcs).toBe("");
    expect(c.tvaIntra).toBe("");
    expect(c.estSociete).toBeNull();
    expect(normaliserCompte({ estSociete: "oui" }).estSociete).toBeNull();
    expect(normaliserCompte({ estSociete: false }).estSociete).toBe(false);
  });
  it("texte vide écrit NULL, booléen conservé", () => {
    const c = { ...COMPTE_DEFAUT, rcs: "  ", tvaIntra: " FR12 ", estSociete: true };
    expect(valeurSociete(c, "rcs")).toBeNull();
    expect(valeurSociete(c, "tvaIntra")).toBe("FR12");
    expect(valeurSociete(c, "estSociete")).toBe(true);
    expect(valeurSociete({ ...c, estSociete: null }, "estSociete")).toBeNull();
  });
  it("refuse un e-mail de contact invalide et un champ trop long", () => {
    expect(messageCompte({ ...COMPTE_DEFAUT, emailSociete: "pas-un-mail" })).toMatch(/e-mail/);
    expect(messageCompte({ ...COMPTE_DEFAUT, emailSociete: "contact@redris.fr" })).toBeNull();
    expect(messageCompte({ ...COMPTE_DEFAUT, tvaIntra: "F".repeat(41) })).toMatch(/40 caractères/);
  });
});
