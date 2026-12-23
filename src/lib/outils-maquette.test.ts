import { describe, expect, it } from "vitest";
import type { ItemInventaire } from "@/data/documents-mo1";
import { ecrireConsommable, serieDepuisLieux, CHAMPS_VIDES } from "@/lib/inventaire-maquette";
import {
  ID_LIEUX_INVENTAIRE,
  alertesStock,
  estIdInventaire,
  inventaireDepuisSlug,
  inventairesVisibles,
  slugInventaire,
  libelleConsommation,
  lieuxRelies,
  lignesInventaire,
  ongletsOutils,
  voyageursAttendus,
} from "@/lib/outils-maquette";

function item(partiel: Partial<ItemInventaire> & { id: string }): ItemInventaire {
  return {
    code: "",
    designation: "Article",
    etat: "Bon",
    qte: 0,
    emoji: "",
    emplacement: "",
    serie: "",
    onglet: "1",
    ...partiel,
  };
}

const TOUS = { voirBiens: true, parametrer: true, voirDocs: true, messagerie: true };

describe("ongletsOutils", () => {
  it("reprend les huit onglets de la maquette, dans l'ordre", () => {
    expect(ongletsOutils(TOUS).map((o) => o.titre)).toEqual([
      "Inventaire",
      "Événements spéciaux",
      "Upsells",
      "Livrets d'accueil, Visuels",
      "Automatisation des messages",
      "Modèle de documents",
      "Price Lab",
      "Time line",
    ]);
  });

  it("pointe vers les écrans existants", () => {
    const par = Object.fromEntries(ongletsOutils(TOUS).map((o) => [o.id, o]));
    expect(par["inventaire"]?.vers).toBe("/outils");
    expect(par["evenements"]?.vers).toBe("/outils/evenements");
    expect(par["automatisation"]).toMatchObject({
      vers: "/messagerie",
      search: { vue: "automatiques" },
    });
    expect(par["livrets"]?.vers).toBe("/outils/livret");
  });

  it("masque les onglets sans droit", () => {
    const ids = ongletsOutils({
      voirBiens: false,
      parametrer: false,
      voirDocs: false,
      messagerie: false,
    }).map((o) => o.id);
    expect(ids).toEqual(["evenements", "price-lab"]);
  });
});

describe("estIdInventaire", () => {
  it("n'accepte que les inventaires connus", () => {
    expect(estIdInventaire("conso")).toBe(true);
    expect(estIdInventaire("3")).toBe(false);
    expect(estIdInventaire(undefined)).toBe(false);
  });
});

describe("slugs d'inventaire", () => {
  it("fait l'aller-retour entre identifiant et nom d'URL", () => {
    expect(slugInventaire("1")).toBe("consommables-1");
    expect(slugInventaire("conso")).toBe("menage");
    expect(inventaireDepuisSlug("linge")).toBe("linge");
    expect(inventaireDepuisSlug("consommables-2")).toBe("2");
    expect(inventaireDepuisSlug("1")).toBeUndefined();
    expect(inventaireDepuisSlug(undefined)).toBeUndefined();
  });
});

describe("voyageursAttendus", () => {
  it("additionne les voyageurs hors réservations annulées", () => {
    expect(
      voyageursAttendus([
        { statut: "Confirmé", voyageurs: 3 },
        { statut: "Annulé", voyageurs: 4 },
        { statut: "En attente", voyageurs: 2 },
        { statut: "Confirmé", voyageurs: null },
        { statut: "Confirmé", voyageurs: -1 },
      ]),
    ).toBe(5);
  });
});

describe("libelleConsommation", () => {
  it("affiche la quantité par voyageur, sinon le seuil, sinon un tiret", () => {
    expect(libelleConsommation({ ...CHAMPS_VIDES, qteParOccupant: 2, seuil: 9 })).toBe(
      "2 / voyageur",
    );
    expect(libelleConsommation({ ...CHAMPS_VIDES, seuil: 5 })).toBe("Seuil 5");
    expect(libelleConsommation(CHAMPS_VIDES)).toBe("—");
  });
});

describe("lignesInventaire", () => {
  const items = [
    item({
      id: "a",
      designation: "Savon argan",
      qte: 4,
      emplacement: "Cuisine",
      serie: ecrireConsommable({
        ...CHAMPS_VIDES,
        marque: "Hublify",
        typeArticle: "Hygiène",
        prixCentimes: 4540,
        lieuStockage: "Cave",
        qteParOccupant: 1,
      }),
    }),
    item({ id: "b", designation: "Drap", onglet: "linge", qte: 10 }),
    item({
      id: "c",
      designation: "Éponge",
      qte: 1,
      serie: ecrireConsommable({ ...CHAMPS_VIDES, seuil: 3 }),
    }),
    item({ id: ID_LIEUX_INVENTAIRE, etat: "meta", serie: serieDepuisLieux(["Studio Opéra"]) }),
  ];

  it("ne garde que l'inventaire choisi, sans la ligne technique", () => {
    expect(lignesInventaire(items, "1", "", 0).map((l) => l.id)).toEqual(["a", "c"]);
    expect(lignesInventaire(items, "linge", "", 0).map((l) => l.id)).toEqual(["b"]);
  });

  it("lit les champs de la maquette et calcule le besoin selon les voyageurs", () => {
    const [savon] = lignesInventaire(items, "1", "", 6);
    expect(savon).toMatchObject({
      marque: "Hublify",
      type: "Hygiène",
      prixCentimes: 4540,
      lieuStockage: "Cave",
      consommation: "1 / voyageur",
      besoin: 6,
      verdict: "insuffisant",
    });
    expect(lignesInventaire(items, "1", "", 3)[0]?.verdict).toBe("correct");
  });

  it("cherche par produit ou marque, sans tenir compte des accents ni de la casse", () => {
    expect(lignesInventaire(items, "1", "HUBLIFY", 0).map((l) => l.id)).toEqual(["a"]);
    expect(lignesInventaire(items, "1", "eponge", 0).map((l) => l.id)).toEqual(["c"]);
    expect(lignesInventaire(items, "1", "zzz", 0)).toEqual([]);
  });

  it("affiche le fournisseur saisi et le cherche aussi", () => {
    const avecFournisseur = [
      ...items,
      item({ id: "d", designation: "Gel douche", onglet: "1", fournisseur: "Metro Antibes" }),
    ];
    const lignes = lignesInventaire(avecFournisseur, "1", "", 0);
    expect(lignes.find((l) => l.id === "d")?.fournisseur).toBe("Metro Antibes");
    expect(lignes.find((l) => l.id === "a")?.fournisseur).toBe("");
    expect(lignesInventaire(avecFournisseur, "1", "metro", 0).map((l) => l.id)).toEqual(["d"]);
  });

  it("liste les alertes de stock de tous les inventaires", () => {
    const alertes = alertesStock(items, 6);
    expect(alertes.map((a) => [a.id, a.inventaire])).toEqual([
      ["a", "Inventaire consommables 1"],
      ["c", "Inventaire consommables 1"],
    ]);
  });

  it("lit les logements reliés", () => {
    expect(lieuxRelies(items)).toEqual(["Studio Opéra"]);
    expect(lieuxRelies([])).toEqual([]);
  });
});

describe("inventairesVisibles", () => {
  it("n'affiche que l'onglet « Inventaire consommables » sur un compte neuf", () => {
    expect(inventairesVisibles([])).toEqual([
      { id: "1", slug: "consommables-1", label: "Inventaire consommables" },
    ]);
    expect(
      inventairesVisibles([
        item({ id: ID_LIEUX_INVENTAIRE, etat: "meta", serie: serieDepuisLieux(["Studio"]) }),
      ]),
    ).toEqual([{ id: "1", slug: "consommables-1", label: "Inventaire consommables" }]);
  });

  it("affiche les autres onglets dès qu'ils contiennent des articles", () => {
    const visibles = inventairesVisibles([item({ id: "x", onglet: "conso" })]);
    expect(visibles.map((i) => i.id)).toEqual(["1", "conso"]);
  });
});
