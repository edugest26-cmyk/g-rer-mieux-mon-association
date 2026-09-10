import type { Metadata } from 'next'
import Link from 'next/link'

import { exigerPermission } from '@core/auth/dal'
import { db } from '@core/db'
import {
  EVENEMENT_ENTRAIDE_LIBELLES,
  LIEN_PARENTE_LIBELLES,
  type EvenementEntraide,
  type LienParente,
} from '@core/enums'
import { formatDate, formatMontant, nomMembre, versSaisieDate } from '@core/format'
import {
  Carte,
  EnteteCarte,
  EntetePage,
  EtatVide,
  Indicateur,
  Pastille,
} from '@core/ui/composants'
import { FormulaireBaremeEntraide, FormulaireDeclaration } from '@modules/entraide/formulaires'
import { STATUT_EVENEMENT_LIBELLES, TONS_EVENEMENT } from '@modules/entraide/statuts'
import { STATUTS_ACTIFS } from '@modules/membres/situation'

export const metadata: Metadata = { title: 'Entraide' }


export default async function PageEntraide(props: PageProps<'/[asso]/entraide'>) {
  const { asso } = await props.params
  const { association, peut } = await exigerPermission(asso, 'entraide.lire')
  const devise = association.devise
  const peutEcrire = peut('entraide.ecrire')

  const debutAnnee = new Date(new Date().getFullYear(), 0, 1)

  const [evenements, membres, baremes, verseCetteAnnee, aRecouvrer, enAttente] = await Promise.all([
    db.evenementEntraide.findMany({
      where: { associationId: association.id },
      orderBy: [{ survenuLe: 'desc' }, { creeLe: 'desc' }],
      take: 40,
      select: {
        id: true,
        evenement: true,
        lienParente: true,
        concerne: true,
        survenuLe: true,
        statut: true,
        montantAide: true,
        montantVerse: true,
        membre: {
          select: { id: true, type: true, prenom: true, nom: true, denomination: true },
        },
        _count: { select: { contributions: true } },
      },
    }),
    peutEcrire
      ? db.membre.findMany({
          where: {
            associationId: association.id,
            sortiLe: null,
            statut: { in: [...STATUTS_ACTIFS] },
          },
          orderBy: [{ nom: 'asc' }, { prenom: 'asc' }],
          select: { id: true, type: true, prenom: true, nom: true, denomination: true },
        })
      : [],
    db.baremeEntraide.findMany({
      where: { associationId: association.id, archiveLe: null },
      orderBy: [{ evenement: 'asc' }, { lienParente: 'asc' }],
      select: {
        id: true,
        evenement: true,
        lienParente: true,
        libelle: true,
        montantAide: true,
        contributionParMembre: true,
        carenceMois: true,
      },
    }),
    db.evenementEntraide.aggregate({
      where: { associationId: association.id, statut: 'VERSE', survenuLe: { gte: debutAnnee } },
      _sum: { montantVerse: true },
      _count: { _all: true },
    }),
    db.contributionEntraide.aggregate({
      where: { associationId: association.id, statut: { in: ['A_REGLER', 'PARTIEL'] } },
      _sum: { montant: true, regle: true },
    }),
    db.evenementEntraide.count({
      where: { associationId: association.id, statut: 'DECLARE' },
    }),
  ])

  const restantContributions = (aRecouvrer._sum.montant ?? 0n) - (aRecouvrer._sum.regle ?? 0n)
  const aujourdhui = versSaisieDate(new Date())

  return (
    <>
      <EntetePage
        titre="Entraide"
        description="Ce que l’association verse le jour d’un deuil, d’un mariage, d’une naissance — et ce que le groupe apporte en retour."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <Indicateur
          libelle="En attente de décision"
          valeur={enAttente}
          precision={enAttente > 0 ? 'Le bureau doit trancher' : 'Rien à examiner'}
          ton={enAttente > 0 ? 'attention' : 'positif'}
        />
        <Indicateur
          libelle="Aides versées cette année"
          valeur={formatMontant(verseCetteAnnee._sum.montantVerse ?? 0n, devise)}
          precision={`${verseCetteAnnee._count._all} événement${verseCetteAnnee._count._all > 1 ? 's' : ''}`}
          ton="positif"
          className="col-span-2 lg:col-span-1"
        />
        <Indicateur
          libelle="Contributions à recouvrer"
          valeur={formatMontant(restantContributions, devise)}
          precision="Parts appelées et non versées"
          ton={restantContributions > 0n ? 'attention' : 'positif'}
          className="col-span-2 lg:col-span-1"
        />
      </div>

      {peutEcrire ? (
        <Carte className="mt-4">
          <EnteteCarte
            titre="Déclarer un événement"
            description="La déclaration ouvre le dossier ; c’est le bureau qui décide de l’aide."
          />
          <FormulaireDeclaration
            asso={asso}
            aujourdhui={aujourdhui}
            membres={membres.map((m) => ({ id: m.id, nom: nomMembre(m) }))}
          />
        </Carte>
      ) : null}

      <Carte className="mt-4">
        <EnteteCarte titre="Événements" description="Du plus récent au plus ancien." />

        {evenements.length === 0 ? (
          <EtatVide
            titre="Aucun événement"
            description="Rien n’a encore été déclaré au titre de l’entraide."
          />
        ) : (
          <ul className="divide-y divide-line">
            {evenements.map((e) => (
              <li key={e.id}>
                <Link
                  href={`/${asso}/entraide/${e.id}`}
                  className="flex items-start justify-between gap-3 px-4 py-3.5 hover:bg-surface-muted sm:px-5"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">
                      {EVENEMENT_ENTRAIDE_LIBELLES[e.evenement as EvenementEntraide] ?? e.evenement}
                      {' — '}
                      {nomMembre(e.membre)}
                    </p>
                    <p className="truncate text-sm text-ink-faint">
                      {LIEN_PARENTE_LIBELLES[e.lienParente as LienParente] ?? e.lienParente}
                      {e.concerne ? ` · ${e.concerne}` : ''} · {formatDate(e.survenuLe)}
                      {e._count.contributions > 0
                        ? ` · ${e._count.contributions} contributions appelées`
                        : ''}
                    </p>
                  </div>

                  <div className="shrink-0 text-right">
                    <Pastille ton={TONS_EVENEMENT[e.statut] ?? 'neutre'}>
                      {STATUT_EVENEMENT_LIBELLES[e.statut] ?? e.statut}
                    </Pastille>
                    <p className="tabular mt-1 text-sm font-semibold text-ink">
                      {formatMontant(e.montantVerse > 0n ? e.montantVerse : e.montantAide, devise)}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Carte>

      <Carte className="mt-4">
        <EnteteCarte
          titre="Barèmes votés"
          description="Ce que l’assemblée a décidé de verser, selon l’événement et le lien de parenté."
        />

        {baremes.length === 0 ? (
          <EtatVide
            titre="Aucun barème"
            description="Sans barème, chaque aide se décide au cas par cas — ce qui se discute à chaque fois."
          />
        ) : (
          <ul className="divide-y divide-line">
            {baremes.map((b) => (
              <li key={b.id} className="flex items-start justify-between gap-3 px-4 py-3 sm:px-5">
                <div className="min-w-0">
                  <p className="truncate font-medium text-ink">
                    {b.libelle ??
                      `${EVENEMENT_ENTRAIDE_LIBELLES[b.evenement as EvenementEntraide] ?? b.evenement} — ${
                        LIEN_PARENTE_LIBELLES[b.lienParente as LienParente] ?? b.lienParente
                      }`}
                  </p>
                  <p className="truncate text-xs text-ink-faint">
                    {EVENEMENT_ENTRAIDE_LIBELLES[b.evenement as EvenementEntraide] ?? b.evenement} ·{' '}
                    {LIEN_PARENTE_LIBELLES[b.lienParente as LienParente] ?? b.lienParente}
                    {b.carenceMois > 0 ? ` · carence ${b.carenceMois} mois` : ''}
                  </p>
                </div>

                <div className="shrink-0 text-right">
                  <p className="tabular text-sm font-semibold text-ink">
                    {formatMontant(b.montantAide, devise)}
                  </p>
                  {b.contributionParMembre > 0n ? (
                    <p className="tabular text-xs text-ink-faint">
                      + {formatMontant(b.contributionParMembre, devise)} par membre
                    </p>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}

        {peutEcrire ? (
          <div className="border-t border-line">
            <details>
              <summary className="min-h-cible cursor-pointer list-none px-4 py-3 text-sm font-medium text-brand hover:bg-surface-muted sm:px-5">
                Voter un barème
              </summary>
              <FormulaireBaremeEntraide asso={asso} />
            </details>
          </div>
        ) : null}
      </Carte>
    </>
  )
}

