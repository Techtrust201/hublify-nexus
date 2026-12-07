import { createServerFn } from "@tanstack/react-start";
import { siretValide } from "@/data/compte-gestionnaire";
import { lireReponseRegistre, type EntrepriseRegistre } from "@/lib/mon-compte";
import { sessionDepuisRequete } from "@/lib/session-serveur.server";

/**
 * Vérification d'un SIRET dans le registre public des entreprises
 * (API Recherche d'entreprises de l'État, données Sirene et RNE, sans clé).
 * Lecture seule : rien n'est enregistré, le formulaire propose de reprendre les données.
 */
export type ResultatRegistre =
  | { ok: true; entreprise: EntrepriseRegistre; le: string }
  | { ok: false; raison: "non_authentifie" | "invalide" | "introuvable" | "indisponible" };

export const verifierSiretRegistre = createServerFn({ method: "POST" })
  .validator((input: { siret: string }) => ({
    siret: String(input?.siret ?? "").replace(/\D/g, ""),
  }))
  .handler(async ({ data }): Promise<ResultatRegistre> => {
    const s = await sessionDepuisRequete();
    if (!s) return { ok: false, raison: "non_authentifie" };
    if (!siretValide(data.siret)) return { ok: false, raison: "invalide" };
    try {
      const url = new URL("https://recherche-entreprises.api.gouv.fr/search");
      url.searchParams.set("q", data.siret);
      url.searchParams.set("page", "1");
      url.searchParams.set("per_page", "1");
      const res = await fetch(url, {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(6000),
      });
      if (!res.ok) return { ok: false, raison: "indisponible" };
      const entreprise = lireReponseRegistre(await res.json(), data.siret);
      if (!entreprise) return { ok: false, raison: "introuvable" };
      return { ok: true, entreprise, le: new Date().toISOString() };
    } catch {
      return { ok: false, raison: "indisponible" };
    }
  });
