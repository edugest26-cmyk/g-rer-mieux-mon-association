import 'server-only'

import { db } from '@core/db'

/**
 * Prochain numéro d'adhérent libre.
 *
 * On prolonge la série existante plutôt que d'imposer un format : une
 * association qui numérote « URDC-032 » depuis dix ans n'a aucune raison de
 * repartir à zéro parce qu'elle change d'outil.
 *
 * Ce n'est pas une Server Action : la page l'appelle pour pré-remplir le
 * formulaire. Le placer dans le module d'actions l'exposerait comme un point
 * d'entrée réseau, ce qu'il n'a pas à être.
 */
export async function prochainNumero(associationId: string, slug: string): Promise<string> {
  const dernier = await db.membre.findFirst({
    where: { associationId },
    orderBy: { numero: 'desc' },
    select: { numero: true },
  })

  const modele = dernier?.numero
  if (!modele) return `${slug.toUpperCase()}-001`
  return numeroSuivant(modele)
}

/** Incrémente la partie numérique finale, en gardant le remplissage. */
export function numeroSuivant(numero: string): string {
  const decoupe = /^(.*?)(\d+)$/.exec(numero)
  if (!decoupe) return `${numero}-2`

  const prefixe = decoupe[1] ?? ''
  const chiffres = decoupe[2] ?? '0'
  return prefixe + String(Number(chiffres) + 1).padStart(chiffres.length, '0')
}
