import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { exigerPermission } from '@core/auth/dal'
import { db } from '@core/db'
import { TYPE_CAISSE_LIBELLES, type TypeCaisse } from '@core/enums'
import { formatDateCourte, formatMontant, formatTelephone, versSaisieDate } from '@core/format'
import {
  Carte,
  EnteteCarte,
  EntetePage,
  EtatVide,
  Indicateur,
  Pastille,
} from '@core/ui/composants'
import { AnnulerMouvement, FormulaireOperation } from '@modules/caisse/formulaires'
import { soldesDesCaisses } from '@modules/caisse/soldes'

export const metadata: Metadata = { title: 'Journal de caisse' }

const PAR_PAGE = 40

export default async function PageJournalCaisse(props: PageProps<'/[asso]/caisse/[id]'>) {
  const { asso, id } = await props.params
  const recherche = await props.searchParams
  const { association, peut } = await exigerPermission(asso, 'caisse.lire')
  const devise = association.devise

  const sens = premier(recherche.sens)
  const page = Math.max(1, Number(premier(recherche.page)) || 1)
  const saut = (page - 1) * PAR_PAGE

  const caisse = await db.caisse.findFirst({
    where: { id, associationId: association.id },
    select: {
      id: true,
      nom: true,
      type: true,
      banque: true,
      numeroCompte: true,
      telephone: true,
      archiveeLe: true,
    },
  })
  if (!caisse) notFound()

  const filtre = {
    associationId: association.id,
    caisseId: caisse.id,
    ...(sens === 'ENTREE' || sens === 'SORTIE' ? { sens } : {}),
  }

  const [toutes, caisses, mouvements, total] = await Promise.all([
    soldesDesCaisses(association.id),
    db.caisse.findMany({
      where: { associationId: association.id, archiveeLe: null },
      orderBy: [{ type: 'asc' }, { nom: 'asc' }],
      select: { id: true, nom: true, type: true },
    }),
    db.mouvementCaisse.findMany({
      where: filtre,
      orderBy: [{ date: 'desc' }, { creeLe: 'desc' }],
      skip: saut,
      take: PAR_PAGE,
      select: {
        id: true,
        sens: true,
        montant: true,
        libelle: true,
        rubrique: true,
        reference: true,
        date: true,
        statut: true,
        origineType: true,
        reglement: { select: { id: true } },
      },
    }),
    db.mouvementCaisse.count({ where: filtre }),
  ])

  const situation = toutes.find((c) => c.id === caisse.id)
  const solde = situation?.solde ?? 0n

  /*
    Solde après chaque ligne.

    Le journal se lit du plus récent au plus ancien, mais le solde se
    construit dans l'autre sens. On part donc du solde actuel et on remonte
    en défaisant chaque opération. Les lignes plus récentes que la page en
    cours doivent d'abord être retranchées, sinon la deuxième page repartirait
    du solde d'aujourd'hui et afficherait des montants qui n'ont jamais existé.
  */
  const plusRecentes =
    saut > 0
      ? await db.mouvementCaisse.findMany({
          where: { associationId: association.id, caisseId: caisse.id },
          orderBy: [{ date: 'desc' }, { creeLe: 'desc' }],
          take: saut,
          select: { sens: true, montant: true, statut: true },
        })
      : []

  const defaire = (montantCourant: bigint, m: { sens: string; montant: bigint; statut: string }) =>
    m.statut !== 'VALIDE'
      ? montantCourant
      : m.sens === 'ENTREE'
        ? montantCourant - m.montant
        : montantCourant + m.montant

  const soldeEnTete = plusRecentes.reduce(defaire, solde)

  const lignes: ((typeof mouvements)[number] & { soldeApres: bigint })[] = []

  let courant = soldeEnTete
  for (const m of mouvements) {
    lignes.push({ ...m, soldeApres: courant })
    courant = defaire(courant, m)
  }

  const pages = Math.max(1, Math.ceil(total / PAR_PAGE))
  const aujourdhui = versSaisieDate(new Date())

  return (
    <>
      <Link
        href={`/${asso}/caisse`}
        className="mb-4 inline-block text-sm text-ink-soft hover:text-brand"
      >
        ← Retour à la caisse
      </Link>

      <EntetePage
        titre={caisse.nom}
        description={
          <>
            {TYPE_CAISSE_LIBELLES[caisse.type as TypeCaisse] ?? caisse.type}
            {caisse.banque ? ` · ${caisse.banque}` : ''}
            {caisse.numeroCompte ? ` · ${caisse.numeroCompte}` : ''}
            {caisse.telephone ? ` · ${formatTelephone(caisse.telephone)}` : ''}
            {situation?.detenteur ? ` · détenue par ${situation.detenteur}` : ''}
          </>
        }
        action={
          caisse.archiveeLe ? <Pastille ton="neutre">Archivée</Pastille> : null
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicateur
          libelle="Solde"
          valeur={formatMontant(solde, devise)}
          precision="Ce qui doit s’y trouver"
          ton={solde > 0n ? 'positif' : 'neutre'}
        />
        <Indicateur
          libelle="Total entré"
          valeur={formatMontant(situation?.entrees ?? 0n, devise)}
          precision="Depuis l’ouverture"
        />
        <Indicateur
          libelle="Total sorti"
          valeur={formatMontant(situation?.sorties ?? 0n, devise)}
          precision="Depuis l’ouverture"
        />
        <Indicateur
          libelle="Solde de départ"
          valeur={formatMontant(situation?.soldeInitial ?? 0n, devise)}
          precision="À l’ouverture de la caisse"
        />
      </div>

      {peut('caisse.ecrire') && !caisse.archiveeLe ? (
        <Carte className="mt-4">
          <EnteteCarte titre="Nouvelle opération" />
          <FormulaireOperation
            asso={asso}
            caisses={caisses}
            aujourdhui={aujourdhui}
            caisseParDefaut={caisse.id}
          />
        </Carte>
      ) : null}

      <Carte className="mt-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5">
          <div>
            <h2 className="text-sm font-semibold text-ink">Journal</h2>
            <p className="mt-0.5 text-sm text-ink-faint">
              {total} opération{total > 1 ? 's' : ''}, de la plus récente à la plus ancienne.
            </p>
          </div>

          <div className="flex gap-1.5">
            <Onglet asso={asso} caisseId={caisse.id} valeur="" actuel={sens} libelle="Tout" />
            <Onglet asso={asso} caisseId={caisse.id} valeur="ENTREE" actuel={sens} libelle="Entrées" />
            <Onglet asso={asso} caisseId={caisse.id} valeur="SORTIE" actuel={sens} libelle="Sorties" />
          </div>
        </div>

        {lignes.length === 0 ? (
          <EtatVide
            titre="Aucune opération"
            description="Rien n’a encore été enregistré dans cette caisse."
          />
        ) : (
          <ul className="divide-y divide-line">
            {lignes.map((m) => {
              const annule = m.statut === 'ANNULE'
              const entree = m.sens === 'ENTREE'

              return (
                <li key={m.id} className="px-4 py-3 sm:px-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p
                        className={`truncate text-sm ${annule ? 'text-ink-faint line-through' : 'text-ink'}`}
                      >
                        {m.libelle}
                      </p>
                      <p className="tabular truncate text-xs text-ink-faint">
                        {formatDateCourte(m.date)}
                        {m.rubrique ? ` · ${m.rubrique}` : ''}
                        {m.reference ? ` · ${m.reference}` : ''}
                        {m.origineType === 'Transfert' ? ' · transfert interne' : ''}
                        {m.reglement ? ' · règlement de membre' : ''}
                      </p>

                      {peut('caisse.ecrire') && !annule && !m.reglement ? (
                        <AnnulerMouvement asso={asso} mouvementId={m.id} />
                      ) : null}
                    </div>

                    <div className="shrink-0 text-right">
                      <p
                        className={`tabular text-sm font-semibold ${
                          annule
                            ? 'text-ink-faint line-through'
                            : entree
                              ? 'text-positive'
                              : 'text-danger'
                        }`}
                      >
                        {entree ? '+' : '−'} {formatMontant(m.montant, devise)}
                      </p>
                      {annule ? (
                        <p className="mt-0.5 text-xs text-ink-faint">Annulée</p>
                      ) : (
                        <p className="tabular mt-0.5 text-xs text-ink-faint">
                          {formatMontant(m.soldeApres, devise)}
                        </p>
                      )}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}

        {pages > 1 ? (
          <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 sm:px-5">
            <Pagination
              asso={asso}
              caisseId={caisse.id}
              sens={sens}
              page={page - 1}
              actif={page > 1}
              libelle="← Plus récentes"
            />
            <span className="tabular text-sm text-ink-faint">
              Page {page} sur {pages}
            </span>
            <Pagination
              asso={asso}
              caisseId={caisse.id}
              sens={sens}
              page={page + 1}
              actif={page < pages}
              libelle="Plus anciennes →"
            />
          </div>
        ) : null}
      </Carte>
    </>
  )
}

function Onglet({
  asso,
  caisseId,
  valeur,
  actuel,
  libelle,
}: {
  asso: string
  caisseId: string
  valeur: string
  actuel: string
  libelle: string
}) {
  const actif = valeur === actuel

  return (
    <Link
      href={`/${asso}/caisse/${caisseId}${valeur ? `?sens=${valeur}` : ''}`}
      aria-current={actif ? 'page' : undefined}
      className={`inline-flex min-h-cible items-center rounded-lg px-3 text-sm font-medium ${
        actif
          ? 'bg-brand text-brand-ink'
          : 'border border-line-strong bg-surface text-ink-soft hover:bg-surface-muted'
      }`}
    >
      {libelle}
    </Link>
  )
}

function Pagination({
  asso,
  caisseId,
  sens,
  page,
  actif,
  libelle,
}: {
  asso: string
  caisseId: string
  sens: string
  page: number
  actif: boolean
  libelle: string
}) {
  if (!actif) return <span className="text-sm text-ink-faint opacity-50">{libelle}</span>

  const parametres = new URLSearchParams()
  if (sens) parametres.set('sens', sens)
  parametres.set('page', String(page))

  return (
    <Link
      href={`/${asso}/caisse/${caisseId}?${parametres.toString()}`}
      className="text-sm font-medium text-brand hover:underline"
    >
      {libelle}
    </Link>
  )
}

function premier(valeur: string | string[] | undefined): string {
  if (Array.isArray(valeur)) return valeur[0] ?? ''
  return valeur ?? ''
}

