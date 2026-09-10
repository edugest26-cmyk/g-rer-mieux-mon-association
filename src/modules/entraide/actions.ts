'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { journaliser } from '@core/audit'
import { exigerPermission } from '@core/auth/dal'
import { db } from '@core/db'
import { EVENEMENTS_ENTRAIDE, EVENEMENT_ENTRAIDE_LIBELLES, LIENS_PARENTE } from '@core/enums'
import { formatMontant, lireJour, lireMontant, nomMembre } from '@core/format'
import { erreursDeChamp, type EtatFormulaire } from '@core/formulaire'
import { soldeDeCaisse } from '@modules/caisse/soldes'
import { STATUTS_ACTIFS } from '@modules/membres/situation'

/**
 * L'entraide.
 *
 * Pour beaucoup d'associations de ressortissants, c'est la raison d'être du
 * groupe : on cotise toute l'année pour que la caisse réponde présent le
 * jour d'un deuil.
 *
 * Un événement produit deux flux qu'il ne faut pas confondre :
 * l'association **verse** une aide au membre concerné, et souvent elle
 * **lève** en même temps une contribution exceptionnelle auprès de tous les
 * autres. Un décès, c'est une sortie de caisse et cinquante entrées.
 *
 * Entre les deux, la **validation** par le bureau : on vérifie l'ancienneté
 * du membre et la réalité de l'événement. Ce n'est pas une formalité, c'est
 * ce qui protège la caisse d'une adhésion opportuniste.
 */

function rafraichir(asso: string, evenementId?: string) {
  revalidatePath(`/${asso}/entraide`)
  if (evenementId) revalidatePath(`/${asso}/entraide/${evenementId}`)
  revalidatePath(`/${asso}/caisse`)
  revalidatePath(`/${asso}/aujourdhui`)
}

const texte = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable()

// ── Déclaration ──────────────────────────────────────────────

const schemaDeclaration = z.object({
  membreId: z.string().min(1, 'Choisissez le membre concerné.'),
  evenement: z.enum(EVENEMENTS_ENTRAIDE),
  lienParente: z.enum(LIENS_PARENTE),
  concerne: texte(120),
  description: texte(500),
  survenuLe: z.string().trim().min(1, 'Date requise.'),
})

/**
 * Déclare un événement.
 *
 * Le barème correspondant — même événement, même lien de parenté — fixe le
 * montant proposé. Il reste modifiable à la validation : le barème est une
 * référence votée, pas un automatisme, et le bureau garde la main sur les
 * cas que le règlement n'a pas prévus.
 */
export async function declarerEvenement(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const { association, compte } = await exigerPermission(asso, 'entraide.ecrire')

  const lu = schemaDeclaration.safeParse({
    membreId: donnees.get('membreId'),
    evenement: donnees.get('evenement'),
    lienParente: donnees.get('lienParente'),
    concerne: donnees.get('concerne') ?? '',
    description: donnees.get('description') ?? '',
    survenuLe: donnees.get('survenuLe'),
  })
  if (!lu.success) return erreursDeChamp(lu.error)

  const survenuLe = lireJour(lu.data.survenuLe)
  if (!survenuLe) return { erreur: 'Date invalide.', champs: { survenuLe: 'Date invalide.' } }

  const membre = await db.membre.findFirst({
    where: { id: lu.data.membreId, associationId: association.id },
    select: { id: true, type: true, prenom: true, nom: true, denomination: true, adhereLe: true },
  })
  if (!membre) return { erreur: 'Membre introuvable.' }

  // Barème exact, sinon celui qui vaut quel que soit le lien de parenté.
  const bareme =
    (await db.baremeEntraide.findFirst({
      where: {
        associationId: association.id,
        evenement: lu.data.evenement,
        lienParente: lu.data.lienParente,
        actif: true,
        archiveLe: null,
      },
      select: { id: true, montantAide: true, contributionParMembre: true, carenceMois: true },
    })) ??
    (await db.baremeEntraide.findFirst({
      where: {
        associationId: association.id,
        evenement: lu.data.evenement,
        lienParente: 'SANS_OBJET',
        actif: true,
        archiveLe: null,
      },
      select: { id: true, montantAide: true, contributionParMembre: true, carenceMois: true },
    }))

  /*
    Délai de carence.

    Beaucoup de règlements intérieurs prévoient qu'un nouvel adhérent ne
    bénéficie de l'entraide qu'après quelques mois. On ne bloque pas la
    déclaration — l'événement a eu lieu, il doit être consigné — mais on le
    signale au bureau, à qui revient la décision.
  */
  let avertissement: string | null = null
  if (bareme && bareme.carenceMois > 0) {
    const fin = new Date(membre.adhereLe)
    fin.setMonth(fin.getMonth() + bareme.carenceMois)
    if (survenuLe < fin) {
      avertissement = `Attention : ${nomMembre(membre)} est encore dans le délai de carence de ${bareme.carenceMois} mois. Le bureau tranche.`
    }
  }

  const evenement = await db.evenementEntraide.create({
    data: {
      associationId: association.id,
      membreId: membre.id,
      baremeId: bareme?.id ?? null,
      evenement: lu.data.evenement,
      lienParente: lu.data.lienParente,
      concerne: lu.data.concerne,
      description: lu.data.description,
      survenuLe,
      statut: 'DECLARE',
      montantAide: bareme?.montantAide ?? 0n,
    },
    select: { id: true },
  })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Déclaration d’événement d’entraide',
    objetType: 'EvenementEntraide',
    objetId: evenement.id,
    changements: {
      membre: nomMembre(membre),
      evenement: lu.data.evenement,
      montantPropose: bareme?.montantAide ?? 0n,
    },
  })

  rafraichir(asso)

  const nomEvenement = EVENEMENT_ENTRAIDE_LIBELLES[lu.data.evenement].toLowerCase()
  return {
    succes: avertissement
      ? `Déclaration enregistrée (${nomEvenement}). ${avertissement}`
      : bareme
        ? `Déclaration enregistrée. Aide proposée au barème : ${formatMontant(bareme.montantAide, association.devise)}.`
        : `Déclaration enregistrée. Aucun barème voté pour ce cas : le montant se fixe à la validation.`,
  }
}

// ── Décision du bureau ───────────────────────────────────────

const schemaDecision = z.object({
  evenementId: z.string().min(1),
  decision: z.enum(['VALIDE', 'REFUSE']),
  montant: z.string().trim(),
  motif: texte(300),
})

export async function deciderEvenement(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const { association, compte } = await exigerPermission(asso, 'entraide.valider')

  const lu = schemaDecision.safeParse({
    evenementId: donnees.get('evenementId'),
    decision: donnees.get('decision'),
    montant: donnees.get('montant') ?? '',
    motif: donnees.get('motif') ?? '',
  })
  if (!lu.success) return erreursDeChamp(lu.error)

  const evenement = await db.evenementEntraide.findFirst({
    where: { id: lu.data.evenementId, associationId: association.id },
    select: { id: true, statut: true, montantAide: true, montantVerse: true },
  })
  if (!evenement) return { erreur: 'Événement introuvable.' }
  if (evenement.montantVerse > 0n) {
    return { erreur: 'L’aide a déjà été versée : la décision ne se reprend plus.' }
  }

  if (lu.data.decision === 'REFUSE') {
    if (!lu.data.motif) {
      return {
        erreur: 'Un refus se motive — le membre a le droit de savoir pourquoi.',
        champs: { motif: 'Motif requis.' },
      }
    }

    await db.evenementEntraide.update({
      where: { id: evenement.id },
      data: { statut: 'REFUSE', motifRefus: lu.data.motif, valideLe: new Date(), valideParId: compte.id },
    })

    await journaliser({
      associationId: association.id,
      compteId: compte.id,
      action: 'Refus d’aide',
      objetType: 'EvenementEntraide',
      objetId: evenement.id,
      changements: { motif: lu.data.motif },
    })

    rafraichir(asso, evenement.id)
    return { succes: 'Refus enregistré.' }
  }

  const montant =
    lu.data.montant === ''
      ? evenement.montantAide
      : lireMontant(lu.data.montant, association.devise)
  if (montant === null || montant < 0n) {
    return { erreur: 'Montant invalide.', champs: { montant: 'Saisissez un montant.' } }
  }

  await db.evenementEntraide.update({
    where: { id: evenement.id },
    data: {
      statut: 'VALIDE',
      montantAide: montant,
      motifRefus: null,
      valideLe: new Date(),
      valideParId: compte.id,
    },
  })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Validation d’aide',
    objetType: 'EvenementEntraide',
    objetId: evenement.id,
    changements: { montant },
  })

  rafraichir(asso, evenement.id)
  return {
    succes: `Aide validée pour ${formatMontant(montant, association.devise)}. Elle peut être versée.`,
  }
}

// ── Versement de l'aide ──────────────────────────────────────

const schemaVersement = z.object({
  evenementId: z.string().min(1),
  caisseId: z.string().min(1, 'Choisissez une caisse.'),
  montant: z.string().trim(),
  date: z.string().trim().min(1, 'Date requise.'),
})

/**
 * Verse l'aide au membre : une sortie de caisse, rattachée à l'événement.
 *
 * Le mouvement porte l'origine, ce qui permet plus tard de remonter du
 * chiffre au deuil qui l'a motivé — c'est la question que pose une
 * assemblée quand elle relit le compte de l'année.
 */
export async function verserAide(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const { association, compte } = await exigerPermission(asso, 'entraide.ecrire')

  const lu = schemaVersement.safeParse({
    evenementId: donnees.get('evenementId'),
    caisseId: donnees.get('caisseId'),
    montant: donnees.get('montant') ?? '',
    date: donnees.get('date'),
  })
  if (!lu.success) return erreursDeChamp(lu.error)

  const date = lireJour(lu.data.date)
  if (!date) return { erreur: 'Date invalide.', champs: { date: 'Date invalide.' } }

  const evenement = await db.evenementEntraide.findFirst({
    where: { id: lu.data.evenementId, associationId: association.id },
    select: {
      id: true,
      statut: true,
      evenement: true,
      montantAide: true,
      montantVerse: true,
      membre: { select: { type: true, prenom: true, nom: true, denomination: true } },
    },
  })
  if (!evenement) return { erreur: 'Événement introuvable.' }

  // La validation est un vrai passage, pas une case à cocher : verser sans
  // elle contournerait la décision du bureau.
  if (evenement.statut !== 'VALIDE') {
    return { erreur: 'Cette aide doit d’abord être validée par le bureau.' }
  }
  if (evenement.montantVerse > 0n) return { erreur: 'Cette aide a déjà été versée.' }

  const montant =
    lu.data.montant === ''
      ? evenement.montantAide
      : lireMontant(lu.data.montant, association.devise)
  if (montant === null || montant <= 0n) {
    return { erreur: 'Montant invalide.', champs: { montant: 'Saisissez un montant.' } }
  }

  const caisse = await db.caisse.findFirst({
    where: { id: lu.data.caisseId, associationId: association.id, archiveeLe: null },
    select: { id: true, nom: true },
  })
  if (!caisse) return { erreur: 'Caisse introuvable.' }

  const solde = await soldeDeCaisse(association.id, caisse.id)
  if (montant > solde) {
    return {
      erreur: `${caisse.nom} ne contient que ${formatMontant(solde, association.devise)}.`,
      champs: { montant: 'Supérieur au solde.' },
    }
  }

  const beneficiaire = nomMembre(evenement.membre)
  const libelleEvenement =
    EVENEMENT_ENTRAIDE_LIBELLES[evenement.evenement as keyof typeof EVENEMENT_ENTRAIDE_LIBELLES] ??
    evenement.evenement

  await db.$transaction(async (tx) => {
    await tx.mouvementCaisse.create({
      data: {
        associationId: association.id,
        caisseId: caisse.id,
        sens: 'SORTIE',
        montant,
        libelle: `Aide ${libelleEvenement.toLowerCase()} — ${beneficiaire}`,
        rubrique: 'Aide entraide',
        date,
        statut: 'VALIDE',
        origineType: 'EvenementEntraide',
        origineId: evenement.id,
      },
    })

    await tx.evenementEntraide.update({
      where: { id: evenement.id },
      data: { statut: 'VERSE', montantVerse: montant },
    })
  })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Versement d’aide',
    objetType: 'EvenementEntraide',
    objetId: evenement.id,
    changements: { beneficiaire, montant, caisse: caisse.nom },
  })

  rafraichir(asso, evenement.id)
  return { succes: `${formatMontant(montant, association.devise)} versés à ${beneficiaire}.` }
}

// ── Contributions exceptionnelles ────────────────────────────

/**
 * Appelle la contribution exceptionnelle auprès des autres membres.
 *
 * Le bénéficiaire en est exclu : on ne demande pas à un endeuillé de
 * contribuer à sa propre aide. Les catégories dispensées de cotisation le
 * sont aussi — leur statut vaut pour l'exceptionnel comme pour l'ordinaire.
 *
 * Idempotent grâce à l'unicité `(évenement, membre)` : relancer l'appel
 * complète la liste sans doubler la part de personne.
 */
export async function appelerContributions(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const evenementId = String(donnees.get('evenementId') ?? '')
  const saisie = String(donnees.get('montant') ?? '').trim()
  const { association, compte } = await exigerPermission(asso, 'entraide.ecrire')

  const evenement = await db.evenementEntraide.findFirst({
    where: { id: evenementId, associationId: association.id },
    select: {
      id: true,
      membreId: true,
      statut: true,
      contributionAppelee: true,
      bareme: { select: { contributionParMembre: true } },
    },
  })
  if (!evenement) return { erreur: 'Événement introuvable.' }
  if (evenement.statut === 'REFUSE') {
    return { erreur: 'Cet événement a été refusé : rien à lever.' }
  }

  const montant =
    saisie === ''
      ? (evenement.bareme?.contributionParMembre ?? 0n)
      : lireMontant(saisie, association.devise)
  if (montant === null || montant <= 0n) {
    return {
      erreur: 'Indiquez la part demandée à chaque membre.',
      champs: { montant: 'Montant requis.' },
    }
  }

  const membres = await db.membre.findMany({
    where: {
      associationId: association.id,
      sortiLe: null,
      statut: { in: [...STATUTS_ACTIFS] },
      NOT: { id: evenement.membreId },
    },
    select: { id: true, categorie: { select: { exemptCotisation: true } } },
  })
  const eligibles = membres.filter((m) => m.categorie?.exemptCotisation !== true)

  const deja = await db.contributionEntraide.findMany({
    where: { evenementId: evenement.id },
    select: { membreId: true },
  })
  const vus = new Set(deja.map((c) => c.membreId))
  const aCreer = eligibles.filter((m) => !vus.has(m.id))

  if (aCreer.length === 0) {
    return { succes: 'Tous les membres ont déjà été appelés. Rien n’a été dupliqué.' }
  }

  await db.contributionEntraide.createMany({
    data: aCreer.map((m) => ({
      associationId: association.id,
      evenementId: evenement.id,
      membreId: m.id,
      montant,
      statut: 'A_REGLER',
    })),
  })

  await db.evenementEntraide.update({
    where: { id: evenement.id },
    data: { contributionAppelee: montant },
  })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Appel de contribution d’entraide',
    objetType: 'EvenementEntraide',
    objetId: evenement.id,
    changements: { montant, appeles: aCreer.length },
  })

  rafraichir(asso, evenement.id)
  return {
    succes: `${aCreer.length} membre${aCreer.length > 1 ? 's' : ''} appelé${aCreer.length > 1 ? 's' : ''} pour ${formatMontant(montant, association.devise)} chacun.`,
  }
}

/**
 * Encaisse la part d'un membre.
 *
 * Une contribution d'entraide n'est pas une cotisation : elle ne passe pas
 * par l'imputation FIFO, sinon l'argent donné pour un deuil irait solder des
 * arriérés de cotisation — et le groupe croirait avoir participé sans que la
 * famille en voie la couleur.
 */
export async function encaisserContribution(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const contributionId = String(donnees.get('contributionId') ?? '')
  const caisseId = String(donnees.get('caisseId') ?? '')
  const saisie = String(donnees.get('montant') ?? '').trim()
  const moyen = String(donnees.get('moyen') ?? 'ESPECES')
  const { association, compte } = await exigerPermission(asso, 'entraide.ecrire')

  const contribution = await db.contributionEntraide.findFirst({
    where: { id: contributionId, associationId: association.id },
    select: {
      id: true,
      montant: true,
      regle: true,
      evenementId: true,
      membre: { select: { id: true, type: true, prenom: true, nom: true, denomination: true } },
    },
  })
  if (!contribution) return { erreur: 'Contribution introuvable.' }

  const restant = contribution.montant - contribution.regle
  if (restant <= 0n) return { erreur: 'Cette part est déjà réglée.' }

  const montant = saisie === '' ? restant : lireMontant(saisie, association.devise)
  if (montant === null || montant <= 0n) {
    return { erreur: 'Montant invalide.', champs: { montant: 'Saisissez un montant.' } }
  }
  if (montant > restant) {
    return {
      erreur: `La part restante n’est que de ${formatMontant(restant, association.devise)}.`,
      champs: { montant: 'Supérieur au dû.' },
    }
  }

  const caisse = await db.caisse.findFirst({
    where: { id: caisseId, associationId: association.id, archiveeLe: null },
    select: { id: true, nom: true },
  })
  if (!caisse) return { erreur: 'Caisse introuvable.' }

  const nom = nomMembre(contribution.membre)
  const regle = contribution.regle + montant

  await db.$transaction(async (tx) => {
    const mouvement = await tx.mouvementCaisse.create({
      data: {
        associationId: association.id,
        caisseId: caisse.id,
        sens: 'ENTREE',
        montant,
        libelle: `Contribution entraide — ${nom}`,
        rubrique: 'Contributions entraide',
        date: new Date(new Date().setHours(0, 0, 0, 0)),
        statut: 'VALIDE',
        origineType: 'EvenementEntraide',
        origineId: contribution.evenementId,
      },
    })

    await tx.contributionEntraide.update({
      where: { id: contribution.id },
      data: { regle, statut: regle >= contribution.montant ? 'REGLE' : 'PARTIEL' },
    })

    await tx.reglement.create({
      data: {
        associationId: association.id,
        membreId: contribution.membre.id,
        caisseId: caisse.id,
        mouvementId: mouvement.id,
        montant,
        date: new Date(),
        moyen,
        statut: 'ENCAISSE',
        encaisseParId: compte.id,
      },
    })
  })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Encaissement de contribution d’entraide',
    objetType: 'ContributionEntraide',
    objetId: contribution.id,
    changements: { membre: nom, montant },
  })

  rafraichir(asso, contribution.evenementId)
  return { succes: `${formatMontant(montant, association.devise)} encaissés — part de ${nom}.` }
}

// ── Barèmes d'entraide ───────────────────────────────────────

const schemaBareme = z.object({
  evenement: z.enum(EVENEMENTS_ENTRAIDE),
  lienParente: z.enum(LIENS_PARENTE),
  libelle: texte(120),
  montantAide: z.string().trim(),
  contributionParMembre: z.string().trim(),
  carenceMois: z.coerce.number().int().min(0).max(60),
})

export async function creerBaremeEntraide(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const { association, compte } = await exigerPermission(asso, 'entraide.ecrire')

  const lu = schemaBareme.safeParse({
    evenement: donnees.get('evenement'),
    lienParente: donnees.get('lienParente'),
    libelle: donnees.get('libelle') ?? '',
    montantAide: donnees.get('montantAide') ?? '0',
    contributionParMembre: donnees.get('contributionParMembre') ?? '0',
    carenceMois: donnees.get('carenceMois') ?? '0',
  })
  if (!lu.success) return erreursDeChamp(lu.error)

  const montantAide = lireMontant(lu.data.montantAide || '0', association.devise)
  const contribution = lireMontant(lu.data.contributionParMembre || '0', association.devise)
  if (montantAide === null || montantAide < 0n || contribution === null || contribution < 0n) {
    return { erreur: 'Montant invalide.', champs: { montantAide: 'Montant invalide.' } }
  }

  try {
    const bareme = await db.baremeEntraide.upsert({
      // L'unicité porte sur (association, événement, lien) : revoter le
      // barème d'un décès met à jour celui qui existe plutôt que d'en
      // empiler un second, qui rendrait le montant applicable ambigu.
      where: {
        associationId_evenement_lienParente: {
          associationId: association.id,
          evenement: lu.data.evenement,
          lienParente: lu.data.lienParente,
        },
      },
      create: {
        associationId: association.id,
        evenement: lu.data.evenement,
        lienParente: lu.data.lienParente,
        libelle: lu.data.libelle,
        montantAide,
        contributionParMembre: contribution,
        carenceMois: lu.data.carenceMois,
        actif: true,
      },
      update: {
        libelle: lu.data.libelle,
        montantAide,
        contributionParMembre: contribution,
        carenceMois: lu.data.carenceMois,
        actif: true,
        archiveLe: null,
      },
      select: { id: true },
    })

    await journaliser({
      associationId: association.id,
      compteId: compte.id,
      action: 'Barème d’entraide voté',
      objetType: 'BaremeEntraide',
      objetId: bareme.id,
      changements: {
        evenement: lu.data.evenement,
        lienParente: lu.data.lienParente,
        montantAide,
        contribution,
      },
    })
  } catch {
    return { erreur: 'Ce barème n’a pas pu être enregistré.' }
  }

  rafraichir(asso)
  return { succes: 'Barème enregistré.' }
}
