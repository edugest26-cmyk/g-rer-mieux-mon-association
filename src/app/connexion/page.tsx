import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'

import { session } from '@core/auth/dal'
import { CadreAcces } from '@modules/compte/cadre'
import { FormulaireConnexion } from '@modules/compte/formulaire-connexion'

export const metadata: Metadata = { title: 'Connexion' }

export default async function PageConnexion(props: PageProps<'/connexion'>) {
  // Vérification réelle de la session — contrairement au proxy, qui ne voit
  // que la présence du cookie. Un cookie périmé aboutit donc au formulaire,
  // et non à une boucle de redirection.
  if (await session()) redirect('/associations')

  const parametres = await props.searchParams
  const brut = parametres.suite
  const suite =
    typeof brut === 'string' && brut.startsWith('/') && !brut.startsWith('//') ? brut : undefined

  return (
    <CadreAcces
      titre="Connexion"
      description="Accédez à la gestion de votre association."
      bas={
        <>
          Pas encore de compte ?{' '}
          <Link href="/inscription" className="font-medium text-brand hover:underline">
            En créer un
          </Link>
        </>
      }
    >
      <FormulaireConnexion suite={suite} />
    </CadreAcces>
  )
}
