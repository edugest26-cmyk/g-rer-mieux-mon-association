import Link from 'next/link'
import type { ReactNode } from 'react'

import { Carte } from '@core/ui/composants'
import { Logo } from '@core/ui/logo'

/**
 * Le cadre commun aux écrans d'accès : connexion, inscription, mot de passe
 * oublié, choix d'un nouveau mot de passe.
 *
 * Ces quatre pages se ressemblent volontairement. Quelqu'un qui a perdu son
 * mot de passe traverse trois d'entre elles à la suite ; changer de décor à
 * chaque étape lui ferait croire qu'il s'est égaré.
 */
export function CadreAcces({
  titre,
  description,
  children,
  bas,
}: {
  titre: string
  description: ReactNode
  children: ReactNode
  /** Liens de sortie, sous la carte : « créer un compte », « se connecter ». */
  bas?: ReactNode
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <Link href="/" className="mb-8" aria-label="GERMA, accueil">
        <Logo width={240} priority />
      </Link>

      <div className="w-full max-w-md">
        <Carte className="px-5 py-6 sm:px-6 sm:py-7">
          <h1 className="text-lg font-semibold tracking-tight text-ink">{titre}</h1>
          <p className="mt-1 mb-6 text-sm text-ink-soft">{description}</p>
          {children}
        </Carte>

        {bas ? <div className="mt-5 text-center text-sm text-ink-soft">{bas}</div> : null}
      </div>
    </div>
  )
}
