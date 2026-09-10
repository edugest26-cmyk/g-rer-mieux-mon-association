import type { Metadata } from 'next'
import Link from 'next/link'

import { exigerCompte } from '@core/auth/dal'
import { EntetePage } from '@core/ui/composants'
import { FormulaireCreationAssociation } from '@modules/association/formulaire-creation'

export const metadata: Metadata = { title: 'Nouvelle association' }

export default async function PageNouvelleAssociation() {
  await exigerCompte()

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <Link
        href="/associations"
        className="mb-4 inline-block text-sm text-ink-soft hover:text-brand"
      >
        ← Mes associations
      </Link>

      <EntetePage
        titre="Nouvelle association"
        description="Trois questions maintenant, le reste dans les réglages quand vous aurez les papiers sous la main."
      />

      <FormulaireCreationAssociation />
    </div>
  )
}
