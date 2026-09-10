'use client'

import { BOUTONS, cn } from '@core/ui/composants'

/**
 * Lance l'impression du navigateur.
 *
 * On ne fabrique pas de PDF côté serveur : le navigateur sait déjà mettre en
 * page, imprimer et enregistrer en PDF, et une génération maison ajouterait
 * une dépendance et une police à embarquer pour un résultat inférieur.
 * Le bouton lui-même ne s'imprime pas.
 */
export function BoutonImpression({ libelle = 'Imprimer' }: { libelle?: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className={cn(BOUTONS.principal, 'sans-impression')}
    >
      {libelle}
    </button>
  )
}
