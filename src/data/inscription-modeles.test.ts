import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import type { Sql } from "@/lib/sql";
import { MODELES_DOCS } from "./documents-mo1";
import { modelesDeDepart, requeteModelesDepart } from "./modeles-depart";
import {
  enregistrerChoixInscription,
  normaliserChoixInscription,
  oublierSchemaAbonnementInscription,
} from "./inscription-serveur";
import { oublierSchemaParrainage } from "./parrainage-serveur";

describe("modèles de départ", () => {
  it("11 modèles, compteurs remis à zéro, aucune référence de la maquette", () => {
    const m = modelesDeDepart();
    expect(m).toHaveLength(MODELES_DOCS.length);
    for (const x of m) {
      expect(x.utilisations).toBe(0);
      expect(x.derniere).toBe("—");
      expect(x.favori).toBe(false);
      expect(x.reference).toMatch(/^MOD-\d{3}$/);
      expect(x.designation).not.toMatch(/copie/i);
    }
  });
  it("requête idempotente et paramétrée", () => {
    const { texte, valeurs } = requeteModelesDepart("org-1");
    expect(texte).toContain("on conflict (org_id, id) do nothing");
    expect(valeurs[0]).toBe("org-1");
    expect(valeurs).toHaveLength(1 + 7 * MODELES_DOCS.length);
  });
});

describe("choix d'inscription", () => {
  it("valide offre, période, devis, code", () => {
    expect(
      normaliserChoixInscription({ offre: "standard", periode: "annuel", code: "ABCD-1234" }),
    ).toEqual({ offre: "standard", periode: "annuel", devis: false, code: "abcd-1234" });
    expect(normaliserChoixInscription({ offre: "solo" }).periode).toBe("mensuel");
    expect(normaliserChoixInscription({ offre: "inconnue", periode: "annuel", code: "x" })).toEqual(
      {
        offre: null,
        periode: null,
        devis: false,
        code: null,
      },
    );
  });

  it("enregistre l'abonnement et rattache le parrain si le code existe", async () => {
    oublierSchemaAbonnementInscription();
    oublierSchemaParrainage();
    const query = vi.fn(async (texte: string) => {
      if (texte.includes("to_regclass")) return [{ pret: true }];
      if (texte.includes("information_schema.tables")) return [{ n: 3 }];
      if (texte.includes("from public.parrainage_codes")) return [{ org_id: "parrain" }];
      if (texte.includes("insert into public.parrainages")) return [{ parrain_org_id: "parrain" }];
      return [];
    });
    const r = await enregistrerChoixInscription({ query } as unknown as Sql, "filleul", {
      offre: "standard",
      periode: "annuel",
      devis: false,
      code: "abcd-1234",
    });
    expect(r).toEqual({ abonnement: "enregistre", parrainage: "rattache" });
    expect(
      query.mock.calls.some(([t]) => String(t).includes("insert into public.org_abonnement")),
    ).toBe(true);
  });

  it("code inconnu : pas de rattachement, inscription non bloquée", async () => {
    oublierSchemaAbonnementInscription();
    oublierSchemaParrainage();
    const query = vi.fn(async (texte: string) => {
      if (texte.includes("to_regclass")) return [{ pret: true }];
      if (texte.includes("information_schema.tables")) return [{ n: 3 }];
      return [];
    });
    const r = await enregistrerChoixInscription({ query } as unknown as Sql, "o", {
      offre: null,
      periode: null,
      devis: false,
      code: "zzzz-0000",
    });
    expect(r.parrainage).toBe("code_inconnu");
  });
});

describe("migration 038", () => {
  const brut = readFileSync(
    new URL("../../db/migrations/038-abonnement-inscription.sql", import.meta.url),
    "utf8",
  );
  const sql = brut.replace(/--.*$/gm, "").toLowerCase();
  it("additive et rejouable", () => {
    expect(sql.replace(/on delete cascade/g, "")).not.toMatch(
      /\b(drop|truncate|delete|update|insert|alter)\b/,
    );
    expect(sql.match(/create table(?! if not exists)/g) ?? []).toEqual([]);
  });
  it("empreinte attendue", () => {
    expect(createHash("sha256").update(brut).digest("hex").slice(0, 16)).toBe("82722fced67a06ed");
  });
});
