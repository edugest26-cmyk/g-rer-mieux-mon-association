import 'server-only'

import { db } from '@core/db'

/**
 * Soldes de caisse.
 *
 * Le solde n'est pas stocké : il se recalcule à partir du solde initial et
 * des mouvements validés. Une colonne « solde » qu'il faudrait tenir à jour
 * à chaque écriture finirait par diverger du journal, et c'est le journal
 * qui fait foi devant l'assemblée.
 *
 * Les mouvements annulés sont exclus : une opération annulée reste visible
 * au journal — c'est ce qui permet d'expliquer un écart — mais elle ne
 * compte plus dans l'argent disponible.
 */
export type SoldeCaisse = {
  id: string
  nom: string
  type: string
  soldeInitial: bigint
  entrees: bigint
  sorties: bigint
  solde: bigint
  detenteur: string | null
}

export async function soldesDesCaisses(associationId: string): Promise<SoldeCaisse[]> {
  const [caisses, mouvements] = await Promise.all([
    db.caisse.findMany({
      where: { associationId, archiveeLe: null },
      orderBy: [{ type: 'asc' }, { nom: 'asc' }],
      select: {
        id: true,
        nom: true,
        type: true,
        soldeInitial: true,
        detenteurId: true,
      },
    }),
    db.mouvementCaisse.groupBy({
      by: ['caisseId', 'sens'],
      where: { associationId, statut: 'VALIDE' },
      _sum: { montant: true },
    }),
  ])

  // Le détenteur est un membre : on ne charge son nom que si des caisses en
  // désignent un, ce qui n'est pas toujours le cas.
  const detenteurIds = caisses.map((c) => c.detenteurId).filter((v): v is string => v !== null)
  const detenteurs =
    detenteurIds.length > 0
      ? await db.membre.findMany({
          where: { id: { in: detenteurIds }, associationId },
          select: { id: true, prenom: true, nom: true, denomination: true, type: true },
        })
      : []

  const nomParId = new Map(
    detenteurs.map((m) => [
      m.id,
      m.type === 'MORALE'
        ? (m.denomination ?? '—')
        : [m.prenom, m.nom].filter(Boolean).join(' ').trim(),
    ]),
  )

  return caisses.map((caisse) => {
    const entrees =
      mouvements.find((m) => m.caisseId === caisse.id && m.sens === 'ENTREE')?._sum.montant ?? 0n
    const sorties =
      mouvements.find((m) => m.caisseId === caisse.id && m.sens === 'SORTIE')?._sum.montant ?? 0n

    return {
      id: caisse.id,
      nom: caisse.nom,
      type: caisse.type,
      soldeInitial: caisse.soldeInitial,
      entrees,
      sorties,
      solde: caisse.soldeInitial + entrees - sorties,
      detenteur: caisse.detenteurId ? (nomParId.get(caisse.detenteurId) ?? null) : null,
    }
  })
}

/** Solde d'une seule caisse, pour contrôler une sortie avant de l'écrire. */
export async function soldeDeCaisse(associationId: string, caisseId: string): Promise<bigint> {
  const [caisse, mouvements] = await Promise.all([
    db.caisse.findFirst({
      where: { id: caisseId, associationId },
      select: { soldeInitial: true },
    }),
    db.mouvementCaisse.groupBy({
      by: ['sens'],
      where: { associationId, caisseId, statut: 'VALIDE' },
      _sum: { montant: true },
    }),
  ])

  if (!caisse) return 0n

  const entrees = mouvements.find((m) => m.sens === 'ENTREE')?._sum.montant ?? 0n
  const sorties = mouvements.find((m) => m.sens === 'SORTIE')?._sum.montant ?? 0n
  return caisse.soldeInitial + entrees - sorties
}
