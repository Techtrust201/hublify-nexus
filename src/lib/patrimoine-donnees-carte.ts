import type { FicheLieu } from "@/data/patrimoine-fiche";
import { bedCap, type LieuDraft } from "@/components/patrimoine/lieu-maquette-const";

export type FicheEtendue = FicheLieu & {
  maquette?: Partial<LieuDraft>;
  derniereModification?: { par: string; le: string };
};

export function donneesCarteFiche(fiche: FicheLieu | undefined) {
  const f = fiche as FicheEtendue | undefined;
  const m = f?.maquette && typeof f.maquette === "object" ? f.maquette : undefined;
  let couchages = Number(f?.occupantsMax) || 0;
  if (couchages <= 0) couchages = Number(m?.cap) || 0;
  if (couchages <= 0 && Array.isArray(m?.compo)) couchages = bedCap({ compo: m.compo });
  if (couchages <= 0 && f) {
    couchages = f.espaces.reduce(
      (n, e) =>
        n +
        (e.lits ?? []).reduce((s, lit) => {
          const double = /double|king|superpos/i.test(lit.type);
          return s + Math.max(0, Number(lit.quantite) || 0) * (double ? 2 : 1);
        }, 0),
      0,
    );
  }
  const photosMaquette = Array.isArray(m?.photos) ? m.photos : [];
  const photos = Math.max(f?.photos.length ?? 0, photosMaquette.length);
  const photo = photosMaquette[m?.cover ?? 0] ?? photosMaquette[0];
  const url = photo?.url;
  const couverture =
    url && /^(https?:\/\/|\/(?!\/)|data:image\/(png|jpeg|jpg|webp|gif);)/i.test(url)
      ? url
      : undefined;
  const mod = f?.derniereModification;
  return {
    couchages: Math.max(0, couchages),
    photos,
    couverture,
    enPropre: m?.gest === "propre",
    modification:
      mod && typeof mod.par === "string" && mod.par && typeof mod.le === "string" ? mod : undefined,
  };
}
