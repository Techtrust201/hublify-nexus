import { describe, expect, it } from "vitest";
import type { Conversation } from "@/data/messagerie-mo1";
import {
  contactsMessagerie,
  conversationAOuvrir,
  filtrerConversations,
  resumeNonLus,
} from "@/lib/messagerie-entete";

function conv(partiel: Partial<Conversation> & Pick<Conversation, "id" | "nom">): Conversation {
  return {
    section: "inbox",
    initiales: partiel.nom.slice(0, 2).toUpperCase(),
    type: "voyageur",
    badge: "Voyageur",
    extrait: "",
    ilYa: "À l'instant",
    nonLu: false,
    archivee: false,
    ...partiel,
  };
}

const CONVERSATIONS: Conversation[] = [
  conv({
    id: "a",
    nom: "Bruno Girard",
    type: "locataire",
    badge: "Locataire",
    bienNom: "Villa Lavandrix",
    extrait: "Quittance de loyer",
  }),
  conv({
    id: "b",
    nom: "Linge & Entretien",
    type: "prestataire",
    badge: "Prestataire",
    section: "prestataires",
    extrait: "Intervention planifiée",
  }),
  conv({ id: "c", nom: "Hélène Dupré", extrait: "Arrivée prévue" }),
  conv({ id: "d", nom: "Bruno Girard", type: "locataire", badge: "Locataire", archivee: true }),
  conv({ id: "e", nom: "Team Arborio", type: "team", badge: "Team", archivee: true }),
];

describe("filtrerConversations", () => {
  it("sépare boîte de réception et archives", () => {
    expect(
      filtrerConversations(CONVERSATIONS, { archives: false, recherche: "" }).map((c) => c.id),
    ).toEqual(["a", "b", "c"]);
    expect(
      filtrerConversations(CONVERSATIONS, { archives: true, recherche: "" }).map((c) => c.id),
    ).toEqual(["d", "e"]);
  });
  it("cherche nom, logement et extrait sans accents ni casse", () => {
    const ids = (recherche: string) =>
      filtrerConversations(CONVERSATIONS, { archives: false, recherche }).map((c) => c.id);
    expect(ids("helene")).toEqual(["c"]);
    expect(ids("LAVANDRIX")).toEqual(["a"]);
    expect(ids("planifiee")).toEqual(["b"]);
    expect(ids("  linge ")).toEqual(["b"]);
    expect(ids("zzz")).toEqual([]);
  });
});

describe("resumeNonLus", () => {
  it("accorde le bandeau", () => {
    expect(resumeNonLus(0)).toEqual({ titre: "0 nouveau message", detail: "Tout est lu" });
    expect(resumeNonLus(1)).toEqual({
      titre: "1 nouveau message",
      detail: "1 conversation à lire",
    });
    expect(resumeNonLus(3)).toEqual({
      titre: "3 nouveaux messages",
      detail: "3 conversations à lire",
    });
  });
});

describe("contactsMessagerie", () => {
  it("dédoublonne par nom en préférant la conversation non archivée", () => {
    const contacts = contactsMessagerie(CONVERSATIONS);
    expect(contacts.map((c) => c.nom)).toEqual([
      "Hélène Dupré",
      "Bruno Girard",
      "Linge & Entretien",
      "Team Arborio",
    ]);
    expect(contacts.find((c) => c.nom === "Bruno Girard")).toMatchObject({
      conversationId: "a",
      archivee: false,
      bienNom: "Villa Lavandrix",
    });
    expect(contacts.find((c) => c.nom === "Team Arborio")).toMatchObject({
      conversationId: "e",
      archivee: true,
    });
  });
  it("remplace une archive par une conversation active rencontrée ensuite", () => {
    const contacts = contactsMessagerie([
      conv({ id: "x", nom: "Paul", archivee: true }),
      conv({ id: "y", nom: "paul" }),
    ]);
    expect(contacts).toHaveLength(1);
    expect(contacts[0]).toMatchObject({ conversationId: "y", archivee: false });
  });
  it("ignore les noms vides", () => {
    expect(contactsMessagerie([conv({ id: "z", nom: "  " })])).toEqual([]);
  });
});

describe("conversationAOuvrir", () => {
  it("sans recherche, ouvre la première conversation de la boîte", () => {
    expect(conversationAOuvrir(CONVERSATIONS, { archives: false, recherche: "" })?.id).toBe("a");
  });
  it("avec une recherche, n'ouvre qu'un résultat de la liste filtrée", () => {
    expect(conversationAOuvrir(CONVERSATIONS, { archives: false, recherche: "linge" })?.id).toBe(
      "b",
    );
    expect(conversationAOuvrir(CONVERSATIONS, { archives: false, recherche: "helene" })?.id).toBe(
      "c",
    );
  });
  it("reste vide si aucun résultat, plutôt que d'ouvrir un fil hors liste", () => {
    expect(
      conversationAOuvrir(CONVERSATIONS, { archives: false, recherche: "zzz" }),
    ).toBeUndefined();
    expect(
      conversationAOuvrir(CONVERSATIONS, { archives: true, recherche: "linge" }),
    ).toBeUndefined();
  });
  it("dans les archives, prend le premier résultat filtré", () => {
    expect(conversationAOuvrir(CONVERSATIONS, { archives: true, recherche: "" })?.id).toBe("d");
    expect(conversationAOuvrir(CONVERSATIONS, { archives: true, recherche: "arborio" })?.id).toBe(
      "e",
    );
  });
});
