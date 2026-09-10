import type { Metadata } from 'next'
import Link from 'next/link'

import { CadreAcces } from '@modules/compte/cadre'
import { FormulaireOubli } from '@modules/compte/formulaires'

export const metadata: Metadata = { title: 'Mot de passe oublié' }

export default function PageOubli() {
  return (
    <CadreAcces
      titre="Mot de passe oublié"
      description="Indiquez le numéro ou l’adresse avec lesquels vous vous connectez."
      bas={
        <Link href="/connexion" className="font-medium text-brand hover:underline">
          Revenir à la connexion
        </Link>
      }
    >
      <FormulaireOubli />
    </CadreAcces>
  )
}
