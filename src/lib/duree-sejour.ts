function jour(iso?: string): Date | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return Number.isNaN(d.getTime()) ? null : d;
}

export function nombreNuits(arrivee?: string, depart?: string): number {
  const a = jour(arrivee);
  const b = jour(depart);
  if (!a || !b) return 0;
  return Math.max(0, Math.round((b.getTime() - a.getTime()) / 86_400_000));
}

function ajouterMois(a: Date, mois: number): Date {
  const dernier = new Date(
    Date.UTC(a.getUTCFullYear(), a.getUTCMonth() + mois + 1, 0),
  ).getUTCDate();
  return new Date(
    Date.UTC(a.getUTCFullYear(), a.getUTCMonth() + mois, Math.min(a.getUTCDate(), dernier)),
  );
}

function calendrier(arrivee?: string, depart?: string) {
  const a = jour(arrivee);
  const b = jour(depart);
  if (!a || !b || b <= a) return { mois: 0, jours: 0 };
  let mois = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth();
  if (ajouterMois(a, mois) > b) mois -= 1;
  const jours = Math.round((b.getTime() - ajouterMois(a, mois).getTime()) / 86_400_000);
  return { mois, jours };
}

export function afficherAnneeSejour(arrivee?: string, depart?: string): boolean {
  const a = jour(arrivee);
  const b = jour(depart);
  if (!a || !b) return false;
  return a.getUTCFullYear() !== b.getUTCFullYear() || b > ajouterMois(a, 12);
}

export function dateSejour(iso?: string, avecAnnee = false): string {
  if (!iso) return "—";
  const d = jour(iso);
  if (!d) return iso;
  return d.toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
    ...(avecAnnee ? { year: "numeric" as const } : {}),
  });
}

const unite = (n: number, singulier: string, pluriel = `${singulier}s`) =>
  `${n} ${n > 1 ? pluriel : singulier}`;

export function dureeSejour(arrivee?: string, depart?: string): string {
  const nuits = nombreNuits(arrivee, depart);
  if (nuits === 0) return "—";
  const { mois, jours } = calendrier(arrivee, depart);
  if (mois >= 12) {
    const ans = Math.floor(mois / 12);
    const reste = mois % 12;
    return unite(ans, "an") + (reste ? ` et ${reste} mois` : "");
  }
  if (mois >= 1) {
    return `${mois} mois` + (jours ? ` et ${unite(jours, "jour")}` : "");
  }
  return unite(nuits, "nuit");
}

export function estLongSejour(arrivee?: string, depart?: string): boolean {
  return calendrier(arrivee, depart).mois >= 1;
}

export function villeAdresse(adresse?: string): string {
  if (!adresse) return "";
  const morceaux = adresse
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  if (morceaux.length < 2) return "";
  return (morceaux[morceaux.length - 1] ?? "").replace(/^\d{4,5}\s+/, "");
}

export function nomCourtLogement(nom: string): string {
  return nom.replace(/^Appartement /, "").replace(/^Studio /, "");
}

export function dateNumerique(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}
