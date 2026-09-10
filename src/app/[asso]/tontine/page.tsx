import type { Metadata } from 'next'
import Link from 'next/link'

import { exigerPermission } from '@core/auth/dal'
import { db } from '@core/db'
import {
  MODE_ATTRIBUTION_LIBELLES,
  PERIODICITE_TONTINE_LIBELLES,
  STATUT_TONTINE_LIBELLES,
  type ModeAttribution,
  type PeriodiciteTontine,
  type StatutTontine,
} from '@core/enums'
import { formatDate, formatMontant, versSaisieDate } from '@core/format'
import {
  Carte,
  EnteteCarte,
  EntetePage,
  EtatVide,
  Indicateur,
  Pastille,
  type Ton,
} from '@core/ui/composants'
import { FormulaireTontine } from '@modules/tontine/formulaires'

export const metadata: Metadata = { title: 'Tontine' }

const TONS: Record<string, Ton> = {
  PREPARATION: 'neutre',
  EN_COURS: 'marque',
  TERMINEE: 'positif',
  INTERROMPUE: 'danger',
}

export default async function PageTontine(props: PageProps<'/[asso]/tontine'>) {
  const { asso } = await props.params
  const { association, peut } = await exigerPermission(asso, 'tontine.lire')
  const devise = association.devise

  const tontines = await db.tontine.findMany({
    where: { associationId: association.id },
    orderBy: [{ statut: 'asc' }, { debutLe: 'desc' }],
    select: {
      id: true,
      nom: true,
      mise: true,
      periodicite: true,
      modeAttribution: true,
      statut: true,
      debutLe: true,
      _count: { select: { participants: true, tours: true } },
      tours: {
        where: { statut: { in: ['EN_COURS', 'COLLECTE'] } },
        orderBy: { numero: 'asc' },
        take: 1,
        select: {
          numero: true,
          montantAttendu: true,
          montantCollecte: true,
          beneficiaire: {
            select: {
              participant: { select: { type: true, prenom: true, nom: true, denomination: true } },
            },
          },
        },
      },
    },
  })

  const enCours = tontines.filter((t) => t.statut === 'EN_COURS')
  const participantsEnJeu = enCours.reduce((s, t) => s + t._count.participants, 0)
  const collecteEnCours = enCours.reduce((s, t) => s + (t.tours[0]?.montantCollecte ?? 0n), 0n)

  return (
    <>
      <EntetePage
        titre="Tontine"
        description="Chacun verse, l’ensemble revient à l’un, à tour de rôle."
      />

      <Carte className="mb-4 border-brand/30 bg-brand-soft px-4 py-3.5 sm:px-5">
        <p className="text-sm text-brand-dark">
          L&apos;argent d&apos;une tontine ne passe pas par la caisse de l&apos;association : il
          transite d&apos;une main à l&apos;autre. Il n&apos;apparaît donc pas dans le disponible,
          et c&apos;est voulu — le trésorier ne dispose à aucun moment de cette somme.
        </p>
      </Carte>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Indicateur
          libelle="Tontines en cours"
          valeur={enCours.length}
          precision={`${tontines.length} au total`}
        />
        <Indicateur
          libelle="Participants engagés"
          valeur={participantsEnJeu}
          precision="Sur les tontines actives"
        />
        <Indicateur
          libelle="Collecté sur les tours ouverts"
          valeur={formatMontant(collecteEnCours, devise)}
          precision="En attente de remise"
          ton={collecteEnCours > 0n ? 'positif' : 'neutre'}
          className="col-span-2 lg:col-span-1"
        />
      </div>

      <Carte className="mt-4">
        <EnteteCarte titre="Les tontines" description="En cours d’abord, puis les autres." />

        {tontines.length === 0 ? (
          <EtatVide
            titre="Aucune tontine"
            description="Créez-en une, inscrivez les participants, puis lancez-la."
          />
        ) : (
          <ul className="divide-y divide-line">
            {tontines.map((t) => {
              const tour = t.tours[0]

              return (
                <li key={t.id}>
                  <Link
                    href={`/${asso}/tontine/${t.id}`}
                    className="flex items-start justify-between gap-3 px-4 py-3.5 hover:bg-surface-muted sm:px-5"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink">{t.nom}</p>
                      <p className="truncate text-sm text-ink-faint">
                        {formatMontant(t.mise, devise)} ·{' '}
                        {PERIODICITE_TONTINE_LIBELLES[t.periodicite as PeriodiciteTontine] ??
                          t.periodicite}
                        {' · '}
                        {MODE_ATTRIBUTION_LIBELLES[t.modeAttribution as ModeAttribution] ??
                          t.modeAttribution}
                        {' · '}
                        {t._count.participants} participants
                      </p>
                      {tour ? (
                        <p className="truncate text-xs text-ink-faint">
                          Tour {tour.numero} en cours ·{' '}
                          {formatMontant(tour.montantCollecte, devise)} /{' '}
                          {formatMontant(tour.montantAttendu, devise)}
                        </p>
                      ) : (
                        <p className="truncate text-xs text-ink-faint">
                          Depuis le {formatDate(t.debutLe)}
                        </p>
                      )}
                    </div>

                    <Pastille ton={TONS[t.statut] ?? 'neutre'}>
                      {STATUT_TONTINE_LIBELLES[t.statut as StatutTontine] ?? t.statut}
                    </Pastille>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}

        {peut('tontine.ecrire') ? (
          <div className="border-t border-line">
            <details>
              <summary className="min-h-cible cursor-pointer list-none px-4 py-3 text-sm font-medium text-brand hover:bg-surface-muted sm:px-5">
                Créer une tontine
              </summary>
              <FormulaireTontine asso={asso} aujourdhui={versSaisieDate(new Date())} />
            </details>
          </div>
        ) : null}
      </Carte>
    </>
  )
}
