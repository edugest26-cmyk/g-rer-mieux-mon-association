'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { journaliser } from '@core/audit'
import { exigerPermission } from '@core/auth/dal'
import { db } from '@core/db'
import { PERIODICITES } from '@core/enums'
import { formatMontant, lireMontant } from '@core/format'
import { erreursDeChamp, type EtatFormulaire } from '@core/formulaire'
import { bornesDuMois, libellePeriode } from '@modules/cotisations/periodes'
import { STATUTS_ACTIFS } from '@modules/membres/situation'

/**
 * Les cotisations.
 *
 * Un barème dit ce que doit un membre selon sa catégorie ; l'émission
 * transforme ce barème en échéances nominatives pour une période donnée.
 * C'est le geste qui remplit l'ardoise de chacun, et sans lui la feuille de
 * séance n'aurait rien à encaisser.
 *
 * L'émission est **idempotente** : la relancer pour un mois déjà émis ne
 * crée pas de doublon. Un trésorier qui hésite et clique deux fois ne doit
 * pas doubler la dette de trente personnes.
 */

function rafraichir(asso: string) {
  revalidatePath(`/${asso}/cotisations`)
  revalidatePath(`/${asso}/membres`)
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

// ── Émission des appels ──────────────────────────────────────

/**
 * Émet les appels de cotisation d'un mois.
 *
 * Sont appelés les membres présents dans l'association — un démissionnaire
 * ne doit plus rien — hors catégories dispensées : facturer zéro franc à un
 * membre d'honneur encombrerait sa fiche sans rien dire de vrai.
 */
export async function emettreAppels(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const periode = String(donnees.get('periode') ?? '')
  const { association, compte } = await exigerPermission(asso, 'cotisations.ecrire')

  const bornes = bornesDuMois(periode)
  if (!bornes) return { erreur: 'Période invalide.', champs: { periode: 'Choisissez un mois.' } }

  const baremes = await db.bareme.findMany({
    where: {
      associationId: association.id,
      archiveLe: null,
      estDroitEntree: false,
      periodicite: 'MENSUELLE',
    },
    select: { id: true, nom: true, montant: true, categorieId: true },
  })

  if (baremes.length === 0) {
    return {
      erreur:
        'Aucun barème mensuel actif. Créez-en un pour pouvoir appeler les cotisations.',
    }
  }

  const libelleMois = libellePeriode(bornes.debut)
  // Le 20 est l'échéance retenue par l'URDC comme par beaucoup
  // d'associations : après l'assemblée du mois, avant la fin.
  const echeance = new Date(bornes.debut.getFullYear(), bornes.debut.getMonth(), 20)

  let crees = 0
  const details: string[] = []

  for (const bareme of baremes) {
    const membres = await db.membre.findMany({
      where: {
        associationId: association.id,
        sortiLe: null,
        statut: { in: [...STATUTS_ACTIFS] },
        // Un barème sans catégorie s'applique à tout le monde ; sinon il ne
        // vise que la sienne.
        ...(bareme.categorieId ? { categorieId: bareme.categorieId } : {}),
      },
      select: { id: true, categorie: { select: { exemptCotisation: true } } },
    })

    // Les catégories dispensées sont écartées dans tous les cas : facturer
    // zéro franc à un membre d'honneur encombre sa fiche sans rien dire.
    const eligibles = membres.filter((m) => m.categorie?.exemptCotisation !== true)
    if (eligibles.length === 0) continue

    /*
      Idempotence.

      Il n'existe pas de contrainte d'unicité sur (membre, barème, période) —
      une association peut légitimement appeler deux fois dans un même mois,
      par exemple une cotisation exceptionnelle. On écarte donc les doublons
      en lisant ce qui existe déjà pour ce barème et ce mois, plutôt qu'en
      s'en remettant à la base.
    */
    const dejaAppeles = await db.appelCotisation.findMany({
      where: {
        associationId: association.id,
        baremeId: bareme.id,
        periodeDebut: { gte: bornes.debut, lt: bornes.suivant },
        membreId: { in: eligibles.map((m) => m.id) },
      },
      select: { membreId: true },
    })
    const vus = new Set(dejaAppeles.map((a) => a.membreId))
    const aCreer = eligibles.filter((m) => !vus.has(m.id))
    if (aCreer.length === 0) continue

    await db.appelCotisation.createMany({
      data: aCreer.map((m) => ({
        associationId: association.id,
        membreId: m.id,
        baremeId: bareme.id,
        libelle: `${bareme.nom} — ${libelleMois}`,
        montant: bareme.montant,
        statut: 'A_REGLER',
        periodeDebut: bornes.debut,
        periodeFin: bornes.fin,
        echeanceLe: echeance,
      })),
    })

    crees += aCreer.length
    details.push(`${bareme.nom} : ${aCreer.length}`)
  }

  if (crees === 0) {
    return { succes: `Les appels de ${libelleMois} étaient déjà émis. Rien n’a été dupliqué.` }
  }

  // Un membre à jour qui reçoit une nouvelle échéance ne l'est plus.
  await db.membre.updateMany({
    where: { associationId: association.id, statut: 'A_JOUR' },
    data: { statut: 'EN_RETARD' },
  })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Émission des appels de cotisation',
    objetType: 'Association',
    objetId: association.id,
    changements: { periode: libelleMois, crees, details },
  })

  rafraichir(asso)
  return {
    succes: `${crees} appel${crees > 1 ? 's' : ''} de cotisation émis pour ${libelleMois}.`,
  }
}

// ── Sort d'un appel ──────────────────────────────────────────

const schemaSortAppel = z.object({
  appelId: z.string().min(1),
  decision: z.enum(['EXONERE', 'ANNULE']),
  motif: texte(200),
})

/**
 * Exonère ou annule une échéance.
 *
 * Deux gestes distincts, volontairement séparés : on **exonère** un membre
 * qu'on dispense de payer — maladie, situation difficile, décision
 * d'assemblée — et on **annule** un appel émis par erreur. Le premier parle
 * de la personne, le second de la saisie ; les confondre rendrait les
 * statistiques de recouvrement fausses.
 */
export async function classerAppel(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const { association, compte } = await exigerPermission(asso, 'cotisations.ecrire')

  const lu = schemaSortAppel.safeParse({
    appelId: donnees.get('appelId'),
    decision: donnees.get('decision'),
    motif: donnees.get('motif') ?? '',
  })
  if (!lu.success) return erreursDeChamp(lu.error)

  const appel = await db.appelCotisation.findFirst({
    where: { id: lu.data.appelId, associationId: association.id },
    select: { id: true, libelle: true, montant: true, regle: true, statut: true, membreId: true },
  })
  if (!appel) return { erreur: 'Échéance introuvable.' }

  // Une échéance déjà réglée en partie ne s'efface pas d'un trait : il
  // faudrait rembourser, et un remboursement est une sortie de caisse.
  if (appel.regle > 0n) {
    return {
      erreur: `Cette échéance a déjà reçu ${formatMontant(appel.regle, association.devise)}. Passez par un remboursement en caisse.`,
    }
  }
  if (appel.statut === 'EXONERE' || appel.statut === 'ANNULE') {
    return { erreur: 'Cette échéance est déjà classée.' }
  }

  await db.appelCotisation.update({
    where: { id: appel.id },
    data: {
      statut: lu.data.decision,
      notes: lu.data.motif,
    },
  })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: lu.data.decision === 'EXONERE' ? 'Exonération de cotisation' : 'Annulation d’appel',
    objetType: 'AppelCotisation',
    objetId: appel.id,
    changements: { libelle: appel.libelle, montant: appel.montant, motif: lu.data.motif },
  })

  rafraichir(asso)
  revalidatePath(`/${asso}/membres/${appel.membreId}`)
  return { succes: lu.data.decision === 'EXONERE' ? 'Membre exonéré.' : 'Appel annulé.' }
}

// ── Barèmes ──────────────────────────────────────────────────

const schemaBareme = z.object({
  nom: z.string().trim().min(1, 'Donnez un nom à ce barème.').max(80),
  montant: z.string().trim().min(1, 'Montant requis.'),
  periodicite: z.enum(PERIODICITES),
  categorieId: texte(40),
  estDroitEntree: z.coerce.boolean(),
  description: texte(300),
})

export async function creerBareme(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const { association, compte } = await exigerPermission(asso, 'cotisations.ecrire')

  const lu = schemaBareme.safeParse({
    nom: donnees.get('nom'),
    montant: donnees.get('montant'),
    periodicite: donnees.get('periodicite'),
    categorieId: donnees.get('categorieId') ?? '',
    estDroitEntree: donnees.get('estDroitEntree') === 'on',
    description: donnees.get('description') ?? '',
  })
  if (!lu.success) return erreursDeChamp(lu.error)

  const montant = lireMontant(lu.data.montant, association.devise)
  if (montant === null || montant < 0n) {
    return { erreur: 'Montant invalide.', champs: { montant: 'Saisissez un montant.' } }
  }

  if (lu.data.categorieId) {
    const categorie = await db.categorieMembre.findFirst({
      where: { id: lu.data.categorieId, associationId: association.id },
      select: { id: true },
    })
    if (!categorie) {
      return { erreur: 'Catégorie inconnue.', champs: { categorieId: 'Choisissez une catégorie.' } }
    }
  }

  const bareme = await db.bareme.create({
    data: {
      associationId: association.id,
      nom: lu.data.nom,
      description: lu.data.description,
      montant,
      periodicite: lu.data.periodicite,
      categorieId: lu.data.categorieId,
      estDroitEntree: lu.data.estDroitEntree,
    },
    select: { id: true, nom: true },
  })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Création de barème',
    objetType: 'Bareme',
    objetId: bareme.id,
    changements: { nom: bareme.nom, montant, periodicite: lu.data.periodicite },
  })

  rafraichir(asso)
  return { succes: `Barème « ${bareme.nom} » créé.` }
}

/**
 * Archive un barème.
 *
 * On n'en supprime pas : les échéances déjà émises y renvoient, et perdre
 * ce lien rendrait incompréhensible la raison d'une dette de 2024.
 */
export async function archiverBareme(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const baremeId = String(donnees.get('baremeId') ?? '')
  const { association, compte } = await exigerPermission(asso, 'cotisations.ecrire')

  const bareme = await db.bareme.findFirst({
    where: { id: baremeId, associationId: association.id },
    select: { id: true, nom: true, archiveLe: true },
  })
  if (!bareme) return { erreur: 'Barème introuvable.' }

  await db.bareme.update({
    where: { id: baremeId },
    // Le même bouton remet en service : archiver n'est pas une décision
    // définitive, un barème suspendu une année peut resservir.
    data: { archiveLe: bareme.archiveLe ? null : new Date() },
  })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: bareme.archiveLe ? 'Remise en service de barème' : 'Archivage de barème',
    objetType: 'Bareme',
    objetId: baremeId,
    changements: { nom: bareme.nom },
  })

  rafraichir(asso)
  return { succes: bareme.archiveLe ? 'Barème remis en service.' : 'Barème archivé.' }
}
