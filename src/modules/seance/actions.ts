'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { journaliser } from '@core/audit'
import { exigerPermission } from '@core/auth/dal'
import { db } from '@core/db'
import { MOYENS, STATUTS_PRESENCE } from '@core/enums'
import { formatMontant, lireMontant } from '@core/format'
import { erreursDeChamp, type EtatFormulaire } from '@core/formulaire'
import { imputer } from '@modules/cotisations/imputation'

/**
 * La feuille de séance.
 *
 * C'est l'écran le plus utilisé d'une association : on ouvre la réunion, on
 * pointe qui est là, on encaisse au fur et à mesure que les membres se
 * présentent, et on clôture sur un solde juste. Tout s'y fait debout, sur un
 * téléphone, parfois avec du monde qui attend — d'où des actions courtes,
 * qui font chacune une seule chose.
 */

/** Recharge la feuille et tout ce qui en dépend. */
function rafraichir(asso: string, reunionId: string) {
  revalidatePath(`/${asso}/reunions/${reunionId}/seance`)
  revalidatePath(`/${asso}/reunions`)
  revalidatePath(`/${asso}/caisse`)
  revalidatePath(`/${asso}/aujourdhui`)
}

// ── Ouverture et clôture ─────────────────────────────────────

export async function ouvrirSeance(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const reunionId = String(donnees.get('reunionId') ?? '')
  const { association, compte } = await exigerPermission(asso, 'reunions.pointer')

  const reunion = await db.reunion.findFirst({
    where: { id: reunionId, associationId: association.id },
    select: { id: true, statut: true, titre: true },
  })
  if (!reunion) return { erreur: "Cette réunion n'existe pas dans cette association." }
  if (reunion.statut === 'ANNULEE') return { erreur: 'Cette réunion a été annulée.' }

  await db.reunion.update({ where: { id: reunionId }, data: { statut: 'EN_COURS' } })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Ouverture de séance',
    objetType: 'Réunion',
    objetId: reunionId,
    changements: { titre: reunion.titre },
  })

  rafraichir(asso, reunionId)
  return { succes: 'Séance ouverte.' }
}

/**
 * Clôture : fige le constat de quorum et inflige les amendes d'absence.
 *
 * Les amendes ne sont générées qu'ici, jamais au pointage : tant que la
 * séance est ouverte, un membre peut arriver en retard et repasser de
 * « absent » à « présent ». Créer l'amende au pointage obligerait à la
 * supprimer ensuite, et une amende supprimée laisse un doute.
 */
export async function cloturerSeance(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const reunionId = String(donnees.get('reunionId') ?? '')
  const { association, compte } = await exigerPermission(asso, 'reunions.ecrire')

  const reunion = await db.reunion.findFirst({
    where: { id: reunionId, associationId: association.id },
    select: {
      id: true,
      titre: true,
      statut: true,
      debutLe: true,
      quorumPourMille: true,
      amendeAbsence: true,
      presences: {
        select: { id: true, membreId: true, statut: true, retardMinutes: true },
      },
    },
  })
  if (!reunion) return { erreur: "Cette réunion n'existe pas dans cette association." }

  const presents = reunion.presences.filter((p) => p.statut === 'PRESENT').length
  const representes = reunion.presences.filter((p) => p.statut === 'REPRESENTE').length

  /*
    La base du quorum est le **corps électoral**, pas le nombre de lignes
    pointées.

    Compter les présences enregistrées donnerait un quorum toujours atteint :
    avec quatre membres pointés sur trente-deux, quatre participants feraient
    100 %. Une assemblée pourrait alors se croire en nombre et voter des
    décisions qu'elle n'a pas le droit de prendre.

    Les catégories sans droit de vote — membres d'honneur le plus souvent —
    en sont exclues, comme les membres sortis.
  */
  const base = await db.membre.count({
    where: {
      associationId: association.id,
      sortiLe: null,
      statut: { in: ['A_JOUR', 'EN_RETARD', 'EN_ATTENTE', 'SUSPENDU'] },
      OR: [{ categorieId: null }, { categorie: { droitDeVote: true } }],
    },
  })

  const absents = reunion.presences.filter((p) => p.statut === 'ABSENT')

  // On ne crée pas de doublon si la séance est clôturée deux fois.
  const dejaInfliges = await db.amende.findMany({
    where: { reunionId, motif: 'ABSENCE' },
    select: { membreId: true },
  })
  const dejaVus = new Set(dejaInfliges.map((a) => a.membreId))

  let infligees = 0
  if (reunion.amendeAbsence > 0n) {
    const aCreer = absents.filter((p) => !dejaVus.has(p.membreId))
    if (aCreer.length > 0) {
      await db.amende.createMany({
        data: aCreer.map((p) => ({
          associationId: association.id,
          membreId: p.membreId,
          reunionId,
          motif: 'ABSENCE',
          libelle: `Absence — ${reunion.titre}`,
          montant: reunion.amendeAbsence,
          statut: 'A_REGLER',
          infligeeLe: reunion.debutLe,
        })),
      })
      infligees = aCreer.length
    }
  }

  await db.reunion.update({
    where: { id: reunionId },
    data: {
      statut: 'TENUE',
      nbPresents: presents,
      nbRepresentes: representes,
      baseVotante: base,
      quorumAtteint:
        base > 0 && (presents + representes) * 1000 >= base * reunion.quorumPourMille,
    },
  })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Clôture de séance',
    objetType: 'Réunion',
    objetId: reunionId,
    changements: { presents, representes, base, amendesInfligees: infligees },
  })

  rafraichir(asso, reunionId)

  return {
    succes:
      infligees > 0
        ? `Séance clôturée. ${infligees} amende${infligees > 1 ? 's' : ''} d'absence infligée${infligees > 1 ? 's' : ''}.`
        : 'Séance clôturée.',
  }
}

// ── Pointage ─────────────────────────────────────────────────

const schemaPointage = z.object({
  membreId: z.string().min(1),
  statut: z.enum(STATUTS_PRESENCE),
  pouvoirAId: z
    .string()
    .trim()
    .transform((v) => (v === '' ? null : v))
    .nullable(),
})

/**
 * Pointe un membre. Une seule ligne change, en un geste.
 *
 * La présence est créée si elle n'existe pas : on ne convoque pas
 * formellement avant chaque assemblée mensuelle, les membres viennent.
 */
export async function pointer(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const reunionId = String(donnees.get('reunionId') ?? '')
  const { association } = await exigerPermission(asso, 'reunions.pointer')

  const lu = schemaPointage.safeParse({
    membreId: donnees.get('membreId'),
    statut: donnees.get('statut'),
    pouvoirAId: donnees.get('pouvoirAId') ?? '',
  })
  if (!lu.success) return erreursDeChamp(lu.error)

  const reunion = await db.reunion.findFirst({
    where: { id: reunionId, associationId: association.id },
    select: { id: true, debutLe: true },
  })
  if (!reunion) return { erreur: "Cette réunion n'existe pas dans cette association." }

  // Le membre doit appartenir à l'association : sans ce contrôle, un
  // identifiant glissé dans le formulaire pointerait quelqu'un d'ailleurs.
  const membre = await db.membre.findFirst({
    where: { id: lu.data.membreId, associationId: association.id },
    select: { id: true },
  })
  if (!membre) return { erreur: 'Membre introuvable.' }

  const { statut, pouvoirAId } = lu.data
  const donneesPresence = {
    statut,
    // Le porteur de pouvoir n'a de sens que si le membre est représenté.
    pouvoirAId: statut === 'REPRESENTE' ? pouvoirAId : null,
    arriveLe: statut === 'PRESENT' ? new Date() : null,
  }

  await db.presence.upsert({
    where: { reunionId_membreId: { reunionId, membreId: membre.id } },
    create: { reunionId, membreId: membre.id, ...donneesPresence },
    update: donneesPresence,
  })

  rafraichir(asso, reunionId)
  return null
}

// ── Encaissement ─────────────────────────────────────────────

const schemaEncaissement = z.object({
  membreId: z.string().min(1),
  montant: z.string().trim().min(1, 'Montant requis.'),
  moyen: z.enum(MOYENS),
  caisseId: z.string().min(1, 'Choisissez une caisse.'),
  reference: z
    .string()
    .trim()
    .max(80)
    .transform((v) => (v === '' ? null : v))
    .nullable(),
})

/**
 * Encaisse une somme et l'impute automatiquement, de la dette la plus
 * ancienne à la plus récente.
 *
 * C'est ainsi qu'un trésorier travaille réellement : le membre tend un
 * billet, on solde ses arriérés dans l'ordre. Lui faire choisir quelle
 * échéance il règle allongerait chaque passage, avec la file qui attend.
 *
 * Les amendes passent après les cotisations : la cotisation fait vivre
 * l'association, l'amende n'est qu'un rappel à l'ordre.
 */
export async function encaisser(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const reunionId = String(donnees.get('reunionId') ?? '')
  const { association, compte } = await exigerPermission(asso, 'cotisations.ecrire')

  const lu = schemaEncaissement.safeParse({
    membreId: donnees.get('membreId'),
    montant: donnees.get('montant'),
    moyen: donnees.get('moyen'),
    caisseId: donnees.get('caisseId'),
    reference: donnees.get('reference') ?? '',
  })
  if (!lu.success) return erreursDeChamp(lu.error)

  const montant = lireMontant(lu.data.montant, association.devise)
  if (montant === null || montant <= 0n) {
    return { erreur: 'Montant invalide.', champs: { montant: 'Saisissez un montant.' } }
  }

  const [membre, caisse] = await Promise.all([
    db.membre.findFirst({
      where: { id: lu.data.membreId, associationId: association.id },
      select: { id: true, prenom: true, nom: true, denomination: true, type: true },
    }),
    db.caisse.findFirst({
      where: { id: lu.data.caisseId, associationId: association.id, archiveeLe: null },
      select: { id: true },
    }),
  ])

  if (!membre) return { erreur: 'Membre introuvable.' }
  if (!caisse) return { erreur: 'Caisse introuvable.' }

  const resultat = await imputer({
    associationId: association.id,
    devise: association.devise,
    membreId: membre.id,
    caisseId: caisse.id,
    montant,
    moyen: lu.data.moyen,
    reference: lu.data.reference,
    encaisseParId: compte.id,
    libelle: `Encaissement — ${nomAffiche(membre)}`,
    origine: { type: 'Reunion', id: reunionId },
  })

  if (!resultat.ok) {
    return {
      erreur: resultat.erreur,
      champs: resultat.champ ? { [resultat.champ]: 'Supérieur au dû.' } : undefined,
    }
  }

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Encaissement en séance',
    objetType: 'Membre',
    objetId: membre.id,
    changements: { montant, moyen: lu.data.moyen, soldes: resultat.soldes },
  })

  rafraichir(asso, reunionId)

  return {
    succes:
      resultat.restantApres > 0n
        ? `${formatMontant(montant, association.devise)} encaissés. Reste ${formatMontant(resultat.restantApres, association.devise)}.`
        : `${formatMontant(montant, association.devise)} encaissés — ${nomAffiche(membre)} est à jour.`,
  }
}

function nomAffiche(membre: {
  type: string
  prenom: string | null
  nom: string | null
  denomination: string | null
}): string {
  if (membre.type === 'MORALE') return membre.denomination ?? 'Personne morale'
  return [membre.prenom, membre.nom].filter(Boolean).join(' ').trim() || 'Membre'
}
