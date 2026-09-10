import type { Metadata, Route } from 'next'
import Link from 'next/link'

import { exigerPermission } from '@core/auth/dal'
import { db } from '@core/db'
import {
  PERIODICITE_LIBELLES,
  STATUT_APPEL_LIBELLES,
  type Periodicite,
  type StatutAppel,
} from '@core/enums'
import { formatDateCourte, formatMontant, nomMembre } from '@core/format'
import {
  Carte,
  EnteteCarte,
  EntetePage,
  EtatVide,
  Indicateur,
  Pastille,
  type Ton,
} from '@core/ui/composants'
import {
  BasculerBareme,
  ClasserAppel,
  FormulaireBareme,
  FormulaireEmission,
} from '@modules/cotisations/formulaires'
import { bornesDuMois, clePeriode, libellePeriode, periodesProposees } from '@modules/cotisations/periodes'

export const metadata: Metadata = { title: 'Cotisations' }

const PAR_PAGE = 50

const TONS: Record<string, Ton> = {
  A_REGLER: 'attention',
  PARTIEL: 'attention',
  REGLE: 'positif',
  EXONERE: 'neutre',
  ANNULE: 'neutre',
}

export default async function PageCotisations(props: PageProps<'/[asso]/cotisations'>) {
  const { asso } = await props.params
  const recherche = await props.searchParams
  const { association, peut } = await exigerPermission(asso, 'cotisations.lire')
  const devise = association.devise
  const peutEcrire = peut('cotisations.ecrire')

  const maintenant = new Date()
  const periodes = periodesProposees(maintenant)
  const moisCourant = clePeriode(maintenant)

  const statut = premier(recherche.statut)
  const periodeFiltre = premier(recherche.periode)
  const page = Math.max(1, Number(premier(recherche.page)) || 1)

  const bornesFiltre = periodeFiltre ? bornesDuMois(periodeFiltre) : null

  const filtre = {
    associationId: association.id,
    ...(statut === 'impayes'
      ? { statut: { in: ['A_REGLER', 'PARTIEL'] } }
      : statut
        ? { statut }
        : {}),
    ...(bornesFiltre
      ? { periodeDebut: { gte: bornesFiltre.debut, lt: bornesFiltre.suivant } }
      : {}),
  }

  const bornesMois = bornesDuMois(moisCourant)!

  const [appels, total, categories, baremes, duMois, arrieres] = await Promise.all([
    db.appelCotisation.findMany({
      where: filtre,
      // Une émission crée trente lignes à la même seconde : sans critère
      // départageant, leur ordre change à chaque rechargement et la ligne
      // qu'on vient de traiter semble avoir disparu. Le nom du membre est
      // aussi ce qu'on cherche des yeux.
      orderBy: [{ periodeDebut: 'desc' }, { membre: { nom: 'asc' } }, { id: 'asc' }],
      skip: (page - 1) * PAR_PAGE,
      take: PAR_PAGE,
      select: {
        id: true,
        libelle: true,
        montant: true,
        regle: true,
        statut: true,
        echeanceLe: true,
        notes: true,
        membre: {
          select: { id: true, numero: true, type: true, prenom: true, nom: true, denomination: true },
        },
      },
    }),
    db.appelCotisation.count({ where: filtre }),
    db.categorieMembre.findMany({
      where: { associationId: association.id, archiveeLe: null },
      orderBy: { position: 'asc' },
      select: { id: true, nom: true },
    }),
    db.bareme.findMany({
      where: { associationId: association.id },
      orderBy: [{ archiveLe: 'asc' }, { montant: 'desc' }],
      select: {
        id: true,
        nom: true,
        description: true,
        montant: true,
        periodicite: true,
        estDroitEntree: true,
        archiveLe: true,
        categorie: { select: { nom: true } },
        _count: { select: { appels: true } },
      },
    }),
    // Ce que le mois en cours a appelé, et ce qu'il a rapporté.
    db.appelCotisation.aggregate({
      where: {
        associationId: association.id,
        periodeDebut: { gte: bornesMois.debut, lt: bornesMois.suivant },
        statut: { notIn: ['ANNULE', 'EXONERE'] },
      },
      _sum: { montant: true, regle: true },
      _count: { _all: true },
    }),
    db.appelCotisation.aggregate({
      where: { associationId: association.id, statut: { in: ['A_REGLER', 'PARTIEL'] } },
      _sum: { montant: true, regle: true },
    }),
  ])

  const appele = duMois._sum.montant ?? 0n
  const encaisse = duMois._sum.regle ?? 0n
  const restantArrieres = (arrieres._sum.montant ?? 0n) - (arrieres._sum.regle ?? 0n)

  /*
    Taux de recouvrement du mois.

    On le calcule en entiers plutôt qu'en flottants : les montants sont des
    `bigint`, et les convertir en `Number` pour une division ferait perdre
    la précision sur les grosses sommes en francs guinéens.
  */
  const taux = appele > 0n ? Number((encaisse * 100n) / appele) : null

  const pages = Math.max(1, Math.ceil(total / PAR_PAGE))
  const actifs = baremes.filter((b) => !b.archiveLe)

  return (
    <>
      <EntetePage
        titre="Cotisations"
        description="Les barèmes disent ce que chacun doit ; l’émission le transforme en échéances."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicateur
          libelle={`Appelé en ${libellePeriode(bornesMois.debut)}`}
          valeur={formatMontant(appele, devise)}
          precision={`${duMois._count._all} échéance${duMois._count._all > 1 ? 's' : ''}`}
          className="col-span-2 lg:col-span-1"
        />
        <Indicateur
          libelle="Encaissé sur le mois"
          valeur={formatMontant(encaisse, devise)}
          precision={taux === null ? 'Rien appelé' : `${taux} % recouvré`}
          ton={taux !== null && taux >= 70 ? 'positif' : 'attention'}
          className="col-span-2 lg:col-span-1"
        />
        <Indicateur
          libelle="Arriérés"
          valeur={formatMontant(restantArrieres, devise)}
          precision="Toutes périodes confondues"
          ton={restantArrieres > 0n ? 'attention' : 'positif'}
          className="col-span-2 lg:col-span-1"
        />
        <Indicateur
          libelle="Barèmes actifs"
          valeur={actifs.length}
          precision={
            actifs.some((b) => b.periodicite === 'MENSUELLE')
              ? 'Dont au moins un mensuel'
              : 'Aucun mensuel : rien à émettre'
          }
          ton={actifs.some((b) => b.periodicite === 'MENSUELLE') ? 'neutre' : 'attention'}
          className="col-span-2 lg:col-span-1"
        />
      </div>

      {peutEcrire ? (
        <Carte className="mt-4">
          <EnteteCarte
            titre="Émettre les appels du mois"
            description="Chaque membre cotisant reçoit l’échéance de sa catégorie. Relancer un mois déjà émis ne crée aucun doublon."
          />
          <FormulaireEmission asso={asso} periodes={periodes} periodeParDefaut={moisCourant} />
        </Carte>
      ) : null}

      <Carte className="mt-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5">
          <div>
            <h2 className="text-sm font-semibold text-ink">Échéances</h2>
            <p className="mt-0.5 text-sm text-ink-faint">
              {total} échéance{total > 1 ? 's' : ''}, de la plus récente à la plus ancienne.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <Onglet asso={asso} champ="statut" valeur="" actuel={statut} libelle="Toutes" />
            <Onglet asso={asso} champ="statut" valeur="impayes" actuel={statut} libelle="Impayées" />
            <Onglet asso={asso} champ="statut" valeur="REGLE" actuel={statut} libelle="Réglées" />
          </div>
        </div>

        {appels.length === 0 ? (
          <EtatVide
            titre="Aucune échéance"
            description={
              peutEcrire
                ? 'Émettez les appels du mois pour remplir l’ardoise de chacun.'
                : 'Rien n’a encore été appelé.'
            }
          />
        ) : (
          <ul className="divide-y divide-line">
            {appels.map((a) => {
              const restant = a.montant - a.regle
              const classe = a.statut === 'ANNULE' || a.statut === 'EXONERE'

              return (
                <li key={a.id} className="px-4 py-3 sm:px-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={`/${asso}/membres/${a.membre.id}`}
                        className="truncate font-medium text-ink hover:text-brand"
                      >
                        {nomMembre(a.membre)}
                      </Link>
                      <p className="tabular truncate text-xs text-ink-faint">
                        {a.membre.numero} · {a.libelle}
                        {a.echeanceLe ? ` · échéance ${formatDateCourte(a.echeanceLe)}` : ''}
                      </p>
                      {a.notes ? (
                        <p className="truncate text-xs text-ink-faint italic">{a.notes}</p>
                      ) : null}

                      {peutEcrire && !classe && a.regle === 0n ? (
                        <ClasserAppel asso={asso} appelId={a.id} />
                      ) : null}
                    </div>

                    <div className="shrink-0 text-right">
                      <Pastille ton={TONS[a.statut] ?? 'neutre'}>
                        {STATUT_APPEL_LIBELLES[a.statut as StatutAppel] ?? a.statut}
                      </Pastille>
                      <p
                        className={`tabular mt-1 text-sm font-semibold ${
                          classe
                            ? 'text-ink-faint line-through'
                            : restant > 0n
                              ? 'text-warning'
                              : 'text-positive'
                        }`}
                      >
                        {formatMontant(restant > 0n ? restant : a.montant, devise)}
                      </p>
                      {a.regle > 0n && restant > 0n ? (
                        <p className="tabular text-xs text-ink-faint">
                          versé {formatMontant(a.regle, devise)}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}

        {pages > 1 ? (
          <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 sm:px-5">
            <Pagination asso={asso} recherche={recherche} page={page - 1} actif={page > 1} libelle="← Précédentes" />
            <span className="tabular text-sm text-ink-faint">
              Page {page} sur {pages}
            </span>
            <Pagination asso={asso} recherche={recherche} page={page + 1} actif={page < pages} libelle="Suivantes →" />
          </div>
        ) : null}
      </Carte>

      <Carte className="mt-4">
        <EnteteCarte
          titre="Barèmes"
          description="Ce que doit un membre, selon sa catégorie et la périodicité."
        />

        {baremes.length === 0 ? (
          <EtatVide
            titre="Aucun barème"
            description="Sans barème, il n’y a rien à appeler : commencez par en créer un."
          />
        ) : (
          <ul className="divide-y divide-line">
            {baremes.map((b) => (
              <li key={b.id} className="flex items-start justify-between gap-3 px-4 py-3 sm:px-5">
                <div className="min-w-0">
                  <p className={`truncate font-medium ${b.archiveLe ? 'text-ink-faint' : 'text-ink'}`}>
                    {b.nom}
                  </p>
                  <p className="truncate text-xs text-ink-faint">
                    {PERIODICITE_LIBELLES[b.periodicite as Periodicite] ?? b.periodicite}
                    {b.categorie ? ` · ${b.categorie.nom}` : ' · tous les membres'}
                    {b.estDroitEntree ? ' · droit d’adhésion' : ''}
                    {b._count.appels > 0 ? ` · ${b._count.appels} échéances émises` : ''}
                  </p>
                  {b.description ? (
                    <p className="truncate text-xs text-ink-faint">{b.description}</p>
                  ) : null}
                </div>

                <div className="shrink-0 text-right">
                  <p className="tabular text-sm font-semibold text-ink">
                    {formatMontant(b.montant, devise)}
                  </p>
                  {b.archiveLe ? <Pastille ton="neutre">Archivé</Pastille> : null}
                  {peutEcrire ? (
                    <BasculerBareme asso={asso} baremeId={b.id} archive={b.archiveLe !== null} />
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
                Créer un barème
              </summary>
              <FormulaireBareme asso={asso} categories={categories} />
            </details>
          </div>
        ) : null}
      </Carte>
    </>
  )
}

function Onglet({
  asso,
  champ,
  valeur,
  actuel,
  libelle,
}: {
  asso: string
  champ: string
  valeur: string
  actuel: string
  libelle: string
}) {
  const actif = valeur === actuel

  // Deux formes distinctes plutôt qu'un suffixe interpolé : `typedRoutes`
  // reconnaît « chemin » et « chemin?requête », pas « chemin + n'importe quoi ».
  const vers = (valeur ? `/${asso}/cotisations?${champ}=${valeur}` : `/${asso}/cotisations`) as Route

  return (
    <Link
      href={vers}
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
  recherche,
  page,
  actif,
  libelle,
}: {
  asso: string
  recherche: Record<string, string | string[] | undefined>
  page: number
  actif: boolean
  libelle: string
}) {
  if (!actif) return <span className="text-sm text-ink-faint opacity-50">{libelle}</span>

  const parametres = new URLSearchParams()
  for (const cle of ['statut', 'periode']) {
    const valeur = premier(recherche[cle])
    if (valeur) parametres.set(cle, valeur)
  }
  parametres.set('page', String(page))

  return (
    <Link
      href={`/${asso}/cotisations?${parametres.toString()}`}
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
