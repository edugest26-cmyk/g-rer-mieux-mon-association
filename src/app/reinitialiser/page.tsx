import type { Metadata } from 'next'
import Link from 'next/link'

import { CadreAcces } from '@modules/compte/cadre'
import { FormulaireReinitialisation } from '@modules/compte/formulaires'

export const metadata: Metadata = { title: 'Nouveau mot de passe' }

export default async function PageReinitialiser(props: PageProps<'/reinitialiser'>) {
  const parametres = await props.searchParams
  const brut = parametres.jeton
  const jeton = typeof brut === 'string' ? brut : ''

  /*
    Le jeton n'est pas vérifié ici.

    Le tester pour afficher « lien invalide » avant même la saisie
    transformerait cette page en oracle : il suffirait d'essayer des jetons
    pour savoir lesquels existent. La validité se tranche à l'envoi, une
    seule fois, du côté serveur. Seule son absence pure est traitée ici —
    elle ne dit rien de personne.
  */
  if (!jeton) {
    return (
      <CadreAcces
        titre="Lien incomplet"
        description="Ce lien ne porte pas de jeton. Recopiez-le en entier depuis le message reçu, ou demandez-en un nouveau."
        bas={
          <Link href="/mot-de-passe-oublie" className="font-medium text-brand hover:underline">
            Demander un nouveau lien
          </Link>
        }
      >
        <div />
      </CadreAcces>
    )
  }

  return (
    <CadreAcces
      titre="Nouveau mot de passe"
      description="Choisissez-en un que vous retiendrez. Vos autres connexions seront fermées."
      bas={
        <Link href="/mot-de-passe-oublie" className="font-medium text-brand hover:underline">
          Demander un nouveau lien
        </Link>
      }
    >
      <FormulaireReinitialisation jeton={jeton} />
    </CadreAcces>
  )
}
