import 'server-only'

import { headers } from 'next/headers'

import { db } from '@core/db'

/**
 * Journal d'activité.
 *
 * Dans une association, la confiance envers le trésorier repose sur la
 * traçabilité : ce journal existe autant pour le protéger que pour le
 * contrôler. Quand une somme manque, savoir qui a saisi quoi et quand vaut
 * mieux qu'une discussion en assemblée.
 *
 * L'écriture du journal ne doit jamais faire échouer l'opération qu'elle
 * accompagne : une panne de journalisation ferait sinon perdre la saisie.
 */
export async function journaliser(entree: {
  associationId: string
  compteId?: string | null
  action: string
  objetType: string
  objetId?: string | null
  changements?: Record<string, unknown>
}): Promise<void> {
  try {
    const entetes = await headers()

    await db.journalEntree.create({
      data: {
        associationId: entree.associationId,
        compteId: entree.compteId ?? null,
        action: entree.action,
        objetType: entree.objetType,
        objetId: entree.objetId ?? null,
        changements: JSON.stringify(entree.changements ?? {}, remplacerBigInt),
        adresseIp: entetes.get('x-forwarded-for'),
        navigateur: entetes.get('user-agent'),
      },
    })
  } catch (erreur) {
    console.error("Échec d'écriture du journal d'activité", erreur)
  }
}

/**
 * `JSON.stringify` lève sur un `bigint`. Or les montants en sont : sans ce
 * remplaçant, journaliser un encaissement ferait échouer la journalisation.
 */
function remplacerBigInt(_cle: string, valeur: unknown): unknown {
  return typeof valeur === 'bigint' ? valeur.toString() : valeur
}

/**
 * Compare deux états et ne retient que ce qui a changé, sous la forme
 * `{ champ: { de, vers } }`.
 *
 * Sans ce filtrage, chaque enregistrement archiverait la fiche entière et le
 * journal deviendrait illisible dès la deuxième modification.
 */
export function difference<T extends Record<string, unknown>>(
  avant: T,
  apres: Partial<T>,
): Record<string, { de: unknown; vers: unknown }> {
  const changements: Record<string, { de: unknown; vers: unknown }> = {}

  const normaliser = (valeur: unknown) => {
    if (valeur instanceof Date) return valeur.toISOString()
    if (typeof valeur === 'bigint') return valeur.toString()
    return valeur ?? null
  }

  for (const [cle, suivant] of Object.entries(apres)) {
    const precedent = avant[cle]
    if (normaliser(precedent) !== normaliser(suivant)) {
      changements[cle] = { de: normaliser(precedent), vers: normaliser(suivant) }
    }
  }

  return changements
}
