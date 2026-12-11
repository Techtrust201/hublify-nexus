/**
 * Sur ordinateur (≥ 900 px), chaque section de la vitrine tient dans un écran : on applique
 * un `zoom` CSS calculé, comme dans la maquette validée. Les règles vont dans une feuille
 * `<style id="lp-ajustement">` : aucun attribut géré par React n'est modifié (pas d'écart
 * d'hydratation). La fonction est autonome : elle est aussi sérialisée dans un script en ligne
 * exécuté avant le premier affichage, pour éviter tout décalage de mise en page.
 */
export function ajusterSectionsVitrine(): void {
  const doc = document;
  let feuille = doc.getElementById("lp-ajustement");
  if (!feuille) {
    feuille = doc.createElement("style");
    feuille.id = "lp-ajustement";
    doc.head.appendChild(feuille);
  }
  const f = feuille;
  f.textContent = "";
  const largeur = window.innerWidth;
  const hauteur = doc.documentElement.clientHeight - 65;
  if (largeur < 900) return;
  const sections = Array.prototype.slice.call(
    doc.querySelectorAll(".lp main > section.scr"),
  ) as HTMLElement[];
  const regles: string[] = [];
  sections.forEach((s, i) => {
    const sel = `.lp main > section.scr:nth-of-type(${i + 1})`;
    const hero = s.classList.contains("hero");
    const cibles = hero ? `${sel} > .hero-in, ${sel} > .hero-more` : `${sel} > :first-child`;
    const elements = (
      hero ? [s.querySelector(".hero-in"), s.querySelector(".hero-more")] : [s.firstElementChild]
    ).filter(Boolean) as Element[];
    const appliquer = (z: number) => {
      regles[i] = `${cibles}{zoom:${z};${z < 1 ? `max-width:${1440 / z}px;` : ""}}`;
      f.textContent = regles.join("");
    };
    const mesure = () => elements.reduce((a, e) => a + e.getBoundingClientRect().height, 0);
    let z = Math.max(1, Math.min(1.35, largeur / 1440, hauteur / 800));
    appliquer(z);
    while (mesure() > hauteur && z > 0.66) {
      z = Math.round((z - 0.03) * 100) / 100;
      appliquer(z);
    }
  });
}
