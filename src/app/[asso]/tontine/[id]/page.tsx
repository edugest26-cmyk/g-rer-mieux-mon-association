import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { exigerPermission } from '@core/auth/dal'
import { db } from '@core/db'
import {
  MODE_ATTRIBUTION_LIBELLES,
  PERIODICITE_TONTINE_LIBELLES,
  STATUT_TONTINE_LIBELLES,
  STATUT_TOUR_LIBELLES,
  type ModeAttribution,
  type PeriodiciteTontine,
  type StatutTontine,
  type StatutTour,
} from '@core/enums'
import { formatDate, formatMontant, formatNombre, nomMembre } from '@core/format'
import {
  Carte,
  EnteteCarte,
  EntetePage,
  EtatVide,
  Indicateur,
  Pastille,
  type Ton,
} from '@core/ui/composants'
import { STATUTS_ACTIFS } from '@modules/membres/situation'
import {
  EnregistrerMise,
  FormulaireParticipant,
  LancerTontine,
  RetirerParticipant,
  VerserTour,
} from '@modules/tontine/formulaires'

export const metadata: Metadata = { title: 'Tontine' }

const TONS_TOUR: Record<string, Ton> = {
  A_VENIR: 'neutre',
  EN_COURS: 'attention',
  COLLECTE: 'marque',
  VERSE: 'positif',
  ANNULE: 'danger',
}

export default async function PageTontineDetail(props: PageProps<'/[asso]/tontine/[id]'>) {
  const { asso, id } = await props.params
  const { association, peut } = await exigerPermission(asso, 'tontine.lire')
  const devise = association.devise
  const peutEcrire = peut('tontine.ecrire')

  const tontine = await db.tontine.findFirst({
    where: { id, associationId: association.id },
    select: {
      id: true,
      nom: true,
      description: true,
      mise: true,
      periodicite: true,
      modeAttribution: true,
      statut: true,
      debutLe: true,
      finLe: true,
      penaliteRetard: true,
      participants: {
        orderBy: { rang: 'asc' },
        select: {
          id: true,
          rang: true,
          parts: true,
          participant: {
            select: { id: true, numero: true, type: true, prenom: true, nom: true, denomination: true },
          },
        },
      },
      tours: {
        orderBy: { numero: 'asc' },
        select: {
          id: true,
          numero: true,
          statut: true,
          prevuLe: true,
          tenuLe: true,
          montantAttendu: true,
          montantCollecte: true,
          montantVerse: true,
          beneficiaire: {
            select: {
              id: true,
              participant: { select: { type: true, prenom: true, nom: true, denomination: true } },
            },
          },
          mises: {
            select: { id: true, participantId: true, montant: true, regle: true, statut: true },
          },
        },
      },
    },
  })
  if (!tontine) notFound()

  // Membres pouvant encore être inscrits : ceux qui n'y sont pas déjà.
  const dejaInscrits = new Set(tontine.participants.map((p) => p.participant.id))
  const membres =
    peutEcrire && tontine.statut === 'PREPARATION'
      ? (
          await db.membre.findMany({
            where: {
              associationId: association.id,
              sortiLe: null,
              statut: { in: [...STATUTS_ACTIFS] },
            },
            orderBy: [{ nom: 'asc' }, { prenom: 'asc' }],
            select: { id: true, type: true, prenom: true, nom: true, denomination: true },
          })
        ).filter((m) => !dejaInscrits.has(m.id))
      : []

  const tourOuvert = tontine.tours.find((t) => t.statut === 'EN_COURS' || t.statut === 'COLLECTE')
  const verses = tontine.tours.filter((t) => t.statut === 'VERSE').length
  const sansVirgule = (v: bigint) => formatNombre(v, devise).replace(/[\s ]/g, '')

  return (
    <>
      <Link
        href={`/${asso}/tontine`}
        className="mb-4 inline-block text-sm text-ink-soft hover:text-brand"
      >
        ← Retour aux tontines
      </Link>

      <EntetePage
        titre={tontine.nom}
        description={
          <>
            {formatMontant(tontine.mise, devise)} par tour ·{' '}
            {PERIODICITE_TONTINE_LIBELLES[tontine.periodicite as PeriodiciteTontine] ??
              tontine.periodicite}
            {' · '}
            {MODE_ATTRIBUTION_LIBELLES[tontine.modeAttribution as ModeAttribution] ??
              tontine.modeAttribution}
            {' · depuis le '}
            {formatDate(tontine.debutLe)}
          </>
        }
        action={
          <Pastille
            ton={
              tontine.statut === 'EN_COURS'
                ? 'marque'
                : tontine.statut === 'TERMINEE'
                  ? 'positif'
                  : 'neutre'
            }
          >
            {STATUT_TONTINE_LIBELLES[tontine.statut as StatutTontine] ?? tontine.statut}
          </Pastille>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicateur
          libelle="Participants"
          valeur={tontine.participants.length}
          precision={`${tontine.participants.reduce((s, p) => s + p.parts, 0)} parts`}
        />
        <Indicateur
          libelle="Tours versés"
          valeur={`${verses} / ${tontine.tours.length}`}
          precision={tontine.tours.length === 0 ? 'Pas encore lancée' : 'Progression du cycle'}
          ton={tontine.tours.length > 0 && verses === tontine.tours.length ? 'positif' : 'neutre'}
        />
        <Indicateur
          libelle="Tour en cours"
          valeur={tourOuvert ? `Tour ${tourOuvert.numero}` : '—'}
          precision={
            tourOuvert?.beneficiaire
              ? `Pour ${nomMembre(tourOuvert.beneficiaire.participant)}`
              : 'Aucun tour ouvert'
          }
          ton={tourOuvert ? 'attention' : 'neutre'}
          className="col-span-2 lg:col-span-1"
        />
        <Indicateur
          libelle="Collecté sur ce tour"
          valeur={formatMontant(tourOuvert?.montantCollecte ?? 0n, devise)}
          precision={
            tourOuvert
              ? `sur ${formatMontant(tourOuvert.montantAttendu, devise)} attendus`
              : 'Rien en cours'
          }
          ton={
            tourOuvert && tourOuvert.montantCollecte >= tourOuvert.montantAttendu
              ? 'positif'
              : 'neutre'
          }
          className="col-span-2 lg:col-span-1"
        />
      </div>

      {tontine.description ? (
        <Carte className="mt-4 px-4 py-4 sm:px-5">
          <p className="text-sm text-ink-soft">{tontine.description}</p>
        </Carte>
      ) : null}

      {/* Le tour ouvert passe devant : c'est ce qu'on vient faire. */}
      {tourOuvert ? (
        <Carte className="mt-4">
          <EnteteCarte
            titre={`Tour ${tourOuvert.numero} — collecte`}
            description={
              tourOuvert.beneficiaire
                ? `Revient à ${nomMembre(tourOuvert.beneficiaire.participant)}`
                : 'Aucun bénéficiaire désigné'
            }
            action={
              <span className="tabular text-sm font-semibold text-ink">
                {formatMontant(tourOuvert.montantCollecte, devise)} /{' '}
                {formatMontant(tourOuvert.montantAttendu, devise)}
              </span>
            }
          />

          <ul className="divide-y divide-line">
            {tontine.participants.map((p) => {
              const mise = tourOuvert.mises.find((m) => m.participantId === p.id)
              const du = tontine.mise * BigInt(p.parts)
              const regle = mise?.regle ?? 0n
              const restant = du - regle
              const beneficiaire = tourOuvert.beneficiaire?.id === p.id

              return (
                <li key={p.id} className="px-4 py-3 sm:px-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">
                        {nomMembre(p.participant)}
                        {beneficiaire ? (
                          <span className="ml-2 text-xs font-normal text-brand">
                            bénéficiaire de ce tour
                          </span>
                        ) : null}
                      </p>
                      <p className="tabular truncate text-xs text-ink-faint">
                        Rang {p.rang}
                        {p.parts > 1 ? ` · ${p.parts} parts` : ''} · doit{' '}
                        {formatMontant(du, devise)}
                      </p>

                      {/* Le bénéficiaire verse aussi : c'est la règle qui fait
                          tenir une tontine, et l'oublier la ferait tomber. */}
                      {peutEcrire && restant > 0n ? (
                        <EnregistrerMise
                          asso={asso}
                          tourId={tourOuvert.id}
                          participantId={p.id}
                          restant={sansVirgule(restant)}
                        />
                      ) : null}
                    </div>

                    <div className="shrink-0 text-right">
                      <p
                        className={`tabular text-sm font-semibold ${
                          restant > 0n ? 'text-warning' : 'text-positive'
                        }`}
                      >
                        {restant > 0n ? formatMontant(restant, devise) : 'Versé'}
                      </p>
                      {regle > 0n && restant > 0n ? (
                        <p className="tabular text-xs text-ink-faint">
                          reçu {formatMontant(regle, devise)}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>

          {peutEcrire && tourOuvert.montantCollecte > 0n && tourOuvert.beneficiaire ? (
            <VerserTour
              asso={asso}
              tourId={tourOuvert.id}
              beneficiaire={nomMembre(tourOuvert.beneficiaire.participant)}
              collecte={formatMontant(tourOuvert.montantCollecte, devise)}
            />
          ) : null}
        </Carte>
      ) : null}

      <Carte className="mt-4">
        <EnteteCarte
          titre="Ordre de passage"
          description={
            tontine.statut === 'PREPARATION'
              ? 'Modifiable tant que la tontine n’est pas lancée.'
              : 'Arrêté au lancement — il ne change plus sans décision collective.'
          }
        />

        {tontine.participants.length === 0 ? (
          <EtatVide
            titre="Aucun participant"
            description="Inscrivez les membres : leur ordre d’inscription fixe leur rang."
          />
        ) : (
          <ul className="divide-y divide-line">
            {tontine.participants.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="tabular flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-sm font-semibold text-ink-soft">
                    {p.rang}
                  </span>
                  <div className="min-w-0">
                    <Link
                      href={`/${asso}/membres/${p.participant.id}`}
                      className="truncate text-sm font-medium text-ink hover:text-brand"
                    >
                      {nomMembre(p.participant)}
                    </Link>
                    <p className="tabular truncate text-xs text-ink-faint">
                      {p.participant.numero}
                      {p.parts > 1 ? ` · ${p.parts} parts` : ''}
                    </p>
                  </div>
                </div>

                {peutEcrire && tontine.statut === 'PREPARATION' ? (
                  <RetirerParticipant asso={asso} participantId={p.id} />
                ) : null}
              </li>
            ))}
          </ul>
        )}

        {peutEcrire && tontine.statut === 'PREPARATION' ? (
          <>
            <FormulaireParticipant asso={asso} tontineId={tontine.id} membres={membres.map((m) => ({ id: m.id, nom: nomMembre(m) }))} />
            {tontine.participants.length >= 2 ? (
              <LancerTontine asso={asso} tontineId={tontine.id} />
            ) : null}
          </>
        ) : null}
      </Carte>

      {tontine.tours.length > 0 ? (
        <Carte className="mt-4">
          <EnteteCarte titre="Les tours" description="Ce qui est passé, ce qui vient." />
          <ul className="divide-y divide-line">
            {tontine.tours.map((t) => {
              const enRetard = t.mises.filter(
                (m) => m.statut === 'EN_RETARD' || m.statut === 'DEFAUT',
              ).length

              return (
                <li key={t.id} className="flex items-start justify-between gap-3 px-4 py-3 sm:px-5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">
                      Tour {t.numero}
                      {t.beneficiaire ? ` — ${nomMembre(t.beneficiaire.participant)}` : ''}
                    </p>
                    <p className="tabular truncate text-xs text-ink-faint">
                      {t.tenuLe
                        ? `Tenu le ${formatDate(t.tenuLe)}`
                        : t.prevuLe
                          ? `Prévu le ${formatDate(t.prevuLe)}`
                          : 'À la prochaine assemblée'}
                      {enRetard > 0 ? ` · ${enRetard} mise${enRetard > 1 ? 's' : ''} en retard` : ''}
                    </p>
                    {t.mises.length > 0 ? (
                      <p className="truncate text-xs text-ink-faint">
                        {t.mises.filter((m) => m.statut === 'VERSE').length} versées sur{' '}
                        {tontine.participants.length}
                        {t.mises.some((m) => m.statut === 'DEFAUT') ? ' · défaut constaté' : ''}
                      </p>
                    ) : null}
                  </div>

                  <div className="shrink-0 text-right">
                    <Pastille ton={TONS_TOUR[t.statut] ?? 'neutre'}>
                      {STATUT_TOUR_LIBELLES[t.statut as StatutTour] ?? t.statut}
                    </Pastille>
                    <p className="tabular mt-1 text-sm font-semibold text-ink">
                      {formatMontant(
                        t.montantVerse > 0n ? t.montantVerse : t.montantCollecte,
                        devise,
                      )}
                    </p>
                  </div>
                </li>
              )
            })}
          </ul>
        </Carte>
      ) : null}

    </>
  )
}
