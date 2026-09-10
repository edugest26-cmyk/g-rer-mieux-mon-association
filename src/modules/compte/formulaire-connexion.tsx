'use client'

import Link from 'next/link'
import { useActionState } from 'react'

import type { EtatFormulaire } from '@core/formulaire'
import { connexion } from '@modules/compte/actions'
import { BoutonEnvoi } from '@core/ui/bouton-envoi'
import { Alerte, Champ, Saisie } from '@core/ui/composants'

export function FormulaireConnexion({ suite }: { suite?: string }) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(connexion, null)

  return (
    <form action={action} className="space-y-4">
      {suite ? <input type="hidden" name="suite" value={suite} /> : null}

      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}

      <Champ label="Numéro de téléphone" aide="Ou votre adresse e-mail, si vous en avez une.">
        <Saisie
          name="identifiant"
          /* `inputMode="tel"` fait apparaître le pavé numérique sur mobile,
             tout en laissant saisir une adresse e-mail au besoin. */
          inputMode="tel"
          autoComplete="username"
          required
          autoFocus
          placeholder="622 00 00 01"
        />
      </Champ>

      <div>
        <Champ label="Mot de passe">
          <Saisie name="motDePasse" type="password" autoComplete="current-password" required />
        </Champ>

        {/* Sous le champ, là où le doute apparaît — pas relégué en pied de
            page, où l'on ne pense à le chercher qu'après deux échecs. */}
        <p className="mt-1.5 text-right">
          <Link
            href="/mot-de-passe-oublie"
            className="text-xs text-ink-soft hover:text-brand hover:underline"
          >
            Mot de passe oublié ?
          </Link>
        </p>
      </div>

      <BoutonEnvoi className="w-full" enCours="Connexion…">
        Se connecter
      </BoutonEnvoi>
    </form>
  )
}
