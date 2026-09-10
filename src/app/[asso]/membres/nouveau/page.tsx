import type { Metadata } from 'next'
import Link from 'next/link'

import { exigerPermission } from '@core/auth/dal'
import { db } from '@core/db'
import { EntetePage } from '@core/ui/composants'
import { creerMembre } from '@modules/membres/actions'
import { FormulaireMembre } from '@modules/membres/formulaire'
import { prochainNumero } from '@modules/membres/numerotation'
import { MEMBRE_VIDE } from '@modules/membres/valeurs'

export const metadata: Metadata = { title: 'Nouveau membre' }

export default async function PageNouveauMembre(props: PageProps<'/[asso]/membres/nouveau'>) {
  const { asso } = await props.params
  const { association } = await exigerPermission(asso, 'membres.ecrire')

  const [categories, numero] = await Promise.all([
    db.categorieMembre.findMany({
      where: { associationId: association.id, archiveeLe: null },
      orderBy: { position: 'asc' },
      select: { id: true, nom: true },
    }),
    prochainNumero(association.id, association.slug),
  ])

  return (
    <>
      <Link
        href={`/${asso}/membres`}
        className="mb-4 inline-block text-sm text-ink-soft hover:text-brand"
      >
        ← Retour aux membres
      </Link>

      <EntetePage
        titre="Nouveau membre"
        description="Le nom et le numéro d’adhérent suffisent — le reste se complète plus tard."
      />

      <FormulaireMembre
        asso={asso}
        action={creerMembre}
        valeurs={{ ...MEMBRE_VIDE, numero }}
        categories={categories}
        intitule="Inscrire le membre"
      />
    </>
  )
}
