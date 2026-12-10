import { describe, expect, it } from "vitest";
import { loyersDepuisLecture } from "@/data/loyers-biens-client";

describe("loyersDepuisLecture : une erreur de lecture n'est jamais prise pour « non disponible »", () => {
  it("lecture réussie : les loyers par logement", () => {
    expect(
      loyersDepuisLecture({ ok: true, disponible: true, loyers: { b1: { total: 700 } } }),
    ).toEqual({ b1: { total: 700 } });
  });

  it("droit de lire les fiches absent : null, état normal et définitif", () => {
    expect(loyersDepuisLecture({ ok: true, disponible: false, loyers: {} })).toBeNull();
  });

  it("échec (session pas prête, base injoignable) : erreur levée, donc relancée au lieu d'être mise en cache", () => {
    expect(() => loyersDepuisLecture({ ok: false, message: "Vous devez être connecté." })).toThrow(
      "Vous devez être connecté.",
    );
  });
});
