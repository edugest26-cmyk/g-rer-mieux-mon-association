'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'

import { journaliser } from '@core/audit'
import { exigerPermission } from '@core/auth/dal'
import { db } from '@core/db'
import { MODES_ATTRIBUTION, PERIODICITES_TONTINE } from '@core/enums'
import { formatMontant, lireJour, lireMontant, nomMembre } from '@core/format'
import { erreursDeChamp, type EtatFormulaire } from '@core/formulaire'

/**
 * La tontine.
 *
 * Épargne rotative : chacun verse une mise à chaque tour, et l'ensemble des
 * mises revient à un participant, selon un ordre convenu d'avance.
 *
 * **L'argent ne rejoint pas la caisse de l'association.** Il transite d'une
 * main à l'autre : ce qui est collecté au tour trois repart le jour même
 * chez le bénéficiaire du tour trois. Le porter au livre de caisse gonflerait
 * un solde dont l'association ne dispose pas, et le trésorier croirait
 * disposer d'un argent qui ne lui appartient à aucun moment. La tontine tient
 * donc sa propre comptabilité, et n'apparaît pas dans le disponible.
 *
 * Deux règles font tenir une tontine, et le code doit les rendre
 * vérifiables :
 *
 * · un participant qui a déjà reçu continue de verser jusqu'au bout ;
 * · l'ordre de passage est arrêté au départ, et ne change pas en cours de
 *   route sans décision collective.
 */

function rafraichir(asso: string, tontineId?: string) {
  revalidatePath(`/${asso}/tontine`)
  if (tontineId) revalidatePath(`/${asso}/tontine/${tontineId}`)
  revalidatePath(`/${asso}/aujourdhui`)
}

const texte = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable()

// ── Création ─────────────────────────────────────────────────

const schemaTontine = z.object({
  nom: z.string().trim().min(1, 'Donnez un nom à cette tontine.').max(80),
  description: texte(300),
  mise: z.string().trim().min(1, 'Mise requise.'),
  periodicite: z.enum(PERIODICITES_TONTINE),
  modeAttribution: z.enum(MODES_ATTRIBUTION),
  debutLe: z.string().trim().min(1, 'Date de début requise.'),
  penaliteRetard: z.string().trim(),
})

export async function creerTontine(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const { association, compte } = await exigerPermission(asso, 'tontine.ecrire')

  const lu = schemaTontine.safeParse({
    nom: donnees.get('nom'),
    description: donnees.get('description') ?? '',
    mise: donnees.get('mise'),
    periodicite: donnees.get('periodicite'),
    modeAttribution: donnees.get('modeAttribution'),
    debutLe: donnees.get('debutLe'),
    penaliteRetard: donnees.get('penaliteRetard') ?? '0',
  })
  if (!lu.success) return erreursDeChamp(lu.error)

  const mise = lireMontant(lu.data.mise, association.devise)
  if (mise === null || mise <= 0n) {
    return { erreur: 'Mise invalide.', champs: { mise: 'Saisissez un montant.' } }
  }

  const penalite = lireMontant(lu.data.penaliteRetard || '0', association.devise)
  if (penalite === null || penalite < 0n) {
    return { erreur: 'Pénalité invalide.', champs: { penaliteRetard: 'Montant invalide.' } }
  }

  const debutLe = lireJour(lu.data.debutLe)
  if (!debutLe) return { erreur: 'Date invalide.', champs: { debutLe: 'Date invalide.' } }

  const tontine = await db.tontine.create({
    data: {
      associationId: association.id,
      nom: lu.data.nom,
      description: lu.data.description,
      mise,
      periodicite: lu.data.periodicite,
      modeAttribution: lu.data.modeAttribution,
      debutLe,
      penaliteRetard: penalite,
      statut: 'PREPARATION',
    },
    select: { id: true, nom: true },
  })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Création de tontine',
    objetType: 'Tontine',
    objetId: tontine.id,
    changements: { nom: tontine.nom, mise, periodicite: lu.data.periodicite },
  })

  rafraichir(asso)
  redirect(`/${asso}/tontine/${tontine.id}`)
}

// ── Participants ─────────────────────────────────────────────

/**
 * Inscrit un participant, au rang suivant.
 *
 * On n'ajoute plus personne une fois la tontine lancée : les tours sont
 * créés au démarrage, un par participant, et glisser quelqu'un au milieu
 * décalerait l'ordre de passage que tout le monde a accepté.
 */
export async function ajouterParticipant(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const tontineId = String(donnees.get('tontineId') ?? '')
  const membreId = String(donnees.get('membreId') ?? '')
  const parts = Math.max(1, Number(donnees.get('parts') ?? 1) || 1)
  const { association, compte } = await exigerPermission(asso, 'tontine.ecrire')

  const tontine = await db.tontine.findFirst({
    where: { id: tontineId, associationId: association.id },
    select: { id: true, statut: true, nom: true },
  })
  if (!tontine) return { erreur: 'Tontine introuvable.' }
  if (tontine.statut !== 'PREPARATION') {
    return {
      erreur:
        'La tontine est lancée : l’ordre de passage est arrêté et ne se modifie plus sans décision collective.',
    }
  }

  const membre = await db.membre.findFirst({
    where: { id: membreId, associationId: association.id, sortiLe: null },
    select: { id: true, type: true, prenom: true, nom: true, denomination: true },
  })
  if (!membre) return { erreur: 'Membre introuvable.' }

  const dernier = await db.participantTontine.findFirst({
    where: { tontineId },
    orderBy: { rang: 'desc' },
    select: { rang: true },
  })

  try {
    await db.participantTontine.create({
      data: {
        tontineId,
        membreId: membre.id,
        rang: (dernier?.rang ?? 0) + 1,
        parts,
      },
    })
  } catch {
    return { erreur: `${nomMembre(membre)} participe déjà à cette tontine.` }
  }

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Inscription à une tontine',
    objetType: 'Tontine',
    objetId: tontineId,
    changements: { membre: nomMembre(membre), rang: (dernier?.rang ?? 0) + 1, parts },
  })

  rafraichir(asso, tontineId)
  return { succes: `${nomMembre(membre)} inscrit au rang ${(dernier?.rang ?? 0) + 1}.` }
}

export async function retirerParticipant(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const participantId = String(donnees.get('participantId') ?? '')
  const { association, compte } = await exigerPermission(asso, 'tontine.ecrire')

  const participant = await db.participantTontine.findFirst({
    where: { id: participantId, tontine: { associationId: association.id } },
    select: {
      id: true,
      rang: true,
      tontineId: true,
      tontine: { select: { statut: true } },
      participant: { select: { type: true, prenom: true, nom: true, denomination: true } },
    },
  })
  if (!participant) return { erreur: 'Participant introuvable.' }
  if (participant.tontine.statut !== 'PREPARATION') {
    return { erreur: 'La tontine est lancée : on ne retire plus de participant.' }
  }

  await db.$transaction(async (tx) => {
    await tx.participantTontine.delete({ where: { id: participantId } })
    // Les rangs se resserrent, sinon il manquerait un numéro dans l'ordre
    // de passage et le tour correspondant n'aurait pas de bénéficiaire.
    const suivants = await tx.participantTontine.findMany({
      where: { tontineId: participant.tontineId, rang: { gt: participant.rang } },
      orderBy: { rang: 'asc' },
      select: { id: true, rang: true },
    })
    for (const s of suivants) {
      await tx.participantTontine.update({ where: { id: s.id }, data: { rang: s.rang - 1 } })
    }
  })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Retrait d’un participant',
    objetType: 'Tontine',
    objetId: participant.tontineId,
    changements: { membre: nomMembre(participant.participant) },
  })

  rafraichir(asso, participant.tontineId)
  return { succes: 'Participant retiré, rangs resserrés.' }
}

// ── Lancement ────────────────────────────────────────────────

/**
 * Lance la tontine : un tour par participant, dans l'ordre des rangs.
 *
 * C'est le moment où l'ordre de passage devient opposable. Après cela,
 * chacun sait quand vient son tour, et la liste ne bouge plus.
 */
export async function lancerTontine(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const tontineId = String(donnees.get('tontineId') ?? '')
  const { association, compte } = await exigerPermission(asso, 'tontine.ecrire')

  const tontine = await db.tontine.findFirst({
    where: { id: tontineId, associationId: association.id },
    select: {
      id: true,
      nom: true,
      statut: true,
      mise: true,
      debutLe: true,
      periodicite: true,
      participants: {
        where: { sortiLe: null },
        orderBy: { rang: 'asc' },
        select: { id: true, rang: true, parts: true },
      },
    },
  })
  if (!tontine) return { erreur: 'Tontine introuvable.' }
  if (tontine.statut !== 'PREPARATION') return { erreur: 'Cette tontine est déjà lancée.' }
  if (tontine.participants.length < 2) {
    return { erreur: 'Il faut au moins deux participants pour qu’une tontine tourne.' }
  }

  const partsTotales = tontine.participants.reduce((s, p) => s + p.parts, 0)
  const attendu = tontine.mise * BigInt(partsTotales)

  await db.$transaction(async (tx) => {
    await tx.tourTontine.createMany({
      data: tontine.participants.map((p, index) => ({
        tontineId,
        numero: index + 1,
        beneficiaireId: p.id,
        prevuLe: dateDuTour(tontine.debutLe, tontine.periodicite, index),
        montantAttendu: attendu,
        statut: index === 0 ? 'EN_COURS' : 'A_VENIR',
      })),
    })

    await tx.tontine.update({ where: { id: tontineId }, data: { statut: 'EN_COURS' } })
  })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Lancement de tontine',
    objetType: 'Tontine',
    objetId: tontineId,
    changements: { nom: tontine.nom, tours: tontine.participants.length, attenduParTour: attendu },
  })

  rafraichir(asso, tontineId)
  return {
    succes: `Tontine lancée : ${tontine.participants.length} tours, ${formatMontant(attendu, association.devise)} attendus à chaque tour.`,
  }
}

/** Date prévisionnelle du tour `index`, selon la périodicité. */
function dateDuTour(debut: Date, periodicite: string, index: number): Date | null {
  const d = new Date(debut)
  switch (periodicite) {
    case 'HEBDOMADAIRE':
      d.setDate(d.getDate() + 7 * index)
      return d
    case 'QUINZAINE':
      d.setDate(d.getDate() + 14 * index)
      return d
    case 'MENSUELLE':
      d.setMonth(d.getMonth() + index)
      return d
    default:
      // `PAR_REUNION` : la tontine se tient à chaque assemblée, sans date
      // fixe au calendrier. Annoncer une date serait inventer.
      return null
  }
}

// ── Mises ────────────────────────────────────────────────────

/**
 * Enregistre la mise d'un participant pour un tour.
 *
 * Aucun mouvement de caisse : l'argent d'une tontine ne passe pas par
 * l'association. Le tour tient son propre compte, et c'est lui qui dit ce
 * qui revient au bénéficiaire.
 */
export async function enregistrerMise(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const tourId = String(donnees.get('tourId') ?? '')
  const participantId = String(donnees.get('participantId') ?? '')
  const saisie = String(donnees.get('montant') ?? '').trim()
  const { association, compte } = await exigerPermission(asso, 'tontine.ecrire')

  const tour = await db.tourTontine.findFirst({
    where: { id: tourId, tontine: { associationId: association.id } },
    select: {
      id: true,
      numero: true,
      statut: true,
      tontineId: true,
      tontine: { select: { mise: true, penaliteRetard: true } },
    },
  })
  if (!tour) return { erreur: 'Tour introuvable.' }
  if (tour.statut === 'VERSE' || tour.statut === 'ANNULE') {
    return { erreur: 'Ce tour est clos.' }
  }

  const participant = await db.participantTontine.findFirst({
    where: { id: participantId, tontineId: tour.tontineId },
    select: {
      id: true,
      parts: true,
      participant: { select: { type: true, prenom: true, nom: true, denomination: true } },
    },
  })
  if (!participant) return { erreur: 'Participant introuvable.' }

  const du = tour.tontine.mise * BigInt(participant.parts)
  const montant = saisie === '' ? du : lireMontant(saisie, association.devise)
  if (montant === null || montant <= 0n) {
    return { erreur: 'Montant invalide.', champs: { montant: 'Saisissez un montant.' } }
  }

  const existante = await db.miseTontine.findUnique({
    where: { tourId_participantId: { tourId, participantId } },
    select: { id: true, regle: true, montant: true },
  })

  const regle = (existante?.regle ?? 0n) + montant
  if (regle > du) {
    return {
      erreur: `La mise de ce tour n’est que de ${formatMontant(du, association.devise)}.`,
      champs: { montant: 'Supérieur à la mise.' },
    }
  }

  await db.miseTontine.upsert({
    where: { tourId_participantId: { tourId, participantId } },
    create: {
      tourId,
      participantId,
      montant: du,
      regle: montant,
      statut: montant >= du ? 'VERSE' : 'PARTIEL',
      verseLe: montant >= du ? new Date() : null,
    },
    update: {
      regle,
      statut: regle >= du ? 'VERSE' : 'PARTIEL',
      verseLe: regle >= du ? new Date() : null,
    },
  })

  // Le collecté du tour se recalcule à partir des mises : le stocker sans
  // le recalculer laisserait un total qui ne correspond à rien.
  const mises = await db.miseTontine.aggregate({
    where: { tourId },
    _sum: { regle: true },
  })
  await db.tourTontine.update({
    where: { id: tourId },
    data: { montantCollecte: mises._sum.regle ?? 0n, statut: 'EN_COURS' },
  })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Mise de tontine',
    objetType: 'TourTontine',
    objetId: tourId,
    changements: { participant: nomMembre(participant.participant), montant, tour: tour.numero },
  })

  rafraichir(asso, tour.tontineId)
  return {
    succes: `${formatMontant(montant, association.devise)} reçus de ${nomMembre(participant.participant)}.`,
  }
}

// ── Versement du tour ────────────────────────────────────────

/**
 * Remet la collecte au bénéficiaire et ouvre le tour suivant.
 *
 * On ne verse que ce qui a été collecté, jamais le montant attendu : si
 * trois participants n'ont pas versé, le bénéficiaire reçoit moins, et
 * c'est précisément ce que la tontine doit montrer plutôt que masquer.
 */
export async function verserTour(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const tourId = String(donnees.get('tourId') ?? '')
  const { association, compte } = await exigerPermission(asso, 'tontine.ecrire')

  const tour = await db.tourTontine.findFirst({
    where: { id: tourId, tontine: { associationId: association.id } },
    select: {
      id: true,
      numero: true,
      statut: true,
      tontineId: true,
      montantCollecte: true,
      montantAttendu: true,
      beneficiaire: {
        select: {
          id: true,
          participant: { select: { type: true, prenom: true, nom: true, denomination: true } },
        },
      },
    },
  })
  if (!tour) return { erreur: 'Tour introuvable.' }
  if (tour.statut === 'VERSE') return { erreur: 'Ce tour a déjà été versé.' }
  if (!tour.beneficiaire) return { erreur: 'Ce tour n’a pas de bénéficiaire désigné.' }
  if (tour.montantCollecte <= 0n) return { erreur: 'Rien n’a encore été collecté pour ce tour.' }

  const [suivant, restants] = await Promise.all([
    db.tourTontine.findFirst({
      where: { tontineId: tour.tontineId, numero: tour.numero + 1 },
      select: { id: true },
    }),
    db.tourTontine.count({
      where: { tontineId: tour.tontineId, statut: { notIn: ['VERSE', 'ANNULE'] }, id: { not: tourId } },
    }),
  ])

  await db.$transaction(async (tx) => {
    await tx.tourTontine.update({
      where: { id: tourId },
      data: { statut: 'VERSE', montantVerse: tour.montantCollecte, tenuLe: new Date() },
    })

    // Les mises non versées d'un tour clos deviennent des retards : le
    // bénéficiaire a reçu moins que prévu, et il faut pouvoir dire de qui
    // vient le manque.
    await tx.miseTontine.updateMany({
      where: { tourId, statut: { in: ['A_VERSER', 'PARTIEL'] } },
      data: { statut: 'EN_RETARD' },
    })

    if (suivant) {
      await tx.tourTontine.update({ where: { id: suivant.id }, data: { statut: 'EN_COURS' } })
    } else if (restants === 0) {
      await tx.tontine.update({
        where: { id: tour.tontineId },
        data: { statut: 'TERMINEE', finLe: new Date() },
      })
    }
  })

  const nom = nomMembre(tour.beneficiaire.participant)

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Versement d’un tour de tontine',
    objetType: 'TourTontine',
    objetId: tourId,
    changements: { beneficiaire: nom, montant: tour.montantCollecte, tour: tour.numero },
  })

  rafraichir(asso, tour.tontineId)

  const manque = tour.montantAttendu - tour.montantCollecte
  return {
    succes:
      manque > 0n
        ? `${formatMontant(tour.montantCollecte, association.devise)} remis à ${nom}. Il manque ${formatMontant(manque, association.devise)} : les mises non versées passent en retard.`
        : `${formatMontant(tour.montantCollecte, association.devise)} remis à ${nom}. Tour complet.`,
  }
}
