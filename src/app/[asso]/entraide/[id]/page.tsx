import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { exigerPermission } from '@core/auth/dal'
import { db } from '@core/db'
import {
  EVENEMENT_ENTRAIDE_LIBELLES,
  LIEN_PARENTE_LIBELLES,
  type EvenementEntraide,
  type LienParente,
} from '@core/enums'
import { formatDate, formatMontant, formatNombre, nomMembre, versSaisieDate } from '@core/format'
import {
  Carte,
  EnteteCarte,
  EntetePage,
  EtatVide,
  Indicateur,
  Pastille,
} from '@core/ui/composants'
import {
  DecisionEvenement,
  EncaisserContribution,
  FormulaireContributions,
  FormulaireVersement,
} from '@modules/entraide/formulaires'
import { STATUT_EVENEMENT_LIBELLES, TONS_EVENEMENT } from '@modules/entraide/statuts'

export const metadata: Metadata = { title: 'Événement d’entraide' }

export default async function PageEvenementEntraide(props: PageProps<'/[asso]/entraide/[id]'>) {
  const { asso, id } = await props.params
  const { association, peut } = await exigerPermission(asso, 'entraide.lire')
  const devise = association.devise

  const evenement = await db.evenementEntraide.findFirst({
    where: { id, associationId: association.id },
    select: {
      id: true,
      evenement: true,
      lienParente: true,
      concerne: true,
      description: true,
      survenuLe: true,
      declareLe: true,
      statut: true,
      montantAide: true,
      montantVerse: true,
      contributionAppelee: true,
      motifRefus: true,
      valideLe: true,
      membre: {
        select: {
          id: true,
          numero: true,
          type: true,
          prenom: true,
          nom: true,
          denomination: true,
          adhereLe: true,
        },
      },
      bareme: { select: { contributionParMembre: true, carenceMois: true } },
    },
  })
  if (!evenement) notFound()

  const [contributions, caisses] = await Promise.all([
    db.contributionEntraide.findMany({
      where: { evenementId: evenement.id },
      orderBy: [{ statut: 'asc' }, { membre: { nom: 'asc' } }],
      select: {
        id: true,
        montant: true,
        regle: true,
        statut: true,
        membre: {
          select: { id: true, numero: true, type: true, prenom: true, nom: true, denomination: true },
        },
      },
    }),
    peut('entraide.ecrire')
      ? db.caisse.findMany({
          where: { associationId: association.id, archiveeLe: null },
          orderBy: { type: 'asc' },
          select: { id: true, nom: true, type: true },
        })
      : [],
  ])

  const attendu = contributions.reduce((s, c) => s + c.montant, 0n)
  const recu = contributions.reduce((s, c) => s + c.regle, 0n)
  const soldees = contributions.filter((c) => c.regle >= c.montant).length

  const beneficiaire = nomMembre(evenement.membre)
  const libelleEvenement =
    EVENEMENT_ENTRAIDE_LIBELLES[evenement.evenement as EvenementEntraide] ?? evenement.evenement

  const sansVirgule = (v: bigint) => formatNombre(v, devise).replace(/[\s ]/g, '')
  const aujourdhui = versSaisieDate(new Date())

  return (
    <>
      <Link
        href={`/${asso}/entraide`}
        className="mb-4 inline-block text-sm text-ink-soft hover:text-brand"
      >
        ← Retour à l&apos;entraide
      </Link>

      <EntetePage
        titre={`${libelleEvenement} — ${beneficiaire}`}
        description={
          <>
            {LIEN_PARENTE_LIBELLES[evenement.lienParente as LienParente] ?? evenement.lienParente}
            {evenement.concerne ? ` · ${evenement.concerne}` : ''} · survenu le{' '}
            {formatDate(evenement.survenuLe)} · déclaré le {formatDate(evenement.declareLe)}
          </>
        }
        action={
          <Pastille ton={TONS_EVENEMENT[evenement.statut] ?? 'neutre'}>
            {STATUT_EVENEMENT_LIBELLES[evenement.statut] ?? evenement.statut}
          </Pastille>
        }
      />

      {evenement.motifRefus ? (
        <Carte className="mb-4 border-danger/40 bg-danger-soft px-4 py-3.5 sm:px-5">
          <p className="text-sm font-medium text-danger">Refusé — {evenement.motifRefus}</p>
        </Carte>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicateur
          libelle={evenement.montantVerse > 0n ? 'Aide versée' : 'Aide prévue'}
          valeur={formatMontant(
            evenement.montantVerse > 0n ? evenement.montantVerse : evenement.montantAide,
            devise,
          )}
          precision={evenement.valideLe ? `Décidée le ${formatDate(evenement.valideLe)}` : 'Non décidée'}
          ton={evenement.montantVerse > 0n ? 'positif' : 'neutre'}
          className="col-span-2 lg:col-span-1"
        />
        <Indicateur
          libelle="Contributions reçues"
          valeur={formatMontant(recu, devise)}
          precision={`sur ${formatMontant(attendu, devise)} appelés`}
          ton={attendu > 0n && recu >= attendu ? 'positif' : 'attention'}
          className="col-span-2 lg:col-span-1"
        />
        <Indicateur
          libelle="Membres à jour"
          valeur={`${soldees} / ${contributions.length}`}
          precision="Sur cette contribution"
          ton={contributions.length > 0 && soldees === contributions.length ? 'positif' : 'neutre'}
        />
        <Indicateur
          libelle="Bénéficiaire"
          valeur={evenement.membre.numero}
          precision={`Membre depuis le ${formatDate(evenement.membre.adhereLe)}`}
        />
      </div>

      {evenement.description ? (
        <Carte className="mt-4 px-4 py-4 sm:px-5">
          <h2 className="text-sm font-semibold text-ink">Précisions</h2>
          <p className="mt-2 whitespace-pre-line text-sm text-ink-soft">{evenement.description}</p>
        </Carte>
      ) : null}

      {peut('entraide.valider') && evenement.statut === 'DECLARE' ? (
        <Carte className="mt-4">
          <EnteteCarte
            titre="Décision du bureau"
            description="Vérifiez l’ancienneté du membre et la réalité de l’événement avant de valider."
          />
          <DecisionEvenement
            asso={asso}
            evenementId={evenement.id}
            montantPropose={sansVirgule(evenement.montantAide)}
          />
        </Carte>
      ) : null}

      {peut('entraide.ecrire') && evenement.statut === 'VALIDE' && caisses.length > 0 ? (
        <Carte className="mt-4">
          <EnteteCarte
            titre="Verser l’aide"
            description="Une sortie de caisse, rattachée à cet événement."
          />
          <FormulaireVersement
            asso={asso}
            evenementId={evenement.id}
            caisses={caisses}
            montant={sansVirgule(evenement.montantAide)}
            aujourdhui={aujourdhui}
          />
        </Carte>
      ) : null}

      <Carte className="mt-4">
        <EnteteCarte
          titre="Contribution du groupe"
          description={
            contributions.length > 0
              ? 'Ce que chaque membre apporte au titre de cet événement.'
              : 'Aucune part n’a encore été appelée.'
          }
          action={
            attendu > 0n ? (
              <span className="tabular text-sm font-semibold text-ink">
                {formatMontant(recu, devise)} / {formatMontant(attendu, devise)}
              </span>
            ) : null
          }
        />

        {peut('entraide.ecrire') && evenement.statut !== 'REFUSE' ? (
          <FormulaireContributions
            asso={asso}
            evenementId={evenement.id}
            montantPropose={sansVirgule(
              evenement.contributionAppelee > 0n
                ? evenement.contributionAppelee
                : (evenement.bareme?.contributionParMembre ?? 0n),
            )}
          />
        ) : null}

        {contributions.length === 0 ? (
          <EtatVide
            titre="Aucune contribution appelée"
            description="Beaucoup d’associations lèvent une part auprès de chacun le jour de l’événement."
          />
        ) : (
          <ul className="divide-y divide-line">
            {contributions.map((c) => {
              const restant = c.montant - c.regle

              return (
                <li key={c.id} className="px-4 py-3 sm:px-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={`/${asso}/membres/${c.membre.id}`}
                        className="truncate text-sm font-medium text-ink hover:text-brand"
                      >
                        {nomMembre(c.membre)}
                      </Link>
                      <p className="tabular truncate text-xs text-ink-faint">{c.membre.numero}</p>

                      {peut('entraide.ecrire') && restant > 0n && caisses.length > 0 ? (
                        <EncaisserContribution
                          asso={asso}
                          contributionId={c.id}
                          caisses={caisses}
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
                      {c.regle > 0n && restant > 0n ? (
                        <p className="tabular text-xs text-ink-faint">
                          reçu {formatMontant(c.regle, devise)}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Carte>
    </>
  )
}

