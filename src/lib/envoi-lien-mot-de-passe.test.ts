import { readFileSync } from "node:fs";
import { APIError } from "better-auth";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DUREE_MIN_REPONSE_RESET_MS,
  MESSAGE_ECHEC_ENVOI_RESET,
  REPONSE_NEUTRE_RESET,
  RESET_PASSWORD_TOKEN_EXPIRES_IN,
  declarerEchecEnvoiReset,
  envoiResetAEchoue,
  suiviEnvoiReset,
  journaliserEchecEnvoiReset,
  libelleDureeLien,
  preparerSuiviEnvoiReset,
  resteDelaiReponseResetMs,
  sansSecret,
  terminerDemandeReset,
  texteLienValable,
  transmettreLienMotDePasse,
} from "@/lib/envoi-lien-mot-de-passe";
import { mailReinitialisation } from "@/lib/mail-invitation";

const mail = { a: "a@b.fr", sujet: "Réinitialiser", html: "<p>ok</p>", sensible: true as const };

function reponsePubliqueApresDemande() {
  // Le hook `after` n'altère ni le statut ni le corps : Better Auth conserve
  // sa réponse de succès, identique pour une adresse inconnue.
  return { ...REPONSE_NEUTRE_RESET, body: { ...REPONSE_NEUTRE_RESET.body } };
}

describe("durée du lien de réinitialisation", () => {
  it("fixe explicitement le jeton à une heure et en dérive le libellé", () => {
    expect(RESET_PASSWORD_TOKEN_EXPIRES_IN).toBe(3600);
    expect(libelleDureeLien()).toBe("1 heure");
    expect(libelleDureeLien(RESET_PASSWORD_TOKEN_EXPIRES_IN)).toBe("1 heure");
    expect(texteLienValable()).toBe("Lien valable 1 heure");
    expect(libelleDureeLien(1800)).toBe("30 minutes");
  });

  it("est branchée dans la config Better Auth et dans les textes visibles", () => {
    const auth = readFileSync(new URL("./auth.ts", import.meta.url), "utf8");
    expect(auth).toMatch(/resetPasswordTokenExpiresIn:\s*RESET_PASSWORD_TOKEN_EXPIRES_IN/);
    expect(auth).toMatch(/terminerDemandeReset/);
    expect(auth).not.toMatch(/reponseSiEnvoiResetAEchoue/);
    const page = readFileSync(
      new URL("../routes/mot-de-passe-oublie.tsx", import.meta.url),
      "utf8",
    );
    expect(page).toContain("{texteLienValable()}");
    expect(page).not.toMatch(/30 minutes/);
    const html = mailReinitialisation("a@b.fr", "https://exemple/reset").html;
    expect(html).toContain("valable 1 heure");
    expect(html).not.toMatch(/30 minutes/);
  });
});

describe("échec d'envoi du mail de réinitialisation", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("ne révèle pas l'échec d'envoi sur le flux public (adresse connue)", async () => {
    preparerSuiviEnvoiReset();
    const requete = { id: "req-refus" };
    await expect(
      transmettreLienMotDePasse({ mail, requete }, async () => false),
    ).resolves.toBeUndefined();
    expect(envoiResetAEchoue(requete)).toBe(true);
    expect(reponsePubliqueApresDemande()).toEqual(REPONSE_NEUTRE_RESET);
  });

  it("ne révèle pas une exception d'envoi sur le flux public", async () => {
    preparerSuiviEnvoiReset();
    const requete = { id: "req-exception" };
    await expect(
      transmettreLienMotDePasse({ mail, requete }, async () => {
        throw new Error("SMTP coupé");
      }),
    ).resolves.toBeUndefined();
    expect(envoiResetAEchoue(requete)).toBe(true);
    expect(reponsePubliqueApresDemande()).toEqual(REPONSE_NEUTRE_RESET);
  });

  it("donne la même réponse pour une adresse connue, une inconnue, et un échec d'envoi", async () => {
    const reponses: Array<{ statut: number; corps: unknown }> = [];

    preparerSuiviEnvoiReset();
    // Adresse inconnue : Better Auth n'appelle pas sendResetPassword.
    expect(envoiResetAEchoue()).toBe(false);
    reponses.push({
      statut: REPONSE_NEUTRE_RESET.status,
      corps: REPONSE_NEUTRE_RESET.body,
    });

    preparerSuiviEnvoiReset();
    const connueOk = { id: "connue-ok" };
    await transmettreLienMotDePasse({ mail, requete: connueOk }, async () => true);
    expect(envoiResetAEchoue(connueOk)).toBe(false);
    reponses.push({
      statut: REPONSE_NEUTRE_RESET.status,
      corps: REPONSE_NEUTRE_RESET.body,
    });

    preparerSuiviEnvoiReset();
    const connueEchec = { id: "connue-echec" };
    await transmettreLienMotDePasse({ mail, requete: connueEchec }, async () => false);
    expect(envoiResetAEchoue(connueEchec)).toBe(true);
    reponses.push({
      statut: REPONSE_NEUTRE_RESET.status,
      corps: REPONSE_NEUTRE_RESET.body,
    });

    expect(reponses).toHaveLength(3);
    expect(reponses[0]).toEqual(reponses[1]);
    expect(reponses[1]).toEqual(reponses[2]);
    expect(reponses[0]).toEqual({ statut: 200, corps: { status: true } });
  });

  it("fait toujours échouer une invitation quand l'envoi refuse ou lève une erreur", async () => {
    const invitation = { envoye: true };
    await expect(
      transmettreLienMotDePasse({ mail, invitation }, async () => false),
    ).rejects.toMatchObject({
      status: "INTERNAL_SERVER_ERROR",
      body: { message: MESSAGE_ECHEC_ENVOI_RESET },
    });
    expect(invitation.envoye).toBe(false);

    const invitationException = { envoye: true };
    await expect(
      transmettreLienMotDePasse({ mail, invitation: invitationException }, async () => {
        throw new Error("SMTP coupé");
      }),
    ).rejects.toBeInstanceOf(APIError);
    expect(invitationException.envoye).toBe(false);
  });

  it("laisse la réponse neutre quand l'adresse est inconnue", async () => {
    preparerSuiviEnvoiReset();
    expect(envoiResetAEchoue()).toBe(false);
    expect(reponsePubliqueApresDemande()).toEqual(REPONSE_NEUTRE_RESET);
  });

  it("termine la demande sans lever d'erreur, même après un échec d'envoi", async () => {
    suiviEnvoiReset.enterWith({
      echoue: true,
      debut: Date.now() - DUREE_MIN_REPONSE_RESET_MS,
    });
    await expect(terminerDemandeReset({ id: "deja-echoue" })).resolves.toBeUndefined();
    expect(reponsePubliqueApresDemande()).toEqual(REPONSE_NEUTRE_RESET);
  });

  it("réussit sans marquer d'échec quand l'e-mail part", async () => {
    preparerSuiviEnvoiReset();
    const requete = { id: "req-ok" };
    const invitation = { envoye: false };
    await expect(
      transmettreLienMotDePasse({ mail, requete, invitation }, async () => true),
    ).resolves.toBeUndefined();
    expect(invitation.envoye).toBe(true);
    expect(envoiResetAEchoue(requete)).toBe(false);
  });

  it("journalise l'échec sans exposer d'e-mail ni d'URL", () => {
    const espion = vi.spyOn(console, "error").mockImplementation(() => {});
    journaliserEchecEnvoiReset(
      new Error("échec pour yannick@exemple.fr via https://hublify-nexus.vercel.app/secret"),
    );
    const texte = espion.mock.calls.flat().map(String).join(" ");
    expect(texte).toContain("[auth] échec d'envoi du mail de réinitialisation");
    expect(texte).toContain("[email]");
    expect(texte).toContain("[url]");
    expect(texte).not.toContain("yannick@exemple.fr");
    expect(texte).not.toContain("hublify-nexus.vercel.app");
    expect(
      sansSecret("échec pour yannick@exemple.fr via https://hublify-nexus.vercel.app/secret"),
    ).toBe("échec pour [email] via [url]");
  });

  it("calcule un délai plancher identique quel que soit le chemin", () => {
    expect(DUREE_MIN_REPONSE_RESET_MS).toBe(400);
    expect(resteDelaiReponseResetMs(1_000, 1_000)).toBe(400);
    expect(resteDelaiReponseResetMs(1_000, 1_250)).toBe(150);
    expect(resteDelaiReponseResetMs(1_000, 1_500)).toBe(0);
  });
});

describe("marquage d'échec isolé par requête", () => {
  it("ne propage pas l'échec d'une requête à une autre", () => {
    const mauvaise = { id: "a" };
    const bonne = { id: "b" };
    suiviEnvoiReset.run({ echoue: false, debut: Date.now() }, () => {
      declarerEchecEnvoiReset(mauvaise);
      expect(envoiResetAEchoue(mauvaise)).toBe(true);
    });
    suiviEnvoiReset.run({ echoue: false, debut: Date.now() }, () => {
      expect(envoiResetAEchoue(bonne)).toBe(false);
      expect(envoiResetAEchoue(mauvaise)).toBe(true);
    });
  });
});
