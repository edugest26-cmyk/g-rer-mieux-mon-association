import type { Metadata } from 'next'
import Link from 'next/link'

import { exigerPermission } from '@core/auth/dal'
import { db } from '@core/db'
import { formatMontant, formatTelephone, nomMembre } from '@core/format'
import { Carte, EntetePage, EtatVide, Indicateur, Pastille } from '@core/ui/composants'
import { resteDuParMembre } from '@modules/cotisations/imputation'
import { FiltresMembres } from '@modules/membres/filtres'
import { STATUTS_ACTIFS, situationAffichee } from '@modules/membres/situation'

export const metadata: Metadata = { title: 'Membres' }

const PAR_PAGE = 50

export default async function PageMembres(props: PageProps<'/[asso]/membres'>) {
  const { asso } = await props.params
  const recherche = await props.searchParams
  const { association, peut } = await exigerPermission(asso, 'membres.lire')
  const devise = association.devise

  const q = premier(recherche.q).trim()
  const statut = premier(recherche.statut)
  const categorieId = premier(recherche.categorie)
  const page = Math.max(1, Number(premier(recherche.page)) || 1)

  const filtre = {
    associationId: association.id,
    ...(categorieId ? { categorieId } : {}),
    ...(statut === 'actifs'
      ? { statut: { in: [...STATUTS_ACTIFS] } }
      : statut
        ? { statut }
        : {}),
    ...(q
      ? {
          OR: [
            // `mode: 'insensitive'` est indispensable : sur PostgreSQL,
            // `contains` respecte la casse, et chercher « diallo » ne
            // trouverait aucun « Diallo ».
            { nom: { contains: q, mode: 'insensitive' as const } },
            { prenom: { contains: q, mode: 'insensitive' as const } },
            { denomination: { contains: q, mode: 'insensitive' as const } },
            { numero: { contains: q, mode: 'insensitive' as const } },
            { telephone: { contains: q.replace(/\D/g, '') || q } },
          ],
        }
      : {}),
  }

  const [membres, total, categories, arrieres] = await Promise.all([
    db.membre.findMany({
      where: filtre,
      orderBy: [{ nom: 'asc' }, { prenom: 'asc' }],
      skip: (page - 1) * PAR_PAGE,
      take: PAR_PAGE,
      select: {
        id: true,
        numero: true,
        type: true,
        prenom: true,
        nom: true,
        denomination: true,
        statut: true,
        telephone: true,
        villageOrigine: true,
        categorie: { select: { nom: true } },
      },
    }),
    db.membre.count({ where: filtre }),
    db.categorieMembre.findMany({
      where: { associationId: association.id, archiveeLe: null },
      orderBy: { position: 'asc' },
      select: { id: true, nom: true },
    }),
    arrieresDeLAssociation(association.id),
  ])

  const dus = await resteDuParMembre(
    association.id,
    membres.map((m) => m.id),
  )

  /*
    Les trois indicateurs du haut décrivent l'association entière, jamais le
    filtre en cours : « 32 membres actifs » suivi de « 1 fiche au total »
    parce qu'on cherchait un nom donnerait deux chiffres qui se contredisent.
    Le décompte du résultat, lui, s'affiche au-dessus de la liste.
  */
  const [actifs, fiches] = await Promise.all([
    db.membre.count({
      where: { associationId: association.id, statut: { in: [...STATUTS_ACTIFS] }, sortiLe: null },
    }),
    db.membre.count({ where: { associationId: association.id } }),
  ])

  const pages = Math.max(1, Math.ceil(total / PAR_PAGE))
  const filtree = q !== '' || statut !== '' || categorieId !== ''

  return (
    <>
      <EntetePage
        titre="Membres"
        description="Le registre de l’association : qui en fait partie, et où en est chacun."
        action={
          <div className="flex items-center gap-2">
            <Link
              href={`/${asso}/membres/cartes`}
              className="inline-flex min-h-cible items-center rounded-lg border border-line-strong bg-surface px-3.5 text-sm font-medium text-ink hover:bg-surface-muted"
            >
              Cartes
            </Link>
            {peut('membres.ecrire') ? (
              <Link
                href={`/${asso}/membres/nouveau`}
                className="inline-flex min-h-cible items-center rounded-lg bg-brand px-3.5 text-sm font-medium text-brand-ink hover:bg-brand-dark"
              >
                Nouveau membre
              </Link>
            ) : null}
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Indicateur
          libelle="Membres actifs"
          valeur={actifs}
          precision={`${fiches} fiche${fiches > 1 ? 's' : ''} au total`}
        />
        <Indicateur
          libelle="En retard"
          valeur={arrieres.debiteurs}
          precision={
            arrieres.debiteurs > 0
              ? 'Cotisations ou amendes non soldées'
              : 'Personne ne doit rien'
          }
          ton={arrieres.debiteurs > 0 ? 'attention' : 'positif'}
        />
        <Indicateur
          libelle="Total dû"
          valeur={formatMontant(arrieres.montant, devise)}
          precision="Cotisations et amendes confondues"
          className="col-span-2 sm:col-span-1"
          ton={arrieres.montant > 0n ? 'attention' : 'positif'}
        />
      </div>

      <Carte className="mt-4 px-4 py-4 sm:px-5">
        <FiltresMembres q={q} statut={statut} categorieId={categorieId} categories={categories} />
      </Carte>

      <Carte className="mt-4">
        <div className="flex items-center justify-between gap-4 border-b border-line px-4 py-3.5 sm:px-5">
          <h2 className="text-sm font-semibold text-ink">
            {filtree ? 'Résultats' : 'Tous les membres'}
          </h2>
          <span className="tabular shrink-0 text-sm text-ink-faint">
            {total} membre{total > 1 ? 's' : ''}
          </span>
        </div>

        {membres.length === 0 ? (
          <EtatVide
            titre={filtree ? 'Aucun membre ne correspond' : 'Aucun membre'}
            description={
              filtree
                ? 'Essayez un autre nom, un numéro d’adhérent ou un numéro de téléphone.'
                : 'Inscrivez le premier adhérent pour commencer le registre.'
            }
          />
        ) : (
          <ul className="divide-y divide-line">
            {membres.map((m) => {
              const du = dus.get(m.id) ?? 0n
              const situation = situationAffichee(m.statut, du)

              return (
                <li key={m.id}>
                  <Link
                    href={`/${asso}/membres/${m.id}`}
                    className="flex items-center gap-3 px-4 py-3.5 hover:bg-surface-muted sm:px-5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-ink">{nomMembre(m)}</p>
                      <p className="tabular truncate text-sm text-ink-faint">
                        {m.numero}
                        {m.telephone ? ` · ${formatTelephone(m.telephone)}` : ''}
                        {m.categorie ? ` · ${m.categorie.nom}` : ''}
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      <Pastille ton={situation.ton}>{situation.libelle}</Pastille>
                      {du > 0n ? (
                        <p className="tabular mt-1 text-xs font-semibold text-warning">
                          {formatMontant(du, devise)}
                        </p>
                      ) : null}
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}

        {pages > 1 ? (
          <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3 sm:px-5">
            <Lien
              asso={asso}
              recherche={recherche}
              page={page - 1}
              actif={page > 1}
              libelle="← Précédents"
            />
            <span className="tabular text-sm text-ink-faint">
              Page {page} sur {pages}
            </span>
            <Lien
              asso={asso}
              recherche={recherche}
              page={page + 1}
              actif={page < pages}
              libelle="Suivants →"
            />
          </div>
        ) : null}
      </Carte>
    </>
  )
}

function Lien({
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
  if (!actif) {
    return <span className="text-sm text-ink-faint opacity-50">{libelle}</span>
  }

  const parametres = new URLSearchParams()
  for (const cle of ['q', 'statut', 'categorie']) {
    const valeur = premier(recherche[cle])
    if (valeur) parametres.set(cle, valeur)
  }
  parametres.set('page', String(page))

  return (
    <Link
      href={`/${asso}/membres?${parametres.toString()}`}
      className="text-sm font-medium text-brand hover:underline"
    >
      {libelle}
    </Link>
  )
}

/** Un paramètre d'URL peut arriver en double ; on garde le premier. */
function premier(valeur: string | string[] | undefined): string {
  if (Array.isArray(valeur)) return valeur[0] ?? ''
  return valeur ?? ''
}

/**
 * Arriérés de toute l'association : combien de membres doivent, et combien.
 *
 * On compte les débiteurs distincts plutôt que les échéances : ce que
 * l'assemblée veut savoir, c'est combien de personnes sont en retard, pas
 * combien de lignes traînent.
 */
async function arrieresDeLAssociation(
  associationId: string,
): Promise<{ debiteurs: number; montant: bigint }> {
  const filtre = { associationId, statut: { in: ['A_REGLER', 'PARTIEL'] } }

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

  const debiteurs = new Set<string>()
  let montant = 0n

  for (const groupe of [...appels, ...amendes]) {
    const restant = (groupe._sum.montant ?? 0n) - (groupe._sum.regle ?? 0n)
    if (restant > 0n) {
      debiteurs.add(groupe.membreId)
      montant += restant
    }
  }

  return { debiteurs: debiteurs.size, montant }
}
