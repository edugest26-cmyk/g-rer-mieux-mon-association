import type { Metadata } from 'next'
import Link from 'next/link'

import { exigerPermission } from '@core/auth/dal'
import { db } from '@core/db'
import { TYPE_CAISSE_LIBELLES, type TypeCaisse } from '@core/enums'
import { formatDateCourte, formatMontant, nomMembre, versSaisieDate } from '@core/format'
import {
  Carte,
  EnteteCarte,
  EntetePage,
  EtatVide,
  Indicateur,
  Pastille,
} from '@core/ui/composants'
import {
  FormulaireNouvelleCaisse,
  FormulaireOperation,
  FormulaireTransfert,
} from '@modules/caisse/formulaires'
import { soldesDesCaisses } from '@modules/caisse/soldes'

export const metadata: Metadata = { title: 'Caisse' }

export default async function PageCaisse(props: PageProps<'/[asso]/caisse'>) {
  const { asso } = await props.params
  const { association, peut } = await exigerPermission(asso, 'caisse.lire')
  const devise = association.devise
  const peutEcrire = peut('caisse.ecrire')

  const maintenant = new Date()
  const debutDuMois = new Date(maintenant.getFullYear(), maintenant.getMonth(), 1)

  const [caisses, duMois, mouvements, membres] = await Promise.all([
    soldesDesCaisses(association.id),
    db.mouvementCaisse.groupBy({
      by: ['sens'],
      where: { associationId: association.id, statut: 'VALIDE', date: { gte: debutDuMois } },
      _sum: { montant: true },
    }),
    db.mouvementCaisse.findMany({
      where: { associationId: association.id },
      orderBy: [{ date: 'desc' }, { creeLe: 'desc' }],
      take: 12,
      select: {
        id: true,
        sens: true,
        montant: true,
        libelle: true,
        rubrique: true,
        date: true,
        statut: true,
        caisse: { select: { id: true, nom: true } },
      },
    }),
    peutEcrire
      ? db.membre.findMany({
          where: { associationId: association.id, sortiLe: null },
          orderBy: [{ nom: 'asc' }, { prenom: 'asc' }],
          select: { id: true, type: true, prenom: true, nom: true, denomination: true },
        })
      : [],
  ])

  const disponible = caisses.reduce((s, c) => s + c.solde, 0n)
  const entrees = duMois.find((m) => m.sens === 'ENTREE')?._sum.montant ?? 0n
  const sorties = duMois.find((m) => m.sens === 'SORTIE')?._sum.montant ?? 0n

  const aujourdhui = versSaisieDate(maintenant)
  const listeCaisses = caisses.map((c) => ({ id: c.id, nom: c.nom, type: c.type }))

  return (
    <>
      <EntetePage
        titre="Caisse"
        description="Ce qui entre, ce qui sort, ce qui reste — et chez qui."
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Indicateur
          libelle="Disponible"
          valeur={formatMontant(disponible, devise)}
          precision={`Sur ${caisses.length} caisse${caisses.length > 1 ? 's' : ''}`}
          ton={disponible > 0n ? 'positif' : 'neutre'}
          // Sur téléphone, le disponible prend toute la largeur : c'est le
          // chiffre qu'on vient chercher, et un montant en francs guinéens
          // ne tient pas dans une demi-colonne de 375 px.
          className="col-span-2 sm:col-span-1"
        />
        <Indicateur
          libelle="Entrées ce mois-ci"
          valeur={formatMontant(entrees, devise)}
          precision="Cotisations, dons, contributions"
          ton="positif"
        />
        <Indicateur
          libelle="Sorties ce mois-ci"
          valeur={formatMontant(sorties, devise)}
          precision={
            entrees >= sorties
              ? `Solde du mois : ${formatMontant(entrees - sorties, devise)}`
              : `Déficit du mois : ${formatMontant(sorties - entrees, devise)}`
          }
          ton={sorties > entrees ? 'attention' : 'neutre'}
        />
      </div>

      {caisses.length === 0 ? (
        <Carte className="mt-4">
          <EtatVide
            titre="Aucune caisse"
            description="Ouvrez une caisse — espèces, banque ou mobile money — pour commencer à tenir le livre."
          />
        </Carte>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {caisses.map((c) => (
            <Link
              key={c.id}
              href={`/${asso}/caisse/${c.id}`}
              className="card px-4 py-4 transition-colors hover:bg-surface-muted sm:px-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-medium text-ink">{c.nom}</p>
                  <p className="truncate text-xs text-ink-faint">
                    {TYPE_CAISSE_LIBELLES[c.type as TypeCaisse] ?? c.type}
                  </p>
                </div>
                <Pastille ton={c.solde > 0n ? 'positif' : 'neutre'}>
                  {c.solde > 0n ? 'Approvisionnée' : 'Vide'}
                </Pastille>
              </div>

              <p className="tabular mt-3 text-xl font-semibold text-ink">
                {formatMontant(c.solde, devise)}
              </p>

              <p className="mt-1 text-xs text-ink-faint">
                {c.detenteur ? `Détenue par ${c.detenteur}` : 'Détenteur non précisé'}
              </p>
            </Link>
          ))}
        </div>
      )}

      {peutEcrire ? (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {caisses.length > 0 ? (
            <Carte>
              <EnteteCarte
                titre="Nouvelle opération"
                description="Une entrée ou une sortie, en quelques secondes."
              />
              <FormulaireOperation asso={asso} caisses={listeCaisses} aujourdhui={aujourdhui} />
            </Carte>
          ) : null}

          <div className="space-y-4">
            {caisses.length > 1 ? (
              <Carte>
                <EnteteCarte
                  titre="Transfert entre caisses"
                  description="Déposer les espèces sur le mobile money, retirer du liquide de la banque."
                />
                <FormulaireTransfert asso={asso} caisses={listeCaisses} aujourdhui={aujourdhui} />
              </Carte>
            ) : null}

            <Carte>
              <EnteteCarte
                titre="Ouvrir une caisse"
                description="Le mobile money mérite sa propre caisse : il a son solde, à rapprocher du relevé de l’opérateur."
              />
              <FormulaireNouvelleCaisse
                asso={asso}
                membres={membres.map((m) => ({ id: m.id, nom: nomMembre(m) }))}
              />
            </Carte>
          </div>
        </div>
      ) : null}

      <Carte className="mt-4">
        <EnteteCarte
          titre="Dernières opérations"
          description="Toutes caisses confondues."
        />

        {mouvements.length === 0 ? (
          <EtatVide titre="Aucune opération" description="Le livre de caisse est encore vierge." />
        ) : (
          <ul className="divide-y divide-line">
            {mouvements.map((m) => (
              <LigneMouvement key={m.id} asso={asso} mouvement={m} devise={devise} />
            ))}
          </ul>
        )}
      </Carte>
    </>
  )
}

function LigneMouvement({
  asso,
  mouvement,
  devise,
}: {
  asso: string
  mouvement: {
    id: string
    sens: string
    montant: bigint
    libelle: string
    rubrique: string | null
    date: Date
    statut: string
    caisse: { id: string; nom: string }
  }
  devise: { code: string; decimales: number }
}) {
  const annule = mouvement.statut === 'ANNULE'
  const entree = mouvement.sens === 'ENTREE'

  return (
    <li className="flex items-start justify-between gap-3 px-4 py-3 sm:px-5">
      <div className="min-w-0">
        <p className={`truncate text-sm ${annule ? 'text-ink-faint line-through' : 'text-ink'}`}>
          {mouvement.libelle}
        </p>
        <p className="tabular truncate text-xs text-ink-faint">
          {formatDateCourte(mouvement.date)} ·{' '}
          <Link href={`/${asso}/caisse/${mouvement.caisse.id}`} className="hover:text-brand">
            {mouvement.caisse.nom}
          </Link>
          {mouvement.rubrique ? ` · ${mouvement.rubrique}` : ''}
        </p>
      </div>

      <span
        className={`tabular shrink-0 text-sm font-semibold ${
          annule ? 'text-ink-faint line-through' : entree ? 'text-positive' : 'text-danger'
        }`}
      >
        {entree ? '+' : '−'} {formatMontant(mouvement.montant, devise)}
      </span>
    </li>
  )
}

