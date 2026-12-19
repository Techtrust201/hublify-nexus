import { beforeEach, describe, expect, it } from "vitest";
import type { DepsEtat } from "@/data/etat-distant";
import {
  creerSignalementMaintenance,
  lireMaintenance,
  marquerMaintenanceResolu,
  oublierSchemaMaintenance,
  rouvrirMaintenance,
} from "@/data/maintenance-serveur";
import type { Sql } from "@/lib/sql";

type Appel = { texte: string; params?: unknown[] | undefined };

function fauxSql(options: {
  tablesPretes?: boolean;
  signalements?: unknown[];
  edlPoints?: unknown[];
  rapports?: unknown[];
  resolutions?: unknown[];
}) {
  const appels: Appel[] = [];
  const query = async (texte: string, params?: unknown[]) => {
    appels.push({ texte, params });
    if (texte.includes("information_schema.tables")) {
      return [{ n: options.tablesPretes === false ? 0 : 2 }];
    }
    if (texte.includes("from public.maintenance_signalements")) return options.signalements ?? [];
    if (texte.includes("from public.edl_points")) return options.edlPoints ?? [];
    if (texte.includes("from public.rapports_intervention")) return options.rapports ?? [];
    if (texte.includes("from public.maintenance_resolutions")) return options.resolutions ?? [];
    return [];
  };
  return { sql: { query } as unknown as Sql, appels };
}

function depsAvec(
  sql: Sql | null,
  roleId: "super-admin" | "gestionnaire" | "lecteur" = "gestionnaire",
): DepsEtat {
  return {
    sessionOrg: async () => ({
      orgId: "00000000-0000-4000-8000-000000000001",
      orgType: "gestionnaire",
      roleId,
      droits: roleId === "lecteur" ? [] : ["mod-missions", "mod-biens"],
      email: "test@hublify.app",
      prenom: "Yannick",
      nom: "Test",
    }),
    sql: () => sql,
    cleChiffrement: () => undefined,
  };
}

describe("maintenance-serveur", () => {
  beforeEach(() => {
    oublierSchemaMaintenance();
  });

  it("refuse les requêtes sans session", async () => {
    const { sql } = fauxSql({});
    const deps: DepsEtat = {
      sessionOrg: async () => null,
      sql: () => sql,
      cleChiffrement: () => undefined,
    };
    const r = await lireMaintenance(deps);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.raison).toBe("non_authentifie");
  });

  it("tolère l'absence de la migration 039 sans planter", async () => {
    const { sql } = fauxSql({ tablesPretes: false });
    const r = await lireMaintenance(depsAvec(sql));
    expect(r).toEqual({ ok: true, items: [], enregistrable: false });
  });

  it("agrège signalements, points EDL à réparer et rapports prestataires, avec résolutions", async () => {
    const { sql } = fauxSql({
      signalements: [
        {
          id: "mt-1",
          source: "app",
          bien_id: "colette",
          bien_nom: "Croisette",
          reservation_id: null,
          mission_id: null,
          piece: "Salle de bain",
          categorie: "Plomberie",
          urgence: "Normale",
          libelle_source: "Application résident · J’ai un problème",
          auteur: "Résident",
          description: "Le mitigeur goutte.",
          nb_photos: 1,
          date_signalement: "2026-11-30",
          heure_signalement: "19:42",
        },
      ],
      edlPoints: [
        {
          dossier_id: "d1",
          piece_id: "p1",
          point_id: "pt1",
          libelle: "Joint abîmé",
          piece_nom: "Cuisine",
          logement: "Forville",
          occupant: "Jean Martin",
          date_edl: "2026-11-28",
        },
      ],
      rapports: [
        {
          id: "r1",
          mission_id: "m1",
          texte: "Chauffe-eau bruyant",
          nb_photos: 2,
          auteur: "Lucas",
          date_rapport: "2026-11-29",
        },
      ],
      resolutions: [{ item_id: "rep:r1", resolu_le: "2026-11-30", resolu_par: "par vous" }],
    });
    const r = await lireMaintenance(depsAvec(sql));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.items.map((x) => x.id)).toEqual(["mt-1", "rep:r1", "edl:d1:p1:pt1"]);
      expect(r.items[0]?.texte).toBe("Salle de bain : Le mitigeur goutte.");
      expect(r.items[1]?.resolution).toEqual({ date: "2026-11-30", par: "par vous" });
      expect(r.items[2]?.source).toBe("edl");
    }
  });

  it("refuse les mutations à un lecteur et autorise un gestionnaire à résoudre / rouvrir / créer", async () => {
    const { sql, appels } = fauxSql({});
    const interdit = await marquerMaintenanceResolu(depsAvec(sql, "lecteur"), "mt-1");
    expect(interdit.ok).toBe(false);
    if (!interdit.ok) expect(interdit.raison).toBe("interdit");

    const okRes = await marquerMaintenanceResolu(
      depsAvec(sql, "gestionnaire"),
      "mt-1",
      new Date("2026-12-18T10:00:00Z"),
    );
    expect(okRes).toEqual({ ok: true, resolution: { date: "2026-12-18", par: "par vous" } });
    expect(appels.some((a) => a.texte.includes("insert into public.maintenance_resolutions"))).toBe(
      true,
    );

    const okRe = await rouvrirMaintenance(depsAvec(sql, "gestionnaire"), "mt-1");
    expect(okRe).toEqual({ ok: true });
    expect(appels.some((a) => a.texte.includes("delete from public.maintenance_resolutions"))).toBe(
      true,
    );

    const okCreate = await creerSignalementMaintenance(depsAvec(sql, "gestionnaire"), {
      bienNom: "Croisette",
      piece: "Cuisine",
      categorie: "Électricité",
      urgence: "Urgente",
      description: "Prise défectueuse",
    });
    expect(okCreate.ok).toBe(true);
    expect(
      appels.some((a) => a.texte.includes("insert into public.maintenance_signalements")),
    ).toBe(true);
  });
});
