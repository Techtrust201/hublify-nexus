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

test("Autre prestation ouvre l'assistant mission avec logement et dates repris de la sélection", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const erreurs: string[] = [];
  page.on("pageerror", (e) => erreurs.push(String(e)));
  const ligne = await ouvrirPlanningMois(page);
  const plage = await selectionner(page, ligne, 3, 4);

  await page
    .getByRole("dialog", { name: "Nouvelle action" })
    .getByRole("button", { name: "Autre prestation" })
    .click();
  const assistant = page.getByTestId("assistant-mission");
  await expect(assistant).toBeVisible();
  await expect(assistant.getByRole("heading", { name: "Configurer la mission · Maintenance" })).toBeVisible();
  await expect(assistant.getByTestId("mission-etape-1")).toHaveAttribute("data-etat", "active");

  // Étape 1 : type, sous-type, description.
  await assistant.getByLabel("Sous-type").selectOption("Plomberie");
  await expect(assistant.getByRole("heading", { name: "Configurer la mission · Plomberie" })).toBeVisible();
  await assistant.getByLabel("Description").fill("fuite sous l'évier");
  await page.screenshot({ path: "/workspace/hublify-p6/captures/app-1-logement.png" });
  await assistant.getByRole("button", { name: /Valider et continuer/ }).click();

  // Étape 2 : dates reprises de la sélection.
  await expect(assistant.getByTestId("mission-etape-1")).toHaveAttribute("data-etat", "validee");
  await expect(assistant.getByLabel("Début de la période")).toHaveValue(plage.debut);
  await expect(assistant.getByLabel("Fin de la période")).toHaveValue(plage.fin);
  await expect(assistant.getByTestId("mission-resume-periode")).toContainText("Période de 2 jours");
  await page.screenshot({ path: "/workspace/hublify-p6/captures/app-2-periode.png" });
  await assistant.getByRole("button", { name: /Valider et continuer/ }).click();

  // Étape 3 : pas de tarif.
  await expect(assistant.getByText("Pas de tarif proposé")).toBeVisible();
  await page.screenshot({ path: "/workspace/hublify-p6/captures/app-3-paiement.png" });
  await assistant.getByRole("button", { name: /Valider et continuer/ }).click();

  // Étape 4 : consignes et création.
  await assistant.getByLabel("Consignes pour le prestataire").fill("clé chez la gardienne");
  await expect(assistant.getByTestId("mission-recap-type")).toHaveText("Maintenance · Plomberie");
  await page.screenshot({ path: "/workspace/hublify-p6/captures/app-4-consignes.png" });
  await assistant.getByTestId("mission-creer").click();
  await expect(assistant).toHaveCount(0);

  // La mission est écrite en base, un jour à la fois, avec la bonne méta.
  await expect
    .poll(() =>
      sql(
        `select count(*) from missions where titre = 'Plomberie' and jour in ('${plage.debut}','${plage.fin}') and description like '%fuite sous l''évier%'`,
      ),
    { timeout: 20_000 })
    .not.toBe("0");
  const lignes = sql(
    `select jour::text, titre, type_mission, assigne, ouverte, porteur, left(description, 120) from missions where titre = 'Plomberie' and description like '%fuite sous l''évier%' order by jour`,
  );
  console.log(lignes);
  expect(erreurs, erreurs.join("\n")).toEqual([]);
  await page.screenshot({ path: "/workspace/hublify-p6/captures/app-5-planning.png" });
});
