import 'server-only'

import { db } from '@core/db'
import { formatMontant, type Devise } from '@core/format'

/**
 * Imputation d'un encaissement.
 *
 * Un membre tend un billet ; le trésorier ne lui demande pas quelle échéance
 * il règle. La somme solde les dettes de la plus ancienne à la plus récente,
 * cotisations d'abord, amendes ensuite : la cotisation fait vivre
 * l'association, l'amende n'est qu'un rappel à l'ordre.
 *
 * Cette logique vit ici, et non dans la feuille de séance, parce qu'on
 * encaisse aussi hors réunion — un membre qui passe chez le trésorier, un
 * virement mobile money reçu un mardi soir. Deux implémentations finiraient
 * par diverger, et deux versements identiques ne solderaient plus les mêmes
 * échéances.
 */

export type Imputation =
  | { ok: true; montant: bigint; restantApres: bigint; soldes: string[]; mouvementId: string }
  | { ok: false; erreur: string; champ?: string }

export async function imputer(params: {
  associationId: string
  devise: Devise
  membreId: string
  caisseId: string
  montant: bigint
  moyen: string
  reference: string | null
  encaisseParId: string
  libelle: string
  /// Module à l'origine de l'encaissement, pour remonter du chiffre au geste.
  origine?: { type: string; id: string } | null
  date?: Date
}): Promise<Imputation> {
  const { associationId, membreId, montant, devise } = params
  const maintenant = params.date ?? new Date()

  const [appels, amendes] = await Promise.all([
    db.appelCotisation.findMany({
      where: { associationId, membreId, statut: { in: ['A_REGLER', 'PARTIEL'] } },
      orderBy: { periodeDebut: 'asc' },
      select: { id: true, libelle: true, montant: true, regle: true },
    }),
    db.amende.findMany({
      where: { associationId, membreId, statut: { in: ['A_REGLER', 'PARTIEL'] } },
      orderBy: { infligeeLe: 'asc' },
      select: { id: true, libelle: true, montant: true, regle: true },
    }),
  ])

  const du =
    appels.reduce((s, a) => s + (a.montant - a.regle), 0n) +
    amendes.reduce((s, a) => s + (a.montant - a.regle), 0n)

  if (du === 0n) return { ok: false, erreur: "Ce membre n'a rien à régler." }
  if (montant > du) {
    return {
      ok: false,
      erreur: `Le montant dépasse ce qui est dû (${formatMontant(du, devise)}).`,
      champ: 'montant',
    }
  }

  /*
    Tout se joue dans une transaction.

    Sans elle, une coupure entre la création du mouvement et celle des
    règlements laisserait de l'argent dans la caisse sans dette soldée en
    face : le solde serait juste, l'ardoise du membre fausse, et personne ne
    saurait lequel des deux croire.
  */
  return db.$transaction(async (tx) => {
    // Un seul mouvement pour l'ensemble : c'est un versement, même s'il
    // solde trois échéances. Le détail vit dans les règlements.
    const mouvement = await tx.mouvementCaisse.create({
      data: {
        associationId,
        caisseId: params.caisseId,
        sens: 'ENTREE',
        montant,
        libelle: params.libelle,
        rubrique: 'Cotisations',
        date: maintenant,
        statut: 'VALIDE',
        origineType: params.origine?.type ?? null,
        origineId: params.origine?.id ?? null,
      },
    })

    let reste = montant
    const soldes: string[] = []
    let premier = true

    const commun = {
      associationId,
      membreId,
      caisseId: params.caisseId,
      date: maintenant,
      moyen: params.moyen,
      referenceTransaction: params.reference,
      statut: 'ENCAISSE',
      encaisseParId: params.encaisseParId,
    }

    for (const appel of appels) {
      if (reste <= 0n) break
      const restant = appel.montant - appel.regle
      const impute = reste < restant ? reste : restant
      reste -= impute

      const regle = appel.regle + impute
      await tx.appelCotisation.update({
        where: { id: appel.id },
        data: { regle, statut: regle >= appel.montant ? 'REGLE' : 'PARTIEL' },
      })
      await tx.reglement.create({
        data: {
          ...commun,
          appelId: appel.id,
          // Le mouvement n'est rattaché qu'au premier règlement : la
          // relation est unique, et le total y figure déjà.
          mouvementId: premier ? mouvement.id : null,
          montant: impute,
        },
      })
      premier = false
      if (regle >= appel.montant) soldes.push(appel.libelle)
    }

    for (const amende of amendes) {
      if (reste <= 0n) break
      const restant = amende.montant - amende.regle
      const impute = reste < restant ? reste : restant
      reste -= impute

      const regle = amende.regle + impute
      await tx.amende.update({
        where: { id: amende.id },
        data: { regle, statut: regle >= amende.montant ? 'REGLE' : 'PARTIEL' },
      })
      await tx.reglement.create({
        data: {
          ...commun,
          amendeId: amende.id,
          mouvementId: premier ? mouvement.id : null,
          montant: impute,
        },
      })
      premier = false
      if (regle >= amende.montant) soldes.push(amende.libelle ?? 'Amende')
    }

    // Le statut du membre suit son ardoise : une fiche qui affiche « à jour »
    // alors qu'il reste une échéance n'est plus consultable de bonne foi.
    await tx.membre.updateMany({
      where: { id: membreId, associationId, statut: { in: ['A_JOUR', 'EN_RETARD'] } },
      data: { statut: du - montant > 0n ? 'EN_RETARD' : 'A_JOUR' },
    })

    return {
      ok: true as const,
      montant,
      restantApres: du - montant,
      soldes,
      mouvementId: mouvement.id,
    }
  })
}

/** Ce qu'un membre doit encore, cotisations et amendes confondues. */
export async function resteDu(associationId: string, membreId: string): Promise<bigint> {
  const [appels, amendes] = await Promise.all([
    db.appelCotisation.aggregate({
      where: { associationId, membreId, statut: { in: ['A_REGLER', 'PARTIEL'] } },
      _sum: { montant: true, regle: true },
    }),
    db.amende.aggregate({
      where: { associationId, membreId, statut: { in: ['A_REGLER', 'PARTIEL'] } },
      _sum: { montant: true, regle: true },
    }),
  ])

  return (
    (appels._sum.montant ?? 0n) -
    (appels._sum.regle ?? 0n) +
    (amendes._sum.montant ?? 0n) -
    (amendes._sum.regle ?? 0n)
  )
}

/**
 * Ardoise de plusieurs membres en deux requêtes.
 *
 * La liste des membres affiche le dû de chacun : une requête par ligne
 * ferait trente-deux allers-retours pour un écran, et bien davantage pour
 * une association qui en compte trois cents.
 */
export async function resteDuParMembre(
  associationId: string,
  membreIds: string[],
): Promise<Map<string, bigint>> {
  if (membreIds.length === 0) return new Map()

  const filtre = {
    associationId,
    membreId: { in: membreIds },
    statut: { in: ['A_REGLER', 'PARTIEL'] },
  }

  const [appels, amendes] = await Promise.all([
    db.appelCotisation.groupBy({
      by: ['membreId'],
      where: filtre,
      _sum: { montant: true, regle: true },
    }),
    db.amende.groupBy({
      by: ['membreId'],
      where: filtre,
      _sum: { montant: true, regle: true },
    }),
  ])

  const dus = new Map<string, bigint>()
  for (const groupe of [...appels, ...amendes]) {
    const restant = (groupe._sum.montant ?? 0n) - (groupe._sum.regle ?? 0n)
    dus.set(groupe.membreId, (dus.get(groupe.membreId) ?? 0n) + restant)
  }
  return dus
}
