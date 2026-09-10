import type { z } from 'zod'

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
