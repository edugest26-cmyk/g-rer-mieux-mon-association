import type { z } from 'zod'

import type { Devise } from './format'

/**
 * État renvoyé par les Server Actions de formulaire, lu par `useActionState`.
 *
 * `erreur` s'affiche en tête du formulaire, `champs` sous le champ fautif,
 * `succes` en confirmation. `null` signifie « rien à dire » — le cas d'un
 * pointage de présence, qui réussit sans mériter un message.
 */
export type EtatFormulaire = {
  erreur?: string
  champs?: Record<string, string>
  succes?: string
} | null

/**
 * Traduit une erreur Zod en état de formulaire.
 *
 * On ne garde que le premier message par champ : empiler trois reproches
 * sous une même case n'aide personne à corriger sa saisie.
 */
export function erreursDeChamp(erreur: z.ZodError): EtatFormulaire {
  const champs: Record<string, string> = {}
  for (const souci of erreur.issues) {
    const cle = souci.path[0]
    if (typeof cle === 'string' && !champs[cle]) champs[cle] = souci.message
  }
  return { erreur: 'Vérifiez la saisie.', champs }
}

/**
 * Refus d'un montant illisible, ou qui ne convient pas.
 *
 * L'exemple va en tête du formulaire : certaines saisies tiennent en une
 * seule case, sans place pour une explication dessous.
 */
export function montantRefuse(champ: string, devise: Devise): EtatFormulaire {
  const exemple = devise.decimales === 0 ? '50000 ou 50 000, sans centimes' : '1500 ou 1500,50'
  return {
    erreur: `Montant invalide. Écrivez par exemple ${exemple}.`,
    champs: { [champ]: 'Montant invalide.' },
  }
}
