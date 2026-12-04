import { beforeEach, describe, expect, it } from "vitest";
import { lireLigne, listerCollection, majLigneVisible, upsertLigne } from "@/data/metier";
import { oublierSchemaFournisseur } from "@/data/inventaire-fournisseur-serveur";

const ORG = "00000000-0000-4000-8000-000000000001";

function base(migree: boolean) {
  const requetes: { texte: string; params: unknown[] }[] = [];
  const sql = {
    query: async (texte: string, params: unknown[] = []) => {
      requetes.push({ texte, params });
      if (texte.includes("information_schema")) return [{ n: migree ? 1 : 0 }];
      if (texte.startsWith("update")) return [{ id: "i1" }];
      return [];
    },
  };
  return { sql: sql as never, requetes };
}

const ITEM = {
  id: "i1",
  code: "C",
  designation: "Savon",
  etat: "Bon",
  qte: 3,
  emoji: "📦",
  emplacement: "Cave",
  serie: "",
  onglet: "1",
};

const ORG_SESSION = { orgId: ORG, orgType: "gestionnaire", roleId: "gestionnaire", droits: [] };

describe("colonne fournisseur (migration 025)", () => {
  beforeEach(() => oublierSchemaFournisseur());

  it("sans la migration, la colonne n'est ni lue ni écrite", async () => {
    const { sql, requetes } = base(false);
    await listerCollection(sql, "inventaire", ORG);
    await lireLigne(sql, ORG, "inventaire", "i1");
    await upsertLigne(sql, ORG, "inventaire", { ...ITEM, fournisseur: "Metro" } as never);
    await majLigneVisible(sql, ORG_SESSION as never, "inventaire", "i1", { fournisseur: "Metro" });
    const sansSchema = requetes.filter((r) => !r.texte.includes("information_schema"));
    expect(sansSchema.length).toBeGreaterThan(0);
    expect(sansSchema.every((r) => !r.texte.includes("fournisseur"))).toBe(true);
  });

  it("avec la migration, la colonne est lue, insérée et modifiée", async () => {
    const { sql, requetes } = base(true);
    await listerCollection(sql, "inventaire", ORG);
    expect(requetes.at(-1)?.texte).toContain('"fournisseur" as "fournisseur"');
    await upsertLigne(sql, ORG, "inventaire", { ...ITEM, fournisseur: "Metro" } as never);
    const insert = requetes.at(-1)!;
    expect(insert.texte).toContain('"fournisseur" = excluded."fournisseur"');
    expect(insert.params).toContain("Metro");
    await majLigneVisible(sql, ORG_SESSION as never, "inventaire", "i1", { fournisseur: "" });
    expect(requetes.at(-1)?.texte).toContain('"fournisseur" = $1');
    expect(requetes.at(-1)?.params[0]).toBe("");
  });

  it("un objet sans fournisseur ne l'efface pas en base", async () => {
    const { sql, requetes } = base(true);
    await upsertLigne(sql, ORG, "inventaire", ITEM as never);
    expect(requetes.at(-1)?.texte).not.toContain("fournisseur");
  });

  it("les autres collections ne consultent pas le schéma", async () => {
    const { sql, requetes } = base(true);
    await listerCollection(sql, "documents", ORG);
    expect(requetes.some((r) => r.texte.includes("information_schema"))).toBe(false);
  });
});
