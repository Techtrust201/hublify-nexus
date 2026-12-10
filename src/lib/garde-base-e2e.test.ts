import { describe, expect, it } from "vitest";
import { estHoteProd, verifierBaseE2E } from "./garde-base-e2e";

describe("garde-fou base e2e", () => {
  it("refuse toujours la prod, même avec E2E_BASE_DISTANTE=1", () => {
    for (const h of [
      "ep-blue-fire-b23btjs2.c-6.eu-central-1.aws.neon.tech",
      "ep-blue-fire-b23btjs2-pooler.c-6.eu-central-1.aws.neon.tech",
    ]) {
      const v = verifierBaseE2E(`postgresql://u:p@${h}/hublify`, { E2E_BASE_DISTANTE: "1" });
      expect(v.ok).toBe(false);
    }
  });
  it("accepte une base locale", () => {
    expect(verifierBaseE2E("postgresql://hublify@127.0.0.1:5432/hublify", {}).ok).toBe(true);
  });
  it("base distante : refus sauf drapeau explicite", () => {
    const url = "postgresql://u:p@ep-old-recipe.c-6.eu-central-1.aws.neon.tech/hublify";
    expect(verifierBaseE2E(url, {}).ok).toBe(false);
    expect(verifierBaseE2E(url, { E2E_BASE_DISTANTE: "1" }).ok).toBe(true);
  });
  it("hôtes prod supplémentaires par variable, message sans mot de passe", () => {
    expect(estHoteProd("db.exemple.net", { HUBLIFY_PROD_DB_HOTES: "db.exemple.net" })).toBe(true);
    const v = verifierBaseE2E("postgresql://u:secret@db.exemple.net/x", {
      HUBLIFY_PROD_DB_HOTES: "db.exemple.net",
      E2E_BASE_DISTANTE: "1",
    });
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.raison).not.toContain("secret");
  });
});
