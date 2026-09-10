import type { Metadata } from 'next'
import Link from 'next/link'

import { exigerPermission } from '@core/auth/dal'
import { db } from '@core/db'
import {
  STATUT_REUNION_LIBELLES,
  TYPE_REUNION_LIBELLES,
  type StatutReunion,
  type TypeReunion,
} from '@core/enums'
import { formatDateHeure } from '@core/format'
import { Carte, EntetePage, EtatVide, Pastille, type Ton } from '@core/ui/composants'

export const metadata: Metadata = { title: 'Réunions' }

const TONS: Record<string, Ton> = {
  PROGRAMMEE: 'neutre',
  CONVOQUEE: 'marque',
  EN_COURS: 'attention',
  TENUE: 'positif',
  PV_APPROUVE: 'positif',
  ANNULEE: 'danger',
}

export default async function PageReunions({ params }: PageProps<'/[asso]/reunions'>) {
  const { asso } = await params
  const { association } = await exigerPermission(asso, 'reunions.lire')

  const reunions = await db.reunion.findMany({
    where: { associationId: association.id },
    orderBy: { debutLe: 'desc' },
    take: 40,
    select: {
      id: true,
      titre: true,
      type: true,
      statut: true,
      debutLe: true,
      lieu: true,
      nbPresents: true,
      nbRepresentes: true,
      baseVotante: true,
      _count: { select: { presences: true, amendes: true } },
    },
  })

  const maintenant = new Date()
  const enCours = reunions.filter((r) => r.statut === 'EN_COURS')
  const aVenir = reunions.filter((r) => r.debutLe >= maintenant && r.statut !== 'EN_COURS')

  return (
    <>
      <EntetePage
        titre="Réunions"
        description="Assemblées, présences et feuilles de séance."
      />

      {/* La séance en cours passe devant tout : c'est ce qu'on vient
          rouvrir quand on a verrouillé son téléphone en pleine réunion. */}
      {enCours.length > 0 ? (
        <Carte className="mb-4 border-warning/40 bg-warning-soft px-4 py-4 sm:px-5">
          {enCours.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-medium text-warning">Séance en cours — {r.titre}</p>
                <p className="text-sm text-warning">
                  {r.nbPresents > 0 ? `${r.nbPresents} pointés` : 'Aucun pointage encore'}
                </p>
              </div>
              <Link
                href={`/${asso}/reunions/${r.id}/seance`}
                className="inline-flex min-h-cible items-center rounded-lg bg-brand px-3.5 text-sm font-medium text-brand-ink hover:bg-brand-dark"
              >
                Reprendre la séance
              </Link>
            </div>
          ))}
        </Carte>
      ) : null}

      <Carte>
        <div className="border-b border-line px-4 py-3.5 sm:px-5">
          <h2 className="text-sm font-semibold text-ink">Toutes les réunions</h2>
          <p className="mt-0.5 text-sm text-ink-faint">
            {aVenir.length > 0
              ? `${aVenir.length} à venir, de la plus récente à la plus ancienne.`
              : 'De la plus récente à la plus ancienne.'}
          </p>
        </div>

        {reunions.length === 0 ? (
          <EtatVide
            titre="Aucune réunion"
            description="Programmez une assemblée pour tenir une feuille de présence."
          />
        ) : (
          <ul className="divide-y divide-line">
            {reunions.map((r) => {
              const participation = r.baseVotante > 0 ? r.nbPresents + r.nbRepresentes : null

              return (
                <li key={r.id}>
                  <Link
                    href={`/${asso}/reunions/${r.id}/seance`}
                    className="flex items-center gap-3 px-4 py-3.5 hover:bg-surface-muted sm:px-5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-ink">{r.titre}</p>
                      <p className="truncate text-sm text-ink-faint">
                        {TYPE_REUNION_LIBELLES[r.type as TypeReunion] ?? r.type} ·{' '}
                        {formatDateHeure(r.debutLe)}
                        {r.lieu ? ` · ${r.lieu}` : ''}
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      <Pastille ton={TONS[r.statut] ?? 'neutre'}>
                        {STATUT_REUNION_LIBELLES[r.statut as StatutReunion] ?? r.statut}
                      </Pastille>
                      {participation !== null ? (
                        <p className="tabular mt-1 text-xs text-ink-faint">
                          {participation} / {r.baseVotante} présents
                        </p>
                      ) : null}
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </Carte>
    </>
  )
}
