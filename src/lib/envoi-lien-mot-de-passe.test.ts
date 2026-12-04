import { readFileSync } from "node:fs";
import { APIError } from "better-auth";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MESSAGE_ECHEC_ENVOI_RESET,
  RESET_PASSWORD_TOKEN_EXPIRES_IN,
  declarerEchecEnvoiReset,
  envoiResetAEchoue,
  suiviEnvoiReset,
  journaliserEchecEnvoiReset,
  libelleDureeLien,
  preparerSuiviEnvoiReset,
  reponseSiEnvoiResetAEchoue,
  texteLienValable,
  transmettreLienMotDePasse,
} from "@/lib/envoi-lien-mot-de-passe";
import { mailReinitialisation } from "@/lib/mail-invitation";

const mail = { a: "a@b.fr", sujet: "Réinitialiser", html: "<p>ok</p>", sensible: true as const };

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

  it("fait échouer la demande quand le fournisseur refuse l'envoi", async () => {
    preparerSuiviEnvoiReset();
    const requete = { id: "req-refus" };
    await expect(
      transmettreLienMotDePasse({ mail, requete }, async () => false),
    ).rejects.toMatchObject({
      status: "INTERNAL_SERVER_ERROR",
      body: { message: MESSAGE_ECHEC_ENVOI_RESET },
    });
    expect(envoiResetAEchoue(requete)).toBe(true);
    expect(() => reponseSiEnvoiResetAEchoue(requete)).toThrow(APIError);
    try {
      reponseSiEnvoiResetAEchoue(requete);
    } catch (erreur) {
      expect(erreur).toBeInstanceOf(APIError);
      expect((erreur as APIError).body).toMatchObject({ message: MESSAGE_ECHEC_ENVOI_RESET });
    }
  });

  it("fait échouer la demande quand l'envoi lève une erreur", async () => {
    preparerSuiviEnvoiReset();
    const requete = { id: "req-exception" };
    const invitation = { envoye: true };
    await expect(
      transmettreLienMotDePasse({ mail, requete, invitation }, async () => {
        throw new Error("SMTP coupé");
      }),
    ).rejects.toBeInstanceOf(APIError);
    expect(invitation.envoye).toBe(false);
    expect(envoiResetAEchoue(requete)).toBe(true);
  });

  it("laisse la réponse neutre quand l'adresse est inconnue", () => {
    preparerSuiviEnvoiReset();
    // Better Auth n'appelle pas sendResetPassword si le compte n'existe pas.
    expect(envoiResetAEchoue()).toBe(false);
    expect(() => reponseSiEnvoiResetAEchoue()).not.toThrow();
    expect(() => reponseSiEnvoiResetAEchoue({ id: "inconnu" })).not.toThrow();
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
    expect(() => reponseSiEnvoiResetAEchoue(requete)).not.toThrow();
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
  });
});

describe("marquage d'échec isolé par requête", () => {
  it("ne propage pas l'échec d'une requête à une autre", () => {
    const mauvaise = { id: "a" };
    const bonne = { id: "b" };
    suiviEnvoiReset.run({ echoue: false }, () => {
      declarerEchecEnvoiReset(mauvaise);
      expect(envoiResetAEchoue(mauvaise)).toBe(true);
    });
    suiviEnvoiReset.run({ echoue: false }, () => {
      expect(envoiResetAEchoue(bonne)).toBe(false);
      expect(envoiResetAEchoue(mauvaise)).toBe(true);
    });
  });
});
