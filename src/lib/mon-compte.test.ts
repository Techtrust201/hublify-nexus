import { describe, expect, it } from "vitest";
import {
  carteProFormatValide,
  certification,
  decrireAppareil,
  descriptionEquipe,
  dirigeantConcordant,
  estSocieteInitial,
  formaterCartePro,
  lireReponseRegistre,
  masquerIban,
  ongletDepuisRecherche,
  tvaDepuisSiren,
} from "@/lib/mon-compte";

const base = {
  prenom: "Hugo",
  nom: "Portier",
  telephone: "0600000000",
  recto: true,
  verso: true,
  estSociete: true as boolean | null,
  raisonSociale: "TECH-TRUST AGENCY",
  siret: "94251277300014",
  detenteurCarteT: true,
  numeroAgrement: "CPI 0605 2025 000 041 218",
};

describe("certification", () => {
  it("valide les trois étapes et le statut pro", () => {
    expect(certification(base)).toEqual({
      identite: true,
      societe: true,
      cartePro: true,
      pro: true,
    });
  });
  it("identité incomplète sans verso ou sans téléphone", () => {
    expect(certification({ ...base, verso: false }).identite).toBe(false);
    expect(certification({ ...base, telephone: " " }).identite).toBe(false);
  });
  it("société refusée si SIRET invalide, raison sociale vide ou réponse Non", () => {
    expect(certification({ ...base, siret: "94251277300015" }).pro).toBe(false);
    expect(certification({ ...base, raisonSociale: "" }).societe).toBe(false);
    expect(certification({ ...base, estSociete: false }).societe).toBe(false);
  });
  it("carte pro : détenteur coché et format officiel", () => {
    expect(certification({ ...base, detenteurCarteT: false }).cartePro).toBe(false);
    expect(certification({ ...base, numeroAgrement: "CPI 123" }).cartePro).toBe(false);
  });
});

describe("carte professionnelle", () => {
  it("contrôle CPI + 16 chiffres, espaces et casse tolérés", () => {
    expect(carteProFormatValide("cpi0605 2025 000041218")).toBe(true);
    expect(carteProFormatValide("CPI 0605 2025 000 041 21")).toBe(false);
    expect(carteProFormatValide("0605 2025 000 041 218")).toBe(false);
  });
  it("met en forme un numéro valide et laisse un numéro invalide intact", () => {
    expect(formaterCartePro("cpi0605202500004121 8")).toBe("CPI 0605 2025 000 041 218");
    expect(formaterCartePro(" abc ")).toBe("abc");
  });
});

describe("TVA, IBAN, onglets", () => {
  it("calcule la clé de TVA depuis le SIREN", () => {
    expect(tvaDepuisSiren("942 512 773")).toBe(
      `FR${String((12 + 3 * (942512773 % 97)) % 97).padStart(2, "0")}942512773`,
    );
    expect(tvaDepuisSiren("404833048")).toBe("FR83404833048");
    expect(tvaDepuisSiren("123")).toBe("");
  });
  it("masque l'IBAN", () => {
    expect(masquerIban("FR76 3000 4000 0312 3456 7890 143")).toBe("FR76 •••• •••• 0143");
    expect(masquerIban("")).toBe("");
    expect(masquerIban("FR76")).toBe("••••");
  });
  it("onglets valides et onglet inconnu → Informations", () => {
    expect(ongletDepuisRecherche("secu")).toBe("secu");
    expect(ongletDepuisRecherche("fidelite")).toBe("fidelite");
    expect(ongletDepuisRecherche("ia")).toBe("ia");
    expect(ongletDepuisRecherche("simu")).toBe("infos");
    expect(ongletDepuisRecherche(undefined)).toBe("infos");
  });
  it("réponse société initiale déduite des données si jamais donnée", () => {
    expect(estSocieteInitial(null, "", "")).toBe(false);
    expect(estSocieteInitial(null, "SCI X", "")).toBe(true);
    expect(estSocieteInitial(false, "SCI X", "")).toBe(false);
  });
});

describe("registre des entreprises", () => {
  const reponse = {
    results: [
      {
        siren: "942512773",
        nom_raison_sociale: "TECH-TRUST AGENCY",
        nom_complet: "TECH-TRUST AGENCY (TECHTRUST)",
        etat_administratif: "A",
        date_creation: "2025-03-26",
        activite_principale: "62.01Z",
        siege: {
          siret: "94251277300014",
          adresse: "14 RUE RENE DUNAN 06400 CANNES",
          etat_administratif: "A",
        },
        matching_etablissements: [],
        dirigeants: [{ nom: "PORTIER", prenoms: "HUGO" }, { denomination: "HP GROUP" }],
      },
    ],
  };
  it("lit l'entreprise et le siège correspondant au SIRET", () => {
    expect(lireReponseRegistre(reponse, "942 512 773 00014")).toEqual({
      siren: "942512773",
      siret: "94251277300014",
      nom: "TECH-TRUST AGENCY",
      adresse: "14 RUE RENE DUNAN 06400 CANNES",
      naf: "62.01Z",
      creation: "2025-03-26",
      active: true,
      dirigeants: ["HUGO PORTIER", "HP GROUP"],
    });
  });
  it("SIREN connu mais établissement absent → siret vide", () => {
    expect(lireReponseRegistre(reponse, "94251277300022")?.siret).toBe("");
  });
  it("aucun résultat pour ce SIREN → null ; réponse mal formée → null", () => {
    expect(lireReponseRegistre(reponse, "40483304800010")).toBeNull();
    expect(lireReponseRegistre({ oops: 1 }, "94251277300014")).toBeNull();
    expect(lireReponseRegistre(null, "94251277300014")).toBeNull();
  });
  it("entreprise radiée ou établissement fermé → inactive", () => {
    const r = structuredClone(reponse);
    r.results[0]!.etat_administratif = "C";
    expect(lireReponseRegistre(r, "94251277300014")?.active).toBe(false);
    const f = structuredClone(reponse);
    f.results[0]!.siege.etat_administratif = "F";
    expect(lireReponseRegistre(f, "94251277300014")?.active).toBe(false);
  });
  it("concordance du dirigeant, accents et casse ignorés", () => {
    expect(dirigeantConcordant(["HUGO PORTIER"], "Hugo", "Portier")).toBe(true);
    expect(dirigeantConcordant(["Hélène DE LA TOUR"], "helene", "de la Tour")).toBe(true);
    expect(dirigeantConcordant(["HUGO PORTIER"], "Paul", "Portier")).toBe(false);
    expect(dirigeantConcordant(["HUGO PORTIERS"], "Hugo", "Portier")).toBe(false);
    expect(dirigeantConcordant(["HUGO PORTIER"], "Hugo", "")).toBe(false);
  });
});

describe("decrireAppareil", () => {
  it("reconnaît navigateur et système", () => {
    expect(
      decrireAppareil(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15",
      ),
    ).toBe("Safari · Mac");
    expect(
      decrireAppareil("Mozilla/5.0 (Windows NT 10.0) Chrome/130.0 Safari/537.36 Edg/130.0"),
    ).toBe("Edge · Windows");
    expect(decrireAppareil("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari/604.1")).toBe(
      "Safari · iPhone / iPad",
    );
    expect(decrireAppareil(null)).toBe("Navigateur");
  });
});

describe("descriptionEquipe", () => {
  it("affiche l'espace réel et le rôle, jamais un nom figé", () => {
    expect(
      descriptionEquipe({
        roleId: "administrateur",
        role: "Administrateur",
        orgNom: "Redris",
        droits: ["gerer-equipe"],
      }),
    ).toEqual({ texte: "Vous administrez l’espace « Redris ».", gereEquipe: true });
    const membre = descriptionEquipe({
      roleId: "gestionnaire",
      role: "Gestionnaire",
      orgNom: " Tech Trust ",
      droits: [],
    });
    expect(membre.texte).toBe(
      "Vous faites partie de l’équipe de l’espace « Tech Trust », en tant que gestionnaire.",
    );
    expect(membre.gereEquipe).toBe(false);
    expect(
      descriptionEquipe({ roleId: "gestionnaire", role: "Gestionnaire", orgNom: "", droits: [] })
        .texte,
    ).not.toMatch(/THIERRY/);
  });
});
