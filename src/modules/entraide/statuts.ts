import type { Ton } from '@core/ui/composants'

/**
 * Étapes d'un dossier d'entraide.
 *
 * Déclaré → validé → versé. Le passage par la validation n'est pas une
 * formalité : c'est là que le bureau vérifie l'ancienneté du membre et la
 * réalité de l'événement, ce qui protège la caisse.
 */
export const STATUT_EVENEMENT_LIBELLES: Record<string, string> = {
  DECLARE: 'Déclaré',
  VALIDE: 'Validé',
  VERSE: 'Aide versée',
  REFUSE: 'Refusé',
}

export const TONS_EVENEMENT: Record<string, Ton> = {
  DECLARE: 'attention',
  VALIDE: 'marque',
  VERSE: 'positif',
  REFUSE: 'danger',
}
