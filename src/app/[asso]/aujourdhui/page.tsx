import type { Metadata } from 'next'
import Link from 'next/link'

import { exigerAssociation } from '@core/auth/dal'
import { db } from '@core/db'
import { formatDateHeure, formatMontant, nomMembre } from '@core/format'
import { Carte, EntetePage, EtatVide, Indicateur } from '@core/ui/composants'

export const metadata: Metadata = { title: "Aujourd'hui" }

export default async function PageAujourdhui({ params }: PageProps<'/[asso]/aujourdhui'>) {
  const { asso } = await params
  const { association, peut } = await exigerAssociation(asso)
  const devise = association.devise
  const maintenant = new Date()

  // Toutes les agrégations partent du même `associationId` : c'est ce filtre,
  // et lui seul, qui garantit qu'aucune donnée d'une autre association ne
  // remonte dans les chiffres affichés.
  const [aJour, enRetard, caisses, impayes, prochaine, seanceEnCours, derniersReglements] =
    await Promise.all([
      db.membre.count({ where: { associationId: association.id, statut: 'A_JOUR' } }),
      db.membre.count({ where: { associationId: association.id, statut: 'EN_RETARD' } }),
      db.caisse.findMany({
        where: { associationId: association.id, archiveeLe: null },
        select: { id: true, nom: true, soldeInitial: true },
      }),
      db.appelCotisation.aggregate({
        where: { associationId: association.id, statut: { in: ['A_REGLER', 'PARTIEL'] } },
        _sum: { montant: true, regle: true },
        _count: { _all: true },
      }),
      db.reunion.findFirst({
        where: { associationId: association.id, debutLe: { gte: maintenant }, statut: { not: 'ANNULEE' } },
        orderBy: { debutLe: 'asc' },
        select: { id: true, titre: true, debutLe: true, lieu: true },
      }),
      db.reunion.findFirst({
        where: { associationId: association.id, statut: 'EN_COURS' },
        select: { id: true, titre: true },
      }),
      db.reglement.findMany({
        where: { associationId: association.id },
        orderBy: { date: 'desc' },
        take: 6,
        select: {
          id: true,
          montant: true,
          date: true,
          moyen: true,
          membre: { select: { type: true, prenom: true, nom: true, denomination: true } },
        },
      }),
    ])

  // Solde de caisse : soldes initiaux plus les mouvements validés.
  const mouvements = await db.mouvementCaisse.groupBy({
    by: ['sens'],
    where: { associationId: association.id, statut: 'VALIDE' },
    _sum: { montant: true },
  })
  const entrees = mouvements.find((m) => m.sens === 'ENTREE')?._sum.montant ?? 0n
  const sorties = mouvements.find((m) => m.sens === 'SORTIE')?._sum.montant ?? 0n
  const solde = caisses.reduce((s, c) => s + c.soldeInitial, 0n) + entrees - sorties

  const resteDu = (impayes._sum.montant ?? 0n) - (impayes._sum.regle ?? 0n)

  return (
    <>
      <EntetePage titre="Aujourd'hui" description={`Vue d'ensemble de ${association.nom}.`} />

      {/* Une séance ouverte est la seule chose vraiment urgente : on la met
          au-dessus des chiffres, parce qu'on est probablement en train de la
          tenir. */}
      {seanceEnCours && peut('reunions.pointer') ? (
        <Carte className="mb-4 border-warning/40 bg-warning-soft px-4 py-4 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-medium text-warning">Séance en cours</p>
              <p className="text-sm text-warning">{seanceEnCours.titre}</p>
            </div>
            <Link
              href={`/${asso}/reunions/${seanceEnCours.id}/seance`}
              className="inline-flex min-h-cible items-center rounded-lg bg-brand px-3.5 text-sm font-medium text-brand-ink hover:bg-brand-dark"
            >
              Reprendre
            </Link>
          </div>
        </Carte>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Indicateur
          libelle="Membres à jour"
          valeur={aJour}
          precision={enRetard > 0 ? `${enRetard} en retard` : 'Aucun retard'}
          ton={enRetard > 0 ? 'attention' : 'positif'}
        />
        <Indicateur
          libelle="Solde de caisse"
          valeur={formatMontant(solde, devise)}
          precision={`${caisses.length} caisse${caisses.length > 1 ? 's' : ''}`}
          ton={solde >= 0n ? 'positif' : 'danger'}
        />
        <Indicateur
          libelle="Reste à recouvrer"
          valeur={formatMontant(resteDu, devise)}
          precision={`${impayes._count._all} cotisation${impayes._count._all > 1 ? 's' : ''} non soldée${impayes._count._all > 1 ? 's' : ''}`}
          ton={resteDu > 0n ? 'attention' : 'positif'}
        />
        <Indicateur
          libelle="Prochaine réunion"
          valeur={prochaine ? formatDateHeure(prochaine.debutLe).split(' à ')[0]! : '—'}
          precision={prochaine?.titre ?? 'Aucune programmée'}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {peut('caisse.lire') ? (
          <Carte>
            <div className="border-b border-line px-4 py-3.5 sm:px-5">
              <h2 className="text-sm font-semibold text-ink">Derniers encaissements</h2>
            </div>
            {derniersReglements.length === 0 ? (
              <EtatVide titre="Aucun encaissement" description="Les règlements apparaîtront ici." />
            ) : (
              <ul className="divide-y divide-line">
                {derniersReglements.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-ink">
                        {r.membre ? nomMembre(r.membre) : 'Sans membre'}
                      </p>
                      <p className="text-xs text-ink-faint">{formatDateHeure(r.date)}</p>
                    </div>
                    <p className="tabular shrink-0 text-sm font-semibold text-positive">
                      {formatMontant(r.montant, devise)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Carte>
        ) : null}

        <Carte>
          <div className="border-b border-line px-4 py-3.5 sm:px-5">
            <h2 className="text-sm font-semibold text-ink">Prochaine réunion</h2>
          </div>
          {prochaine ? (
            <div className="px-4 py-4 sm:px-5">
              <p className="font-medium text-ink">{prochaine.titre}</p>
              <p className="mt-1 text-sm text-ink-soft">
                {formatDateHeure(prochaine.debutLe)}
                {prochaine.lieu ? ` · ${prochaine.lieu}` : ''}
              </p>
              {peut('reunions.pointer') ? (
                <Link
                  href={`/${asso}/reunions/${prochaine.id}/seance`}
                  className="mt-3 inline-flex min-h-cible items-center rounded-lg border border-line-strong bg-surface px-3.5 text-sm font-medium text-ink hover:bg-surface-muted"
                >
                  Ouvrir la feuille de séance
                </Link>
              ) : null}
            </div>
          ) : (
            <EtatVide
              titre="Aucune réunion programmée"
              description="Programmez une assemblée pour convoquer vos membres."
            />
          )}
        </Carte>
      </div>
    </>
  )
}
