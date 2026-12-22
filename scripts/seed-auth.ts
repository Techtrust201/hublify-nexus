import "./charger-env.mjs";
import { DROITS_PAR_ROLE, SUPER_ADMINS, type RoleId } from "../src/auth/permissions.ts";
import { etatCanon } from "../src/data/etat-canon.ts";
import { exigerBaseE2E } from "../src/lib/garde-base-e2e.ts";
import { COLLECTIONS_METIER, type CollectionMetier } from "../src/data/etat-session.ts";
import {
  ecrireParametrage,
  remplacerCollection,
  upsertLigne,
  ecrireAccesLieu,
} from "../src/data/metier.ts";
import { auth, avecInscriptionInterne } from "../src/lib/auth.ts";
import { semerOutilsDemo } from "../src/data/seed-outils.ts";
import { ORG_LUCAS_ID, ORG_REDRIS_ID } from "../src/lib/orgs.ts";
import { rattacherUtilisateur } from "../src/lib/rattacher.ts";
import { fermerPool, getSql, type Sql } from "../src/lib/sql.ts";

// Le seed fabrique des comptes et des données de démonstration, et remplace celles de
// l'espace Redris : jamais sur la production (même garde-fou que les tests e2e).
exigerBaseE2E(process.env.DATABASE_URL);

const motDePasse = process.env.DEMO_AUTH_PASSWORD;
if (!motDePasse) {
  // Une valeur de repli écrite ici serait le mot de passe de tous les comptes
  // créés par ce script, connu de quiconque lit le dépôt.
  throw new Error("DEMO_AUTH_PASSWORD est obligatoire : renseignez-le dans .env.local");
}

const comptes: Array<{
  email: string;
  prenom: string;
  nom: string;
  roleId: RoleId;
  affectation: string;
  orgId: string;
}> = [
  ...SUPER_ADMINS.map((c) => ({
    email: c.email,
    prenom: c.prenom,
    nom: c.nom,
    roleId: "super-admin" as const,
    affectation: c.affectation,
    orgId: ORG_REDRIS_ID,
  })),
  {
    email: "amelie.dubois@hublify.app",
    prenom: "Amélie",
    nom: "Dubois",
    roleId: "gestionnaire",
    affectation: "Portefeuille Lyon",
    orgId: ORG_REDRIS_ID,
  },
  {
    email: "claire.lecture@hublify.app",
    prenom: "Claire",
    nom: "Lemoine",
    roleId: "lecteur",
    affectation: "Consultation",
    orgId: ORG_REDRIS_ID,
  },
  {
    email: "lucas.menage@hublify.app",
    prenom: "Lucas",
    nom: "Ménage",
    roleId: "prestataire",
    affectation: "Interventions",
    orgId: ORG_LUCAS_ID,
  },
  {
    email: "jean.martin@hublify.app",
    prenom: "Jean",
    nom: "Martin",
    roleId: "locataire",
    affectation: "Locataire Colette",
    orgId: ORG_REDRIS_ID,
  },
  {
    email: "sophie.martin@hublify.app",
    prenom: "Sophie",
    nom: "Martin",
    roleId: "voyageur",
    affectation: "Séjour Suzette",
    orgId: ORG_REDRIS_ID,
  },
  {
    email: "pierre.moreau@hublify.app",
    prenom: "Pierre",
    nom: "Moreau",
    roleId: "proprietaire",
    affectation: "Immeuble des Arts",
    orgId: ORG_REDRIS_ID,
  },
];

const emailsObsoletes = ["yannick.rath@hublify.app"];

const MISSIONS_LUCAS = ["ms1", "ms6"];

async function semerCollection(
  sql: Sql,
  orgId: string,
  collection: CollectionMetier,
  items: unknown[],
) {
  // Les missions confiées à Lucas portent l'org du prestataire : c'est ce
  // rattachement qui les rend visibles depuis son compte.
  if (collection === "missions") {
    const ids = (items as { id: string }[]).map((m) => m.id);
    await sql.query(
      `delete from public.missions where org_id = $1::uuid and id <> all($2::text[])`,
      [orgId, ids],
    );
    for (const mission of items as { id: string; assigne?: string }[]) {
      const presta = MISSIONS_LUCAS.includes(mission.id) ? ORG_LUCAS_ID : null;
      const ligne = presta ? { ...mission, assigne: "Lucas Ménage" } : mission;
      await upsertLigne(sql, orgId, "missions", ligne, presta);
    }
    return;
  }
  await remplacerCollection(sql, orgId, collection, items);
}

async function main() {
  const sql = getSql();
  if (!sql) throw new Error("DATABASE_URL manquant");

  await sql.query(
    `insert into public.orgs (id, nom, type) values ($1::uuid, $2, $3)
     on conflict (id) do update set nom = excluded.nom, type = excluded.type`,
    [ORG_REDRIS_ID, "Redris", "gestionnaire"],
  );
  await sql.query(
    `insert into public.orgs (id, nom, type) values ($1::uuid, $2, $3)
     on conflict (id) do update set nom = excluded.nom, type = excluded.type`,
    [ORG_LUCAS_ID, "Lucas Ménage", "prestataire"],
  );
  await sql.query(
    `insert into public.liens_org (org_gestionnaire_id, org_prestataire_id, statut)
     values ($1::uuid, $2::uuid, 'actif')
     on conflict do nothing`,
    [ORG_REDRIS_ID, ORG_LUCAS_ID],
  );

  for (const email of emailsObsoletes) {
    await sql`delete from "user" where email = ${email}`;
  }

  for (const c of comptes) {
    const existants = (await sql`
      select id from "user" where email = ${c.email} limit 1
    `) as { id: string }[];
    let userId = existants[0]?.id;
    if (userId) {
      const comptesAuth = (await sql`
        select id from "account" where "userId" = ${userId}::uuid limit 1
      `) as { id: string }[];
      if (comptesAuth.length === 0) {
        await sql`delete from "user" where id = ${userId}::uuid`;
        userId = undefined;
      }
    }
    if (!userId) {
      const cree = await avecInscriptionInterne(() =>
        auth.api.signUpEmail({
          body: {
            email: c.email,
            password: motDePasse,
            name: `${c.prenom} ${c.nom}`,
          },
        }),
      );
      userId = cree.user.id;
      console.log("créé", c.email);
    } else {
      console.log("existe déjà", c.email);
    }
    await sql`delete from public.org_membres where user_id = ${userId}::uuid and org_id <> ${c.orgId}::uuid`;
    await rattacherUtilisateur({
      sql,
      userId,
      prenom: c.prenom,
      nom: c.nom,
      roleId: c.roleId,
      affectation: c.affectation,
      statut: "actif",
      orgId: c.orgId,
      droits: [...DROITS_PAR_ROLE[c.roleId]],
    });
  }

  const canon = etatCanon();
  for (const cle of COLLECTIONS_METIER) {
    await semerCollection(sql, ORG_REDRIS_ID, cle, canon[cle] as unknown[]);
  }
  await ecrireParametrage(sql, ORG_REDRIS_ID, canon.parametrage);
  await semerOutilsDemo(sql, ORG_REDRIS_ID);

  // Signalement de maintenance de démo (si la migration 039 est appliquée).
  const maintTable =
    await sql`select count(*)::int as n from information_schema.tables where table_schema = 'public' and table_name = 'maintenance_signalements'`;
  if (Number((maintTable[0] as { n: number | string } | undefined)?.n ?? 0) === 1) {
    await sql`
      insert into public.maintenance_signalements (
        org_id, id, source, bien_id, bien_nom, piece, categorie, urgence,
        libelle_source, auteur, description, nb_photos, date_signalement, heure_signalement
      ) values (
        ${ORG_REDRIS_ID}::uuid,
        'mt-demo-mitigeur',
        'app',
        'colette',
        'Appartement Colette',
        'Salle de bain',
        'Plomberie',
        'Normale',
        'Application résident · J’ai un problème',
        'Résident',
        'Le mitigeur de la douche goutte en continu, même fermé.',
        1,
        '2026-11-30',
        '19:42'
      ) on conflict (org_id, id) do nothing
    `;
  }

  const cleAcces = process.env.APP_CRYPTO_KEY;
  if (cleAcces) {
    await ecrireAccesLieu(sql, ORG_REDRIS_ID, cleAcces, {
      bienId: "colette",
      wifi: "Hublify-Colette",
      wifiMdp: "Colette2026",
      codeCles: "4412",
      alarme: "",
      consignes: "Boîte à clés à gauche de l'entrée. Code porte A-18.",
    });
    await ecrireAccesLieu(sql, ORG_REDRIS_ID, cleAcces, {
      bienId: "suzette",
      wifi: "Hublify-Suzette",
      wifiMdp: "Suzette2026",
      codeCles: "8821",
      alarme: "",
      consignes: "Digicode 8821 puis clé dans la boîte.",
    });
  }


  // Missions reçues (migration 040) : jeu de démonstration fidèle à la maquette Hücasa
  const [{ existe: mrExiste }] = (await sql`
    select exists (
      select 1 from information_schema.tables
      where table_schema = 'public' and table_name = 'missions_recues'
    ) as existe
  `) as { existe: boolean }[];
  if (mrExiste) {
    await sql`
      insert into public.equipes_externes
        (org_id, id, nom_org, gestionnaire, role_libelle, visibilite, membre_depuis, actif)
      values
        (${ORG_REDRIS_ID}::uuid, 'eq-cannes-lerins', 'Conciergerie Cannes Lérins', 'Sophie Marchal', 'Agent terrain', 'Lecture seule', '2026-08-03', true)
      on conflict (org_id, id) do nothing
    `;
    // Dates relatives au jour du seed : des dates figées deviennent passées avec le temps
    // (une mission acceptée dont la date est passée s'affiche « ✓ Terminée » et non « ✓ Acceptée »),
    // ce qui cassait l'E2E missions-recues à partir du 20/12/2026.
    const jourRelatif = (decalage: number): string => {
      const d = new Date();
      d.setUTCDate(d.getUTCDate() + decalage);
      return d.toISOString().slice(0, 10);
    };
    const demoMissions = [
      ['tm-demo-1', 'eq-cannes-lerins', 'Conciergerie Cannes Lérins', 'Sophie Marchal', 'État des lieux', 'Villa Californie', '12 avenue de Vallauris, 06400 Cannes', jourRelatif(1), '09:00', '12:00', 60, 'État des lieux d’entrée avec photos pièce par pièce, signature du locataire sur l’application.', 'new', null],
      ['tm-demo-2', 'eq-cannes-lerins', 'Conciergerie Cannes Lérins', 'Sophie Marchal', 'Inventaire mobilier', 'Villa Californie', '12 avenue de Vallauris, 06400 Cannes', jourRelatif(1), '09:00', '13:00', 60, 'Vérifier la liste du mobilier et signaler tout élément manquant ou abîmé.', 'new', null],
      ['tm-demo-3', 'eq-cannes-lerins', 'Conciergerie Cannes Lérins', 'Sophie Marchal', 'Check-in', 'Studio Palm Beach', '4 boulevard Eugène Gazagnaire, 06400 Cannes', jourRelatif(2), '15:00', '19:00', 45, 'Accueillir 2 voyageurs, remettre les clés, présenter le logement.', 'new', null],
      ['tm-demo-4', 'eq-cannes-lerins', 'Conciergerie Cannes Lérins', 'Sophie Marchal', 'Maintenance', 'Studio Palm Beach', '4 boulevard Eugène Gazagnaire, 06400 Cannes', jourRelatif(2), '14:00', '18:00', 90, 'Ampoule de la salle de bain et joint du robinet de cuisine à changer (fournitures dans le placard).', 'new', null],
      ['tm-demo-5', 'eq-cannes-lerins', 'Conciergerie Cannes Lérins', 'Sophie Marchal', 'Ménage', 'T3 Croisette', '58 boulevard de la Croisette, 06400 Cannes', jourRelatif(4), '10:00', '15:00', 150, 'Ménage de fin de séjour, linge fourni sur place.', 'new', null],
      ['tm-demo-6', 'eq-cannes-lerins', 'Conciergerie Cannes Lérins', 'Sophie Marchal', 'Check-out', 'T3 Croisette', '58 boulevard de la Croisette, 06400 Cannes', jourRelatif(4), '09:00', '11:00', 30, 'Départ de la famille Moreau : récupérer les 2 jeux de clés, relever les compteurs.', 'new', null],
      ['tm-demo-7', 'eq-cannes-lerins', 'Conciergerie Cannes Lérins', 'Sophie Marchal', 'Inventaire logement', 'T3 Croisette', '58 boulevard de la Croisette, 06400 Cannes', jourRelatif(-23), '10:00', '12:00', 60, 'Inventaire du linge et de la vaisselle.', 'ref', null],
      ['tm-demo-8', 'eq-cannes-lerins', 'Conciergerie Cannes Lérins', 'Sophie Marchal', 'Check-out', 'Studio Palm Beach', '4 boulevard Eugène Gazagnaire, 06400 Cannes', jourRelatif(-20), '09:00', '11:00', 30, 'Récupérer les clés, vérifier l’état du studio.', 'acc', '10:00'],
      ['tm-demo-9', 'eq-cannes-lerins', 'Conciergerie Cannes Lérins', 'Sophie Marchal', 'Check-in', 'T3 Croisette', '58 boulevard de la Croisette, 06400 Cannes', jourRelatif(0), '14:00', '18:00', 45, 'Arrivée de M. Laurent, remise des badges parking.', 'acc', '15:00'],
    ] as const;
    for (const m of demoMissions) {
      await sql`
        insert into public.missions_recues
          (org_id, id, equipe_id, org_emetteur, gestionnaire, type_mission, logement, adresse, date_mission, plage_debut, plage_fin, duree_min, note, statut, heure_choisie)
        values
          (${ORG_REDRIS_ID}::uuid, ${m[0]}, ${m[1]}, ${m[2]}, ${m[3]}, ${m[4]}, ${m[5]}, ${m[6]}, ${m[7]}, ${m[8]}, ${m[9]}, ${m[10]}, ${m[11]}, ${m[12]}, ${m[13]})
        on conflict (org_id, id) do nothing
      `;
    }
  }

  const n = await sql`select count(*)::int as n from public.org_membres`;
  const biens =
    await sql`select count(*)::int as n from public.biens where org_id = ${ORG_REDRIS_ID}::uuid`;
  console.log(
    "Membres",
    (n[0] as { n: number }).n,
    "· Biens Redris",
    (biens[0] as { n: number }).n,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => fermerPool());
