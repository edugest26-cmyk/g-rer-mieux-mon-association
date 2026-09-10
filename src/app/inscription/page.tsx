import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'

import { session } from '@core/auth/dal'
import { CadreAcces } from '@modules/compte/cadre'
import { FormulaireInscription } from '@modules/compte/formulaires'

export const metadata: Metadata = { title: 'Créer un compte' }

export default async function PageInscription() {
  if (await session()) redirect('/associations')

  return (
    <CadreAcces
      titre="Créer un compte"
      description="Votre compte vous appartient. Vous y rattacherez ensuite l’association que vous gérez — ou plusieurs."
      bas={
        <>
          Vous avez déjà un compte ?{' '}
          <Link href="/connexion" className="font-medium text-brand hover:underline">
            Se connecter
          </Link>
        </>
      }
    >
      <FormulaireInscription />
    </CadreAcces>
  )
}
