import { describe, expect, it } from "vitest";
import { reponseRedirectionHttps, STATUT_REDIRECTION_HTTPS } from "@/lib/https-redirect";

const production = { VERCEL_ENV: "production", NODE_ENV: "production" };

function requete(url: string, entetes: Record<string, string> = {}): Request {
  return new Request(url, { headers: entetes });
}

describe("redirection HTTP → HTTPS", () => {
  it("redirige hucasa.fr en 308 en conservant le chemin et la requête", () => {
    const reponse = reponseRedirectionHttps(
      requete("http://hucasa.fr/faq?utm=1", {
        "x-forwarded-proto": "http",
        host: "hucasa.fr",
      }),
      production,
    );
    expect(reponse).not.toBeNull();
    expect(reponse!.status).toBe(STATUT_REDIRECTION_HTTPS);
    expect(reponse!.status).toBe(308);
    expect(reponse!.headers.get("Location")).toBe("https://hucasa.fr/faq?utm=1");
  });

  it("redirige www.hucasa.fr vers https sur le même hôte, chemin conservé", () => {
    const reponse = reponseRedirectionHttps(
      requete("http://www.hucasa.fr/blog", {
        "x-forwarded-proto": "http",
        host: "www.hucasa.fr",
      }),
      production,
    );
    expect(reponse!.headers.get("Location")).toBe("https://www.hucasa.fr/blog");
  });

  it("prend le protocole et l'hôte dans les en-têtes transmis par le proxy", () => {
    const reponse = reponseRedirectionHttps(
      requete("https://hucasa.fr/connexion", {
        "x-forwarded-proto": "http",
        "x-forwarded-host": "hucasa.fr",
      }),
      production,
    );
    expect(reponse!.headers.get("Location")).toBe("https://hucasa.fr/connexion");
  });

  it("ne redirige pas si x-forwarded-proto vaut https", () => {
    expect(
      reponseRedirectionHttps(
        requete("https://hucasa.fr/", {
          "x-forwarded-proto": "https",
          host: "hucasa.fr",
        }),
        production,
      ),
    ).toBeNull();
  });

  it("ne redirige pas sans x-forwarded-proto, même si l'URL est en http", () => {
    expect(
      reponseRedirectionHttps(requete("http://hucasa.fr/", { host: "hucasa.fr" }), production),
    ).toBeNull();
  });

  it("ne redirige pas en local (localhost, 127.0.0.1), même en http", () => {
    for (const host of ["localhost:8080", "127.0.0.1:8080"]) {
      expect(
        reponseRedirectionHttps(
          requete(`http://${host}/`, { "x-forwarded-proto": "http", host }),
          production,
        ),
      ).toBeNull();
    }
  });

  it("ne redirige pas sur une Preview ni sur un alias vercel.app", () => {
    expect(
      reponseRedirectionHttps(
        requete("http://hublify-nexus-abc-techtrust.vercel.app/", {
          "x-forwarded-proto": "http",
          host: "hublify-nexus-abc-techtrust.vercel.app",
        }),
        { VERCEL_ENV: "preview" },
      ),
    ).toBeNull();
    expect(
      reponseRedirectionHttps(
        requete("http://hublify-nexus.vercel.app/", {
          "x-forwarded-proto": "http",
          host: "hublify-nexus.vercel.app",
        }),
        production,
      ),
    ).toBeNull();
  });

  it("ne redirige pas test.hublify.fr (domaine de Preview)", () => {
    expect(
      reponseRedirectionHttps(
        requete("http://test.hublify.fr/", {
          "x-forwarded-proto": "http",
          host: "test.hublify.fr",
        }),
        { VERCEL_ENV: "preview" },
      ),
    ).toBeNull();
  });

  it("ne redirige pas hors production Vercel (dev, CI locale, VERCEL_ENV absent)", () => {
    const req = requete("http://hucasa.fr/", {
      "x-forwarded-proto": "http",
      host: "hucasa.fr",
    });
    expect(reponseRedirectionHttps(req, {})).toBeNull();
    expect(reponseRedirectionHttps(req, { VERCEL_ENV: "development" })).toBeNull();
    expect(reponseRedirectionHttps(req, { NODE_ENV: "production" })).toBeNull();
  });

  it("ignore un hôte inconnu, même en production", () => {
    expect(
      reponseRedirectionHttps(
        requete("http://attaquant.exemple/", {
          "x-forwarded-proto": "http",
          host: "attaquant.exemple",
        }),
        production,
      ),
    ).toBeNull();
  });

  it("redirige l'ancien domaine hublify.fr et www.hublify.fr en 301 vers https://hucasa.fr", () => {
    const r1 = reponseRedirectionHttps(
      requete("https://hublify.fr/faq?utm=1", {
        "x-forwarded-proto": "https",
        host: "hublify.fr",
      }),
      production,
    );
    expect(r1?.status).toBe(301);
    expect(r1?.headers.get("Location")).toBe("https://hucasa.fr/faq?utm=1");

    const r2 = reponseRedirectionHttps(
      requete("http://www.hublify.fr/tarifs", {
        "x-forwarded-proto": "http",
        host: "www.hublify.fr",
      }),
      production,
    );
    expect(r2?.status).toBe(301);
    expect(r2?.headers.get("Location")).toBe("https://hucasa.fr/tarifs");
  });

  it("redirige la racine de hublify.fr en 301 vers https://hucasa.fr/ sans toucher test.hublify.fr", () => {
    const r = reponseRedirectionHttps(
      requete("https://hublify.fr/", { "x-forwarded-proto": "https", host: "hublify.fr" }),
      production,
    );
    expect(r?.status).toBe(301);
    expect(r?.headers.get("Location")).toBe("https://hucasa.fr/");
    expect(
      reponseRedirectionHttps(
        requete("https://test.hublify.fr/", {
          "x-forwarded-proto": "https",
          host: "test.hublify.fr",
        }),
        production,
      ),
    ).toBeNull();
  });
});
