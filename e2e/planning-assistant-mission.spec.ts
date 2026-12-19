import { execFileSync } from "node:child_process";
import { expect, test, type Locator, type Page } from "@playwright/test";

const MOT_DE_PASSE = process.env["DEMO_AUTH_PASSWORD"] ?? "";

test.skip(!process.env["DATABASE_URL"], "DATABASE_URL absent");

async function connecter(page: Page) {
  const reponse = await page.request.post("/api/auth/sign-in/email", {
    data: { email: "contact@tech-trust.fr", password: MOT_DE_PASSE },
  });
  expect(reponse.ok(), "connexion gestionnaire").toBeTruthy();
}

async function pointLibre(ligne: Locator, index: number) {
  const point = await ligne.evaluate((el, i) => {
    const c = el.querySelectorAll<HTMLElement>("[data-jour]")[i];
    if (!c) return null;
    const r = c.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const milieu = (r.top + r.bottom) / 2;
    const ys: number[] = [];
    for (let dy = 0; milieu + dy < r.bottom - 2 || milieu - dy > r.top + 2; dy += 4) {
      ys.push(milieu + dy, milieu - dy);
    }
    for (const y of ys) {
      if (y <= r.top + 2 || y >= r.bottom - 2) continue;
      const cible = document.elementFromPoint(x, y);
      if (cible && c.contains(cible) && !cible.closest("button, a")) return { x, y };
    }
    return null;
  }, index);
  expect(point, `point libre dans la case ${index}`).not.toBeNull();
  return point as { x: number; y: number };
}

async function selectionner(page: Page, ligne: Locator, de: number, a: number) {
  const jours = await ligne.evaluate((el) =>
    [...el.querySelectorAll<HTMLElement>("[data-jour]")].map((c) => c.dataset["jour"] ?? ""),
  );
  const depart = await pointLibre(ligne, de);
  const arrivee = await pointLibre(ligne, a);
  await page.mouse.move(depart.x, depart.y);
  await page.mouse.down();
  await page.mouse.move(arrivee.x, arrivee.y, { steps: 8 });
  await page.mouse.up();
  return { debut: jours[de]!, fin: jours[a]! };
}

async function ouvrirPlanningMois(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await connecter(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Mois", exact: true }).first().click();
  const ligne = page.locator("[data-ligne-planning]").first();
  await expect(ligne).toBeVisible({ timeout: 20_000 });
  await ligne.scrollIntoViewIfNeeded();
  return ligne;
}

function sql(requete: string) {
  return execFileSync("psql", [process.env["DATABASE_URL"]!, "-At", "-c", requete], {
    encoding: "utf8",
  }).trim();
}

const ORG = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";

function nettoyer() {
  sql(
    `delete from public.fichiers_deposes f where f.org_id = '${ORG}' and f.contexte = 'mission' and exists (select 1 from public.missions m where m.org_id = f.org_id and m.id = f.ref_id and m.description like '%e2e-p6%')`,
  );
  sql(`delete from public.missions where org_id = '${ORG}' and description like '%e2e-p6%'`);
  sql(`delete from public.reservations_dossier where org_id = '${ORG}' and id like 'e2e-p6-%'`);
}

test("Autre prestation ouvre l'assistant mission avec logement et dates repris de la sélection", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const erreurs: string[] = [];
  page.on("pageerror", (e) => erreurs.push(String(e)));
  const ligne = await ouvrirPlanningMois(page);
  // Après le 10 : le séjour de démonstration de Jean Martin (colette) finit le 10 décembre 2026.
  const plage = await selectionner(page, ligne, 12, 13);

  await page
    .getByRole("dialog", { name: "Nouvelle action" })
    .getByRole("button", { name: "Autre prestation" })
    .click();
  const assistant = page.getByTestId("assistant-mission");
  await expect(assistant).toBeVisible();
  await expect(
    assistant.getByRole("heading", { name: "Configurer la mission · Maintenance" }),
  ).toBeVisible();
  await expect(assistant.getByTestId("mission-etape-1")).toHaveAttribute("data-etat", "active");

  // Étape 1 : type, sous-type, description.
  await assistant.getByLabel("Sous-type").selectOption("Plomberie");
  await expect(
    assistant.getByRole("heading", { name: "Configurer la mission · Plomberie" }),
  ).toBeVisible();
  await assistant.getByLabel("Description").fill("e2e-p6 fuite sous l'évier");
  await assistant.getByRole("button", { name: /Valider et continuer/ }).click();

  // Étape 2 : dates reprises de la sélection.
  await expect(assistant.getByTestId("mission-etape-1")).toHaveAttribute("data-etat", "validee");
  await expect(assistant.getByLabel("Début de la période")).toHaveValue(plage.debut);
  await expect(assistant.getByLabel("Fin de la période")).toHaveValue(plage.fin);
  await expect(assistant.getByTestId("mission-resume-periode")).toContainText("Période de 2 jours");
  await assistant.getByRole("button", { name: /Valider et continuer/ }).click();

  // Étape 3 : pas de tarif.
  await expect(assistant.getByText("Pas de tarif proposé")).toBeVisible();
  await assistant.getByRole("button", { name: /Valider et continuer/ }).click();

  // Étape 4 : consignes et création.
  await assistant.getByLabel("Consignes pour le prestataire").fill("clé chez la gardienne");
  await expect(assistant.getByTestId("mission-recap-type")).toHaveText("Maintenance · Plomberie");
  await assistant.getByTestId("mission-creer").click();
  await expect(assistant).toHaveCount(0);

  // La mission est écrite en base, un jour à la fois, avec la bonne méta.
  const requete = `select jour::text || '|' || titre || '|' || type_mission || '|' || ouverte || '|' || porteur || '|' || (description like '%"typeLibre":"Plomberie"%') from public.missions where org_id = '${ORG}' and description like '%e2e-p6 fuite%' order by jour`;
  try {
    await expect.poll(() => sql(requete).split("\n").length, { timeout: 20_000 }).toBe(2);
    expect(sql(requete).split("\n")).toEqual([
      `${plage.debut}|Plomberie|Maintenance|false|prestataire|true`,
      `${plage.fin}|Plomberie|Maintenance|false|prestataire|true`,
    ]);
    expect(
      sql(
        `select count(*) from public.missions where org_id = '${ORG}' and description like 'e2e-p6 fuite sous l''évier%clé chez la gardienne%'`,
      ),
    ).toBe("2");
  } finally {
    nettoyer();
  }
  expect(erreurs, erreurs.join("\n")).toEqual([]);
});

test("signale un chevauchement avec une réservation, puis propose la mission sur le marketplace", async ({
  page,
}) => {
  test.setTimeout(120_000);
  nettoyer();
  try {
    const ligne = await ouvrirPlanningMois(page);
    const bienId = (await ligne.getAttribute("data-ligne-planning"))!;
    // Deux séjours : du 10 au 14 décembre 2026 et du 16 au 18 (nuits), libre ensuite.
    for (const [id, arrivee, depart] of [
      ["e2e-p6-a", "2026-12-10", "2026-12-14"],
      ["e2e-p6-b", "2026-12-16", "2026-12-18"],
    ] as const) {
      sql(
        `insert into public.reservations_dossier (org_id, id, bien_id, occupant, arrivee, depart) values ('${ORG}', '${id}', '${bienId}', 'Voyageur ${id}', '${arrivee}', '${depart}')`,
      );
    }
    await page.reload();
    await page.getByRole("button", { name: "Mois", exact: true }).first().click();
    const ligne2 = page.locator(`[data-ligne-planning="${bienId}"]`);
    await expect(ligne2).toBeVisible({ timeout: 20_000 });
    await ligne2.scrollIntoViewIfNeeded();
    const plage = await selectionner(page, ligne2, 20, 21);
    expect(plage).toEqual({ debut: "2026-12-21", fin: "2026-12-22" });

    await page
      .getByRole("dialog", { name: "Nouvelle action" })
      .getByRole("button", { name: "Autre prestation" })
      .click();
    const assistant = page.getByTestId("assistant-mission");
    await assistant.getByLabel("Description").fill("e2e-p6 ampoule");
    await assistant.getByRole("button", { name: /Valider et continuer/ }).click();

    // « Entre les deux réservations » (maquette) : au départ du dernier séjour ; sans
    // séjour suivant, le créneau s'arrête le jour même à 18:00.
    await assistant.getByTestId("mission-entre-reservations").click();
    await expect(assistant.getByLabel("Début de la période")).toHaveValue("2026-12-18");
    await expect(assistant.getByLabel("Fin de la période")).toHaveValue("2026-12-18");
    await expect(assistant.getByLabel("Heure de fin")).toHaveValue("18:00");

    // Début le 17 : recouvre le séjour du 16 au 18, on ne peut pas continuer.
    await assistant.getByLabel("Début de la période").fill("2026-12-17");
    await expect(assistant.getByTestId("mission-conflit")).toContainText("Voyageur e2e-p6-b");
    await assistant.getByRole("button", { name: /Valider et continuer/ }).click();
    await expect(assistant.getByTestId("mission-etape-2")).toHaveAttribute("data-etat", "active");
    await expect(assistant.getByRole("alert").first()).toContainText("recouvre");

    // On revient entre les réservations, tarif de 80 €, proposé sur le marketplace.
    await assistant.getByTestId("mission-entre-reservations").click();
    await expect(assistant.getByLabel("Début de la période")).toHaveValue("2026-12-18");
    await assistant.getByRole("button", { name: /Valider et continuer/ }).click();
    await assistant.getByLabel("Tarif indicatif").fill("80");
    await assistant.getByRole("button", { name: /Valider et continuer/ }).click();
    await assistant.getByLabel("Consignes pour le prestataire").fill("e2e-p6 consignes");
    await assistant.getByTestId("mission-marketplace").click();
    await expect(assistant).toHaveCount(0);

    await expect
      .poll(
        () =>
          sql(
            `select count(*) from public.missions where org_id = '${ORG}' and description like '%e2e-p6 ampoule%'`,
          ),
        { timeout: 20_000 },
      )
      .toBe("1");
    const lignes = sql(
      `select jour::text || '|' || ouverte || '|' || assigne || '|' || coalesce(tarif_manuel_centimes::text, '-') from public.missions where org_id = '${ORG}' and description like '%e2e-p6 ampoule%' order by jour`,
    ).split("\n");
    expect(lignes).toEqual(["2026-12-18|true|Non assigné|8000"]);
  } finally {
    nettoyer();
  }
});

// PNG 1×1 transparent.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

test("Ménage : assistant en 6 étapes, série hebdomadaire et photo pour le prestataire", async ({
  page,
}) => {
  test.setTimeout(150_000);
  nettoyer();
  const erreurs: string[] = [];
  page.on("pageerror", (e) => erreurs.push(String(e)));
  try {
    const ligne = await ouvrirPlanningMois(page);
    const plage = await selectionner(page, ligne, 12, 12);
    await page
      .getByRole("dialog", { name: "Nouvelle action" })
      .getByRole("button", { name: "Ménage", exact: true })
      .click();
    const assistant = page.getByTestId("assistant-mission");
    await expect(assistant).toBeVisible();
    await expect(assistant.getByText("Étape 1 sur 6")).toBeVisible();
    await expect(assistant.getByLabel("Type de prestation")).toHaveCount(0);
    const suivant = () => assistant.getByRole("button", { name: /Valider et continuer/ }).click();
    await suivant();

    // Période : créneau 11:00–15:00 par défaut.
    await expect(assistant.getByLabel("Heure de début")).toHaveValue("11:00");
    await expect(assistant.getByLabel("Heure de fin")).toHaveValue("15:00");
    await suivant();
    await assistant.getByLabel("Lits à préparer").fill("2");
    await suivant();
    await expect(assistant.getByLabel("Emplacement du linge")).toBeVisible();
    await suivant();

    // Prestataire et paiement : récurrence chaque semaine sur 3 semaines.
    const fin = new Date(`${plage.debut}T12:00:00Z`);
    fin.setUTCDate(fin.getUTCDate() + 21);
    const finIso = fin.toISOString().slice(0, 10);
    await assistant.getByRole("button", { name: "Mission récurrente" }).click();
    await assistant.getByLabel("Fréquence").selectOption("7");
    await assistant.getByLabel("Jusqu'au").fill(finIso);
    await expect(assistant.getByTestId("mission-resume-recurrence")).toContainText(
      "4 passages : chaque",
    );
    await expect(assistant.getByTestId("mission-resume-recurrence")).toContainText(
      "de 11:00 à 15:00",
    );
    await suivant();

    // Consignes, avec une photo.
    await expect(assistant.getByText("Étape 6 sur 6")).toBeVisible();
    await assistant.getByLabel("Consignes pour le prestataire").fill("e2e-p6 ménage série");
    await assistant
      .getByLabel("Photo pour le prestataire")
      .setInputFiles({ name: "boite-a-cles.png", mimeType: "image/png", buffer: PNG });
    await expect(assistant.getByTestId("mission-photos").locator("img")).toHaveCount(1);
    await assistant.getByTestId("mission-creer").click();
    await expect(assistant).toHaveCount(0);
    await expect(page.getByText("Série créée : 4 passages.")).toBeVisible();

    const requete = `select jour::text || '|' || type_mission || '|' || (description like '%"serie":"serie-%') from public.missions where org_id = '${ORG}' and description like '%e2e-p6 ménage série%' order by jour`;
    await expect.poll(() => sql(requete).split("\n").length, { timeout: 20_000 }).toBe(4);
    const lignes = sql(requete).split("\n");
    expect(lignes[0]).toBe(`${plage.debut}|Menage|true`);
    expect(lignes[3]).toBe(`${finIso}|Menage|true`);
    // La photo est déposée sur le premier passage et référencée par chacun.
    await expect
      .poll(
        () =>
          sql(
            `select count(*) from public.missions m where m.org_id = '${ORG}' and m.description like '%e2e-p6 ménage série%' and m.description like '%photosConsignes%' and exists (select 1 from public.fichiers_deposes f where f.org_id = m.org_id and position(f.id in m.description) > 0)`,
          ),
        { timeout: 30_000 },
      )
      .toBe("4");
  } finally {
    nettoyer();
  }
  expect(erreurs, erreurs.join("\n")).toEqual([]);
});

test("« Supprimer la série » retire les passages à venir de la série", async ({ page }) => {
  test.setTimeout(150_000);
  nettoyer();
  try {
    const ligne = await ouvrirPlanningMois(page);
    await page.getByRole("button", { name: "Suivant", exact: true }).click();
    const plage = await selectionner(page, ligne, 12, 12);
    await page
      .getByRole("dialog", { name: "Nouvelle action" })
      .getByRole("button", { name: "Ménage", exact: true })
      .click();
    const assistant = page.getByTestId("assistant-mission");
    const suivant = () => assistant.getByRole("button", { name: /Valider et continuer/ }).click();
    await suivant();
    await suivant();
    await suivant();
    await suivant();
    const fin = new Date(`${plage.debut}T12:00:00Z`);
    fin.setUTCDate(fin.getUTCDate() + 14);
    const finIso = fin.toISOString().slice(0, 10);
    await assistant.getByRole("button", { name: "Mission récurrente" }).click();
    await assistant.getByLabel("Fréquence").selectOption("7");
    await assistant.getByLabel("Jusqu'au").fill(finIso);
    await expect(assistant.getByTestId("mission-resume-recurrence")).toContainText("3 passages");
    await suivant();
    await assistant.getByLabel("Consignes pour le prestataire").fill("e2e-p6 série à supprimer");
    await assistant.getByTestId("mission-creer").click();
    await expect(assistant).toHaveCount(0);

    const compte = `select count(*) from public.missions where org_id = '${ORG}' and description like '%e2e-p6 série à supprimer%'`;
    await expect.poll(() => sql(compte), { timeout: 20_000 }).toBe("3");

    // Ouvre le premier passage dans le panneau de détail, puis supprime la série.
    const caseJour = ligne.locator(`[data-jour="${plage.debut}"]`);
    await caseJour.locator('button[title^="Ménage"]').first().click();
    const supprimerSerie = page.getByTestId("mission-supprimer-serie");
    await expect(supprimerSerie).toBeVisible();
    await supprimerSerie.click();
    const confirmation = page.getByRole("dialog", { name: "Supprimer la série ?" });
    await expect(confirmation).toContainText("3 passages à venir");
    await confirmation.getByRole("button", { name: "Supprimer la série" }).click();
    await expect.poll(() => sql(compte), { timeout: 20_000 }).toBe("0");
  } finally {
    nettoyer();
  }
});

test("Ménage : récurrence personnalisée (toutes les 2 semaines, lundi et jeudi)", async ({
  page,
}) => {
  test.setTimeout(150_000);
  nettoyer();
  try {
    const ligne = await ouvrirPlanningMois(page);
    const plage = await selectionner(page, ligne, 12, 12);
    await page
      .getByRole("dialog", { name: "Nouvelle action" })
      .getByRole("button", { name: "Ménage", exact: true })
      .click();
    const assistant = page.getByTestId("assistant-mission");
    const suivant = () => assistant.getByRole("button", { name: /Valider et continuer/ }).click();
    await suivant();
    await suivant();
    await suivant();
    await suivant();
    const fin = new Date(`${plage.debut}T12:00:00Z`);
    fin.setUTCDate(fin.getUTCDate() + 42);
    const finIso = fin.toISOString().slice(0, 10);
    await assistant.getByRole("button", { name: "Mission récurrente" }).click();
    await assistant.getByLabel("Fréquence").selectOption("P");
    await assistant.getByLabel("Toutes les N").fill("2");
    await assistant.getByLabel("Unité de récurrence").selectOption("semaine");
    await assistant.getByLabel("Lundi").check({ force: true });
    await assistant.getByLabel("Jeudi").check({ force: true });
    await assistant.getByLabel("Jusqu'au").fill(finIso);
    const resume = assistant.getByTestId("mission-resume-recurrence");
    await expect(resume).toContainText("toutes les 2 semaines, le lundi, jeudi");
    const n = Number(/^(\d+) passage/.exec((await resume.textContent()) ?? "")?.[1]);
    expect(n).toBeGreaterThanOrEqual(2);
    await suivant();
    await assistant.getByLabel("Consignes pour le prestataire").fill("e2e-p6 série perso");
    await assistant.getByTestId("mission-creer").click();
    await expect(assistant).toHaveCount(0);
    const requete = `select jour::text, extract(isodow from jour)::int from public.missions where org_id = '${ORG}' and description like '%e2e-p6 série perso%' order by jour`;
    await expect.poll(() => sql(requete).split("\n").length, { timeout: 20_000 }).toBe(n);
    const jours = sql(requete)
      .split("\n")
      .map((l) => Number(l.split("|")[1]));
    expect(jours.every((j) => j === 1 || j === 4)).toBe(true);
  } finally {
    nettoyer();
  }
});

test("Ménage : récurrence mensuelle, le dernier vendredi du mois, et le 31 des mois courts", async ({
  page,
}) => {
  test.setTimeout(150_000);
  nettoyer();
  try {
    const ligne = await ouvrirPlanningMois(page);
    const plage = await selectionner(page, ligne, 12, 12);
    await page
      .getByRole("dialog", { name: "Nouvelle action" })
      .getByRole("button", { name: "Ménage", exact: true })
      .click();
    const assistant = page.getByTestId("assistant-mission");
    const suivant = () => assistant.getByRole("button", { name: /Valider et continuer/ }).click();
    await suivant();
    await suivant();
    await suivant();
    await suivant();
    const fin = new Date(`${plage.debut}T12:00:00Z`);
    fin.setUTCMonth(fin.getUTCMonth() + 4);
    const finIso = fin.toISOString().slice(0, 10);
    await assistant.getByRole("button", { name: "Mission récurrente" }).click();
    await assistant.getByLabel("Fréquence").selectOption("P");
    await assistant.getByLabel("Unité de récurrence").selectOption("mois");
    await assistant.getByLabel("Jusqu'au").fill(finIso);
    const resume = assistant.getByTestId("mission-resume-recurrence");
    const mois = assistant.getByTestId("mission-recurrence-mois");

    // Le N du mois : le 31, avec le choix explicite pour les mois qui n'en ont pas.
    await mois.getByLabel("Jour du mois (1 à 31)").fill("31");
    await expect(resume).toContainText("le 31 de chaque mois (à défaut, le dernier jour du mois)");
    await mois.getByLabel("Les mois où ce jour n'existe pas").selectOption("sauter");
    await expect(resume).toContainText("pas de passage les mois où ce jour n'existe pas");

    // Le Ne jour de semaine : le dernier vendredi.
    await mois
      .getByRole("button", { name: /^Le .+ du mois$/ })
      .nth(1)
      .click();
    await mois.getByLabel("Rang dans le mois").selectOption("-1");
    await mois.getByLabel("Jour de la semaine du mois").selectOption("5");
    await expect(mois.getByLabel("Les mois où ce jour n'existe pas")).toHaveCount(0);
    await expect(resume).toContainText("le dernier vendredi de chaque mois");
    const n = Number(/^(\d+) passage/.exec((await resume.textContent()) ?? "")?.[1]);
    expect(n).toBeGreaterThanOrEqual(3);
    await suivant();
    await assistant.getByLabel("Consignes pour le prestataire").fill("e2e-p6 série mensuelle");
    await assistant.getByTestId("mission-creer").click();
    await expect(assistant).toHaveCount(0);
    const requete = `select extract(isodow from jour)::int, (extract(month from jour + 7) <> extract(month from jour))::int from public.missions where org_id = '${ORG}' and description like '%e2e-p6 série mensuelle%' order by jour`;
    await expect.poll(() => sql(requete).split("\n").length, { timeout: 20_000 }).toBe(n);
    // Chaque passage est un vendredi, et le dernier de son mois.
    expect(
      sql(requete)
        .split("\n")
        .every((l) => l.trim() === "5|1"),
    ).toBe(true);
  } finally {
    nettoyer();
  }
});
