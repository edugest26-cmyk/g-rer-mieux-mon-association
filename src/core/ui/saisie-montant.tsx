'use client'

import { useState, type ComponentProps } from 'react'

import type { EtatFormulaire } from '@core/formulaire'
import { Saisie } from '@core/ui/composants'

/**
 * Champ de montant qui garde ce qu'on a tapé quand le formulaire est refusé.
 *
 * React remet un formulaire à zéro après son action, réussie ou non. Sur un
 * champ prérempli avec le dû, un refus remettait donc le dû entier à la place
 * du montant tapé, et un second clic l'encaissait.
 */
export function SaisieMontant({
  etat,
  defaultValue = '',
  ...props
}: Omit<ComponentProps<'input'>, 'defaultValue' | 'value' | 'onChange'> & {
  etat: EtatFormulaire
  defaultValue?: string
}) {
  const [tape, setTape] = useState<string | null>(null)
  const [etatVu, setEtatVu] = useState(etat)

  // Après une réussite, ce qui a été tapé ne vaut plus rien : le champ doit
  // reprendre sa valeur de départ, par exemple le nouveau dû.
  if (etat !== etatVu) {
    setEtatVu(etat)
    if (!etat?.erreur) setTape(null)
  }

  return (
    <Saisie
      inputMode="numeric"
      {...props}
      defaultValue={etat?.erreur && tape !== null ? tape : defaultValue}
      onChange={(e) => setTape(e.target.value)}
    />
  )
}
