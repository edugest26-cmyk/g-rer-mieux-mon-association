'use client'

import type { ReactNode } from 'react'
import { useFormStatus } from 'react-dom'

import { BOUTONS, cn } from '@core/ui/composants'

/**
 * Bouton de soumission qui se désactive pendant l'envoi.
 *
 * `useFormStatus` lit l'état du `<form>` parent : le bouton n'a donc besoin
 * ni de props ni d'état remonté depuis la page. C'est important sur une
 * connexion lente — sans retour visible, on tape deux fois.
 */
export function BoutonEnvoi({
  children,
  enCours,
  variante = 'principal',
  className,
  name,
  value,
}: {
  children: ReactNode
  enCours?: string
  variante?: keyof typeof BOUTONS
  className?: string
  /** Pour qu'un même formulaire porte deux décisions — exonérer ou annuler. */
  name?: string
  value?: string
}) {
  const { pending } = useFormStatus()

  return (
    <button
      type="submit"
      name={name}
      value={value}
      disabled={pending}
      className={cn(BOUTONS[variante], className)}
      aria-busy={pending}
    >
      {pending ? (enCours ?? 'Envoi…') : children}
    </button>
  )
}
