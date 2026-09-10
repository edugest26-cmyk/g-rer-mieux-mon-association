import { PrismaPg } from '@prisma/adapter-pg'
import { hacher } from '../src/core/auth/empreinte'

import { PrismaClient } from '../src/generated/prisma/client'

/**
 * Jeu de démonstration — Union des Ressortissants de Dalaba à Conakry.
 *
 * Une association de ressortissants crédible : cotisations mensuelles
 * encaissées en réunion, amendes d'absence, caisse d'entraide qui verse sur
 * les deuils et les mariages, et une tontine de bureau. C'est le cas le plus
 * répandu, et celui qui exerce le plus de recoins du modèle.
 *
 * Les montants sont en francs guinéens, sans décimale : 50 000 GNF se
 * stocke `50000n`.
 *
 * Le script est rejouable : il efface l'association de démonstration et la
 * recrée.
 */

process.loadEnvFile('.env')

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
})

const SLUG = 'urdc'
const TEL_PRESIDENT = '622000001'
const TEL_TRESORIERE = '622000002'
const TEL_SECRETAIRE = '622000003'
const TEL_COMMISSAIRE = '622000004'
const TEL_MEMBRE = '622000005'

/**
 * Tous les comptes du jeu de démonstration.
 *
 * Le nettoyage part de cette liste : l'oublier en ajoutant un compte fait
 * échouer le deuxième réamorçage sur la contrainte d'unicité du téléphone,
 * et l'erreur ne dit pas pourquoi.
 */
const TELEPHONES_DEMO = [
  TEL_PRESIDENT,
  TEL_TRESORIERE,
  TEL_SECRETAIRE,
  TEL_COMMISSAIRE,
  TEL_MEMBRE,
]
const MOT_DE_PASSE = 'Dalaba2026'

/** Date relative à aujourd'hui, en jours (négatif = passé). */
function jours(decalage: number): Date {
  const d = new Date()
  d.setHours(10, 0, 0, 0)
  d.setDate(d.getDate() + decalage)
  return d
}

/** Premier jour du mois, `decalage` mois avant ou après le mois courant. */
function mois(decalage: number): Date {
  const d = new Date()
  d.setHours(10, 0, 0, 0)
  d.setDate(1)
  d.setMonth(d.getMonth() + decalage)
  return d
}

/**
 * Ramène une date au début du jour.
 *
 * Un mouvement de caisse porte un jour, pas un instant. Dater les uns à dix
 * heures et les autres à minuit mélangerait l'ordre du journal à l'intérieur
 * d'une même journée — voir `lireJour` dans `core/format`.
 */
function jour(date: Date): Date {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  return d
}

function finDeMois(debut: Date): Date {
  const d = new Date(debut)
  d.setMonth(d.getMonth() + 1)
  d.setDate(0)
  return d
}

function choisir<T>(liste: readonly T[], index: number): T {
  return liste[index % liste.length]!
}

/** Retire les accents pour fabriquer des adresses lisibles. */
function ascii(valeur: string): string {
  return valeur
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '')
}

async function main() {
  console.log('Nettoyage…')
  await db.association.deleteMany({ where: { slug: SLUG } })
  await db.compte.deleteMany({ where: { telephone: { in: TELEPHONES_DEMO } } })

  // ── L'association ─────────────────────────────────────────
  console.log('Association…')

  const asso = await db.association.create({
    data: {
      slug: SLUG,
      nom: 'Union des Ressortissants de Dalaba à Conakry',
      denomination: 'URDC',
      nature: 'RESSORTISSANTS',
      packs: JSON.stringify(['entraide', 'tontine']),

      devise: 'GNF',
      deviseDecimales: 0,

      telephone: '622 00 00 01',
      telephone2: '664 12 34 56',
      email: 'urdc.conakry@example.gn',

      adresse: 'Immeuble Bah, 2e étage',
      quartier: 'Kipé',
      commune: 'Ratoma',
      prefecture: 'Conakry',
      region: 'Conakry',
      pays: 'GN',

      numeroRecepisse: 'RC/2019/0412/MATD',
      dateRecepisse: new Date(2019, 4, 18),

      langue: 'fr',
      fuseau: 'Africa/Conakry',
      niveauComptable: 'CAISSE',
      rubriques: JSON.stringify({
        membres: true,
        cotisations: true,
        caisse: true,
        reunions: true,
        documents: true,
      }),
      abonnement: {
        create: {
          formule: 'ESSENTIEL',
          statut: 'ACTIF',
          plafondMembres: 200,
          debutPeriode: jours(-40),
          finPeriode: jours(325),
        },
      },
    },
  })

  const assoId = asso.id

  // ── Comptes du bureau ─────────────────────────────────────
  console.log('Comptes…')
  const hash = await hacher(MOT_DE_PASSE)

  const comptePresident = await db.compte.create({
    data: {
      telephone: TEL_PRESIDENT,
      email: 'demo@germa.gn',
      motDePasseHash: hash,
      prenom: 'Thierno Mamadou',
      nom: 'Diallo',
      telephoneVerifieLe: jours(-500),
      adhesions: {
        create: {
          associationId: assoId,
          role: 'PRESIDENT',
          fonction: 'Président',
          parDefaut: true,
        },
      },
    },
  })

  await db.compte.create({
    data: {
      telephone: TEL_TRESORIERE,
      motDePasseHash: hash,
      prenom: 'Aïssatou',
      nom: 'Bah',
      telephoneVerifieLe: jours(-480),
      adhesions: {
        create: { associationId: assoId, role: 'TRESORIER', fonction: 'Trésorière' },
      },
    },
  })

  // Le secrétaire tient le registre et les réunions, sans toucher à la
  // caisse ; le commissaire aux comptes voit tout et n'écrit rien. Les deux
  // sont là pour que la démonstration montre des rôles réels, et pas une
  // application où chacun peut tout faire.
  await db.compte.create({
    data: {
      telephone: TEL_SECRETAIRE,
      motDePasseHash: hash,
      prenom: 'Fatoumata Binta',
      nom: 'Diallo',
      telephoneVerifieLe: jours(-470),
      adhesions: {
        create: { associationId: assoId, role: 'SECRETAIRE', fonction: 'Secrétaire générale' },
      },
    },
  })

  await db.compte.create({
    data: {
      telephone: TEL_COMMISSAIRE,
      motDePasseHash: hash,
      prenom: 'Ousmane',
      nom: 'Diallo',
      telephoneVerifieLe: jours(-460),
      adhesions: {
        create: {
          associationId: assoId,
          role: 'COMMISSAIRE',
          fonction: 'Commissaire aux comptes',
        },
      },
    },
  })

  // Un adhérent ordinaire, sans fonction au bureau : il ne voit que les
  // réunions et les documents qui lui sont ouverts. C'est le seul moyen de
  // vérifier que le fichier des membres et la caisse ne circulent pas.
  await db.compte.create({
    data: {
      telephone: TEL_MEMBRE,
      motDePasseHash: hash,
      prenom: 'Alpha Oumar',
      nom: 'Barry',
      telephoneVerifieLe: jours(-300),
      adhesions: {
        create: { associationId: assoId, role: 'MEMBRE' },
      },
    },
  })

  // ── Catégories et barèmes ─────────────────────────────────
  console.log('Catégories et barèmes…')

  const catActif = await db.categorieMembre.create({
    data: {
      associationId: assoId,
      nom: 'Membre actif',
      code: 'ACTIF',
      couleur: '#1259c9',
      position: 1,
    },
  })
  const catSympa = await db.categorieMembre.create({
    data: {
      associationId: assoId,
      nom: 'Membre sympathisant',
      code: 'SYMPA',
      couleur: '#16a34a',
      position: 2,
    },
  })
  const catHonneur = await db.categorieMembre.create({
    data: {
      associationId: assoId,
      nom: "Membre d'honneur",
      code: 'HONNEUR',
      couleur: '#ca8a04',
      droitDeVote: false,
      exemptCotisation: true,
      position: 3,
    },
  })

  await db.bareme.create({
    data: {
      associationId: assoId,
      nom: "Droit d'adhésion",
      description: "Versé une seule fois à l'entrée dans l'association.",
      montant: 200000n,
      periodicite: 'PONCTUELLE',
      estDroitEntree: true,
    },
  })

  const baremeActif = await db.bareme.create({
    data: {
      associationId: assoId,
      nom: 'Cotisation mensuelle — membre actif',
      montant: 50000n,
      periodicite: 'MENSUELLE',
      categorieId: catActif.id,
    },
  })

  const baremeSympa = await db.bareme.create({
    data: {
      associationId: assoId,
      nom: 'Cotisation mensuelle — sympathisant',
      montant: 25000n,
      periodicite: 'MENSUELLE',
      categorieId: catSympa.id,
    },
  })

  // ── Membres ───────────────────────────────────────────────
  console.log('Membres…')

  const personnes = [
    ['Thierno Mamadou', 'Diallo', 'M'], ['Aïssatou', 'Bah', 'F'],
    ['Alpha Oumar', 'Barry', 'M'], ['Ibrahima Sory', 'Sow', 'M'],
    ['Fatoumata', 'Baldé', 'F'], ['Mamadou Saïdou', 'Barry', 'M'],
    ['Kadiatou', 'Diallo', 'F'], ['Ousmane', 'Diallo', 'M'],
    ['Mariama', 'Bah', 'F'], ['Boubacar', 'Baldé', 'M'],
    ['Néné Galé', 'Sow', 'F'], ['Elhadj Amadou', 'Diallo', 'M'],
    ['Djénabou', 'Barry', 'F'], ['Mouctar', 'Bah', 'M'],
    ['Halimatou', 'Diallo', 'F'], ['Saïdou', 'Camara', 'M'],
    ['Ramatoulaye', 'Baldé', 'F'], ['Oumar', 'Sow', 'M'],
    ['Hadja Kadiatou', 'Bah', 'F'], ['Abdoulaye', 'Diallo', 'M'],
    ['Binta', 'Barry', 'F'], ['Thierno Sadou', 'Bah', 'M'],
    ['Aminata', 'Diallo', 'F'], ['Alseny', 'Baldé', 'M'],
    ['Salematou', 'Sow', 'F'], ['Cellou', 'Diallo', 'M'],
    ['Hawa', 'Bah', 'F'], ['Mamadou Aliou', 'Barry', 'M'],
    ['Fatoumata Binta', 'Diallo', 'F'], ['Sory', 'Baldé', 'M'],
    ['Kadiatou Yarie', 'Sow', 'F'], ['Alpha Ibrahima', 'Bah', 'M'],
  ] as const

  /// Villages et districts de la préfecture de Dalaba.
  const villages = [
    'Ditinn', 'Bodié', 'Mitty', 'Kaala', 'Kankalabé', 'Mombéyah', 'Koba', 'Dalaba centre',
  ]
  const quartiers = [
    'Kipé', 'Nongo', 'Kaporo', 'Hamdallaye', 'Bambeto', 'Cosa', 'Taouyah', 'Lambanyi',
  ]
  const professions = [
    'Commerçant', 'Enseignante', 'Chauffeur', 'Couturière', 'Fonctionnaire',
    'Infirmière', 'Mécanicien', 'Étudiant', 'Agent immobilier', 'Restauratrice',
  ]

  /// Lien de parenté de la personne à prévenir.
  ///
  /// Un conjoint une fois sur trois, quelqu'un d'autre le reste du temps :
  /// beaucoup de membres désignent un frère ou un voisin, et une carte qui
  /// supposerait le mariage sonnerait faux.
  const lienUrgence = (genre: string, i: number) =>
    i % 3 === 0
      ? genre === 'F'
        ? 'Époux'
        : 'Épouse'
      : choisir(['Frère', 'Sœur', 'Fils', 'Mère', 'Cousin', 'Voisin'], i)

  const categories = [catActif, catActif, catActif, catActif, catSympa, catHonneur]
  const statuts = ['A_JOUR', 'A_JOUR', 'A_JOUR', 'A_JOUR', 'EN_RETARD', 'EN_ATTENTE'] as const

  const membres: { id: string; categorieId: string; statut: string; nomComplet: string }[] = []

  for (const [i, [prenom, nom, genre]] of personnes.entries()) {
    const categorie = choisir(categories, i)
    const statut = choisir(statuts, i)
    // Le premier de la liste est le président, dont le compte existe déjà.
    const compteId = i === 0 ? comptePresident.id : undefined

    const membre = await db.membre.create({
      data: {
        associationId: assoId,
        numero: `URDC-${String(i + 1).padStart(3, '0')}`,
        type: 'PHYSIQUE',
        statut,
        prenom,
        nom,
        genre,
        nationalite: 'Guinéenne',
        profession: choisir(professions, i),
        telephone: `62${String(2000000 + i * 13711).slice(0, 7)}`,
        telephoneMobileMoney: i % 3 === 0 ? `62${String(4000000 + i * 9137).slice(0, 7)}` : null,
        email: i % 4 === 0 ? `${ascii(prenom)}.${ascii(nom)}@example.gn` : null,
        quartier: choisir(quartiers, i),
        commune: 'Ratoma',
        prefecture: 'Conakry',
        villageOrigine: choisir(villages, i),
        categorieId: categorie.id,
        adhereLe: jours(-900 + i * 22),
        /*
          Personne à prévenir — sauf pour un membre sur cinq.

          Les laisser tous renseignés donnerait une démonstration trop
          propre : dans une vraie association, cette colonne est à moitié
          vide, et c'est précisément ce que le bureau doit aller compléter.
        */
        ...(i % 5 === 3
          ? {}
          : {
              contactUrgenceNom: `${personnes[(i + 7) % personnes.length][0]} ${
                personnes[(i + 7) % personnes.length][1]
              }`,
              contactUrgenceLien: lienUrgence(genre, i),
              contactUrgenceTelephone: `62${String(3000000 + i * 11317).slice(0, 7)}`,
            }),
        accepteMessages: true,
        accepteImage: i % 3 !== 0,
        consentementLe: jours(-900 + i * 22),
        compteId,
      },
    })

    membres.push({
      id: membre.id,
      categorieId: categorie.id,
      statut,
      nomComplet: `${prenom} ${nom}`,
    })
  }

  console.log(`  ${membres.length} membres.`)

  // ── Caisses ───────────────────────────────────────────────
  console.log('Caisses…')

  const caisseEspeces = await db.caisse.create({
    data: {
      associationId: assoId,
      nom: 'Caisse espèces',
      type: 'ESPECES',
      soldeInitial: 1500000n,
      devise: 'GNF',
      detenteurId: membres[1]!.id,
    },
  })

  const caisseOM = await db.caisse.create({
    data: {
      associationId: assoId,
      nom: 'Orange Money — bureau',
      type: 'ORANGE_MONEY',
      telephone: '622 00 00 02',
      soldeInitial: 0n,
      devise: 'GNF',
      detenteurId: membres[1]!.id,
    },
  })

  // ── Réunions, présences et amendes ────────────────────────
  console.log('Réunions…')

  const votants = membres.filter((m) => m.categorieId !== catHonneur.id)

  for (let m = -5; m <= 0; m++) {
    const debut = mois(m)
    debut.setDate(15)
    debut.setHours(16, 0, 0, 0)
    const passee = debut < new Date()

    const reunion = await db.reunion.create({
      data: {
        associationId: assoId,
        titre: `Assemblée mensuelle — ${debut.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}`,
        type: 'ASSEMBLEE_MENSUELLE',
        statut: passee ? 'TENUE' : 'PROGRAMMEE',
        debutLe: debut,
        lieu: 'Siège, Kipé',
        ordreDuJour: [
          '1. Mot du président',
          '2. Recouvrement des cotisations',
          '3. Point sur la caisse',
          '4. Tontine du mois',
          '5. Divers',
        ].join('\n'),
        quorumPourMille: 500,
        amendeAbsence: 25000n,
        amendeRetard: 10000n,
      },
    })

    if (!passee) continue

    // Feuille de présence : environ 60 % de présents, 20 % représentés.
    let presents = 0
    let representes = 0

    for (const [i, membre] of votants.entries()) {
      const seau = (i + Math.abs(m) * 3) % 10
      const statut =
        seau < 6 ? 'PRESENT' : seau < 8 ? 'REPRESENTE' : seau === 8 ? 'EXCUSE' : 'ABSENT'

      if (statut === 'PRESENT') presents++
      if (statut === 'REPRESENTE') representes++

      // Un présent sur dix arrive en retard.
      const retard = statut === 'PRESENT' && seau === 5 ? 25 : null

      await db.presence.create({
        data: {
          reunionId: reunion.id,
          membreId: membre.id,
          statut,
          pouvoirAId: statut === 'REPRESENTE' ? votants[0]!.id : null,
          arriveLe: statut === 'PRESENT' ? debut : null,
          retardMinutes: retard,
        },
      })

      if (statut === 'ABSENT') {
        await db.amende.create({
          data: {
            associationId: assoId,
            membreId: membre.id,
            reunionId: reunion.id,
            motif: 'ABSENCE',
            libelle: `Absence — assemblée du ${debut.toLocaleDateString('fr-FR')}`,
            montant: 25000n,
            regle: m < -2 ? 25000n : 0n,
            statut: m < -2 ? 'REGLE' : 'A_REGLER',
            infligeeLe: debut,
          },
        })
      } else if (retard) {
        await db.amende.create({
          data: {
            associationId: assoId,
            membreId: membre.id,
            reunionId: reunion.id,
            motif: 'RETARD',
            libelle: `Retard de ${retard} min`,
            montant: 10000n,
            regle: 10000n,
            statut: 'REGLE',
            infligeeLe: debut,
          },
        })
      }
    }

    await db.reunion.update({
      where: { id: reunion.id },
      data: {
        nbPresents: presents,
        nbRepresentes: representes,
        baseVotante: votants.length,
        quorumAtteint: (presents + representes) * 1000 >= votants.length * 500,
        proces:
          m === -1
            ? "La séance a été ouverte à 16 h 30 par le président. Le quorum étant atteint, l'assemblée a validé le point de caisse présenté par la trésorière."
            : null,
      },
    })
  }

  // ── Cotisations et règlements ─────────────────────────────
  console.log('Cotisations…')

  let totalEncaisse = 0n

  for (let m = -3; m <= 0; m++) {
    const debut = mois(m)
    const fin = finDeMois(debut)
    const libelle = `Cotisation ${debut.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}`

    for (const [i, membre] of membres.entries()) {
      if (membre.categorieId === catHonneur.id) continue

      const sympa = membre.categorieId === catSympa.id
      const bareme = sympa ? baremeSympa : baremeActif
      const montant = sympa ? 25000n : 50000n

      // Les mois anciens sont mieux recouvrés que le mois courant.
      const regle = m <= -2 ? (i + m) % 8 !== 0 : m === -1 ? i % 3 !== 0 : i % 5 === 0

      const appel = await db.appelCotisation.create({
        data: {
          associationId: assoId,
          membreId: membre.id,
          baremeId: bareme.id,
          libelle,
          montant,
          regle: regle ? montant : 0n,
          statut: regle ? 'REGLE' : 'A_REGLER',
          periodeDebut: debut,
          periodeFin: fin,
          echeanceLe: new Date(debut.getFullYear(), debut.getMonth(), 20),
          relancesEnvoyees: !regle && m <= -1 ? 1 : 0,
        },
      })

      if (!regle) continue

      totalEncaisse += montant

      // Un tiers des règlements passe par le mobile money — proportion
      // réaliste, et croissante en zone urbaine.
      const parMobile = i % 3 === 0
      const caisse = parMobile ? caisseOM : caisseEspeces

      /*
         Un règlement ne se date jamais dans le futur : pour le mois en
         cours, un versement au 20 alors qu'on est le 3 gonflerait la caisse
         d'un argent que personne n'a encore remis, et le solde affiché ne
         correspondrait pas aux billets de la boîte.
      */
      const prevue = new Date(debut.getFullYear(), debut.getMonth(), 15 + (i % 10))
      const date = jour(prevue > new Date() ? jours(-(i % 5)) : prevue)

      const mouvement = await db.mouvementCaisse.create({
        data: {
          associationId: assoId,
          caisseId: caisse.id,
          sens: 'ENTREE',
          montant,
          libelle: `${libelle} — ${membre.nomComplet}`,
          rubrique: 'Cotisations',
          date,
          statut: 'VALIDE',
          origineType: 'AppelCotisation',
          origineId: appel.id,
        },
      })

      await db.reglement.create({
        data: {
          associationId: assoId,
          membreId: membre.id,
          caisseId: caisse.id,
          mouvementId: mouvement.id,
          appelId: appel.id,
          montant,
          date,
          // Le moyen suit la caisse : l'URDC n'a qu'un portefeuille mobile,
          // et un versement MTN porté au solde Orange Money serait
          // impossible à rapprocher du relevé de l'opérateur.
          moyen: parMobile ? 'ORANGE_MONEY' : 'ESPECES',
          referenceTransaction: parMobile ? `OM${String(10000000 + i * 7919).slice(0, 9)}` : null,
          statut: 'ENCAISSE',
          encaisseParId: membres[1]!.id,
        },
      })
    }
  }

  console.log(`  ${Number(totalEncaisse).toLocaleString('fr-FR')} GNF encaissés.`)

  // ── Pack entraide ─────────────────────────────────────────
  console.log('Entraide…')

  const baremesEntraide = [
    ['DECES', 'PERE', 1500000n, 25000n, 6],
    ['DECES', 'MERE', 1500000n, 25000n, 6],
    ['DECES', 'CONJOINT', 2000000n, 50000n, 6],
    ['DECES', 'ENFANT', 1500000n, 25000n, 6],
    ['MARIAGE', 'MEMBRE', 500000n, 10000n, 12],
    ['NAISSANCE', 'MEMBRE', 250000n, 0n, 9],
    ['MALADIE', 'MEMBRE', 300000n, 0n, 3],
  ] as const

  const baremesParCle = new Map<string, string>()
  for (const [evenement, lien, aide, contribution, carence] of baremesEntraide) {
    const b = await db.baremeEntraide.create({
      data: {
        associationId: assoId,
        evenement,
        lienParente: lien,
        montantAide: aide,
        contributionParMembre: contribution,
        carenceMois: carence,
      },
    })
    baremesParCle.set(`${evenement}/${lien}`, b.id)
  }

  // Un décès : l'association verse l'aide ET lève une contribution
  // exceptionnelle sur tous les autres membres.
  //
  // Le bénéficiaire doit être un membre cotisant : un membre d'honneur est
  // dispensé de cotisation, et le prendre ici fausserait le décompte des
  // contributions — l'appel porte sur les cotisants, lui excepté.
  const beneficiaire = membres[3]!
  const deces = await db.evenementEntraide.create({
    data: {
      associationId: assoId,
      membreId: beneficiaire.id,
      baremeId: baremesParCle.get('DECES/PERE'),
      evenement: 'DECES',
      lienParente: 'PERE',
      concerne: 'Elhadj Mamadou Sow',
      survenuLe: jours(-52),
      declareLe: jours(-51),
      statut: 'VERSE',
      montantAide: 1500000n,
      montantVerse: 1500000n,
      contributionAppelee: 25000n,
      valideLe: jours(-50),
    },
  })

  await db.mouvementCaisse.create({
    data: {
      associationId: assoId,
      caisseId: caisseEspeces.id,
      sens: 'SORTIE',
      montant: 1500000n,
      libelle: `Aide décès — ${beneficiaire.nomComplet}`,
      rubrique: 'Entraide',
      date: jour(jours(-50)),
      statut: 'VALIDE',
      origineType: 'EvenementEntraide',
      origineId: deces.id,
    },
  })

  for (const [i, membre] of membres.entries()) {
    if (membre.id === beneficiaire.id) continue
    if (membre.categorieId === catHonneur.id) continue

    const paye = i % 4 !== 0
    await db.contributionEntraide.create({
      data: {
        associationId: assoId,
        evenementId: deces.id,
        membreId: membre.id,
        montant: 25000n,
        regle: paye ? 25000n : 0n,
        statut: paye ? 'REGLE' : 'A_REGLER',
      },
    })
  }

  const marie = membres[7]!
  await db.evenementEntraide.create({
    data: {
      associationId: assoId,
      membreId: marie.id,
      baremeId: baremesParCle.get('MARIAGE/MEMBRE'),
      evenement: 'MARIAGE',
      lienParente: 'MEMBRE',
      survenuLe: jours(-24),
      declareLe: jours(-30),
      statut: 'VERSE',
      montantAide: 500000n,
      montantVerse: 500000n,
      valideLe: jours(-28),
    },
  })

  // Une déclaration encore en attente de validation par le bureau.
  await db.evenementEntraide.create({
    data: {
      associationId: assoId,
      membreId: membres[12]!.id,
      baremeId: baremesParCle.get('NAISSANCE/MEMBRE'),
      evenement: 'NAISSANCE',
      lienParente: 'MEMBRE',
      survenuLe: jours(-6),
      statut: 'DECLARE',
      montantAide: 250000n,
    },
  })

  // ── Pack tontine ──────────────────────────────────────────
  console.log('Tontine…')

  const tontine = await db.tontine.create({
    data: {
      associationId: assoId,
      nom: 'Tontine mensuelle du bureau',
      description: 'Douze participants, une mise de 200 000 GNF par mois.',
      mise: 200000n,
      periodicite: 'MENSUELLE',
      modeAttribution: 'TIRAGE_AU_SORT',
      debutLe: mois(-5),
      statut: 'EN_COURS',
      penaliteRetard: 20000n,
    },
  })

  const participants: { id: string; rang: number }[] = []
  for (let rang = 1; rang <= 12; rang++) {
    const membre = membres[rang - 1]!
    const p = await db.participantTontine.create({
      data: {
        tontineId: tontine.id,
        membreId: membre.id,
        rang,
        parts: 1,
        entreLe: mois(-5),
      },
    })
    participants.push({ id: p.id, rang })
  }

  const attendu = 200000n * 12n

  for (let numero = 1; numero <= 6; numero++) {
    const prevu = mois(-6 + numero)
    prevu.setDate(20)
    const passe = prevu < new Date()
    const beneficiaireTour = participants.find((p) => p.rang === numero)!

    // Sur le tour en cours, tout le monde n'a pas encore versé. On calcule
    // le collecté à partir des mises réellement versées : l'inscrire en dur
    // ferait diverger l'en-tête du tour et le détail de ses mises.
    const aVerse = (rang: number) => passe || rang % 3 === 0
    const collecte = 200000n * BigInt(participants.filter((p) => aVerse(p.rang)).length)

    const tour = await db.tourTontine.create({
      data: {
        tontineId: tontine.id,
        numero,
        beneficiaireId: beneficiaireTour.id,
        prevuLe: prevu,
        tenuLe: passe ? prevu : null,
        montantAttendu: attendu,
        montantCollecte: collecte,
        montantVerse: passe ? attendu : 0n,
        statut: passe ? 'VERSE' : 'EN_COURS',
      },
    })

    for (const p of participants) {
      const verse = aVerse(p.rang)
      await db.miseTontine.create({
        data: {
          tourId: tour.id,
          participantId: p.id,
          montant: 200000n,
          regle: verse ? 200000n : 0n,
          statut: verse ? 'VERSE' : 'A_VERSER',
          verseLe: verse ? prevu : null,
        },
      })
    }
  }

  // ── Bureau ────────────────────────────────────────────────
  console.log('Bureau…')

  const bureau = [
    [0, 'PRESIDENT', true],
    [1, 'TRESORIER', true],
    [2, 'SECRETAIRE_GENERAL', false],
    [3, 'COMMISSAIRE_AUX_COMPTES', false],
    [4, 'VICE_PRESIDENT', false],
    [6, 'TRESORIER_ADJOINT', true],
    [8, 'SECRETAIRE_ADJOINT', false],
    [10, 'CHARGE_ORGANISATION', false],
  ] as const

  for (const [index, role, acces] of bureau) {
    await db.mandat.create({
      data: {
        associationId: assoId,
        membreId: membres[index]!.id,
        role,
        debutLe: jours(-400),
        finLe: jours(330),
        accesCaisse: acces,
      },
    })
  }

  // ── Documents ─────────────────────────────────────────────
  console.log('Documents…')

  const dossierStatuts = await db.dossierDocument.create({
    data: { associationId: assoId, nom: 'Statuts et règlement', systeme: true, position: 0 },
  })
  const dossierPV = await db.dossierDocument.create({
    data: { associationId: assoId, nom: 'Procès-verbaux', systeme: true, position: 1 },
  })
  const dossierCaisse = await db.dossierDocument.create({
    data: { associationId: assoId, nom: 'Caisse et justificatifs', systeme: true, position: 2 },
  })

  await db.document.createMany({
    data: [
      {
        associationId: assoId,
        dossierId: dossierStatuts.id,
        nom: "Statuts de l'association",
        type: 'STATUTS',
        fichierUrl: '/documents/statuts-urdc.pdf',
        mimeType: 'application/pdf',
        taille: 214000,
        visibilite: 'MEMBRES',
      },
      {
        associationId: assoId,
        dossierId: dossierStatuts.id,
        nom: 'Règlement intérieur',
        type: 'REGLEMENT_INTERIEUR',
        fichierUrl: '/documents/reglement-urdc.pdf',
        mimeType: 'application/pdf',
        taille: 128000,
        visibilite: 'MEMBRES',
      },
      {
        associationId: assoId,
        dossierId: dossierStatuts.id,
        nom: 'Récépissé de déclaration',
        type: 'RECEPISSE',
        fichierUrl: '/documents/recepisse-urdc.pdf',
        mimeType: 'application/pdf',
        taille: 96000,
        visibilite: 'BUREAU',
      },
      {
        associationId: assoId,
        dossierId: dossierPV.id,
        nom: 'PV assemblée du mois dernier',
        type: 'PV',
        fichierUrl: '/documents/pv-mensuel.pdf',
        mimeType: 'application/pdf',
        taille: 74000,
        visibilite: 'MEMBRES',
      },
      {
        associationId: assoId,
        dossierId: dossierCaisse.id,
        nom: 'Reçu Orange Money du mois',
        type: 'RECU',
        fichierUrl: '/documents/recu-om.pdf',
        mimeType: 'application/pdf',
        taille: 42000,
        visibilite: 'BUREAU',
      },
    ],
  })

  // ── Récapitulatif ─────────────────────────────────────────
  const [nbMembres, nbAppels, nbAmendes, entrees, sorties, initial] = await Promise.all([
    db.membre.count({ where: { associationId: assoId } }),
    db.appelCotisation.count({ where: { associationId: assoId } }),
    db.amende.count({ where: { associationId: assoId } }),
    db.mouvementCaisse.aggregate({
      where: { associationId: assoId, sens: 'ENTREE' },
      _sum: { montant: true },
    }),
    db.mouvementCaisse.aggregate({
      where: { associationId: assoId, sens: 'SORTIE' },
      _sum: { montant: true },
    }),
    // Somme des soldes d'ouverture : la figer en dur ferait mentir le
    // récapitulatif dès qu'on ajoute une caisse au jeu de démonstration.
    db.caisse.aggregate({ where: { associationId: assoId }, _sum: { soldeInitial: true } }),
  ])

  const solde =
    (initial._sum.soldeInitial ?? 0n) + (entrees._sum.montant ?? 0n) - (sorties._sum.montant ?? 0n)
  const gnf = (v: bigint) => `${Number(v).toLocaleString('fr-FR')} GNF`

  console.log('')
  console.log('Jeu de démonstration prêt.')
  console.log(`  Association  : ${asso.nom}  (/${SLUG})`)
  console.log(
    `  Membres      : ${nbMembres} · ${nbAppels} appels de cotisation · ${nbAmendes} amendes`,
  )
  console.log(
    `  Caisse       : ${gnf(entrees._sum.montant ?? 0n)} entrés, ${gnf(sorties._sum.montant ?? 0n)} sortis → solde ${gnf(solde)}`,
  )
  console.log('')
  console.log('  Connexion    :')
  console.log(`    ${TEL_PRESIDENT}  président — tous les droits`)
  console.log(`    ${TEL_TRESORIERE}  trésorière — encaisse, tient la caisse, ne clôture pas de séance`)
  console.log(`    ${TEL_SECRETAIRE}  secrétaire — membres et réunions, pas la caisse`)
  console.log(`    ${TEL_COMMISSAIRE}  commissaire aux comptes — voit tout, n'écrit rien`)
  console.log(`    ${TEL_MEMBRE}  adhérent — réunions et documents ouverts, rien d'autre`)
  console.log(`  Mot de passe : ${MOT_DE_PASSE}`)
}

main()
  .catch((erreur) => {
    console.error(erreur)
    process.exit(1)
  })
  .finally(async () => {
    await db.$disconnect()
  })
