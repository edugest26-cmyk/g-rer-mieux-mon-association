import { STATUT_MEMBRE_LIBELLES, type StatutMembre } from '@core/enums'
import type { Ton } from '@core/ui/composants'

/**
 * Situation affichée d'un membre.
 *
 * `Membre.statut` mélange deux natures d'information : une situation
 * administrative — en attente, suspendu, radié, décédé — et une situation
 * financière, « à jour » ou « en retard ».
 *
 * La première se décide et se stocke. La seconde se **déduit** de ce qui
 * reste dû : une colonne qui dit « à jour » alors que trois échéances
 * traînent ne ment qu'une fois, mais elle ment sur le seul point que
 * l'assemblée vérifiera.
 *
 * On garde donc le statut stocké pour l'administratif, et on recalcule le
 * financier à l'affichage.
 */
export function situationAffichee(
  statut: string,
  du: bigint,
): { libelle: string; ton: Ton } {
  if (statut === 'A_JOUR' || statut === 'EN_RETARD') {
    return du > 0n
      ? { libelle: 'En retard', ton: 'attention' }
      : { libelle: 'À jour', ton: 'positif' }
  }

  const tons: Record<string, Ton> = {
    EN_ATTENTE: 'marque',
    SUSPENDU: 'attention',
    DEMISSIONNAIRE: 'neutre',
    RADIE: 'danger',
    DECEDE: 'neutre',
  }

  return {
    libelle: STATUT_MEMBRE_LIBELLES[statut as StatutMembre] ?? statut,
    ton: tons[statut] ?? 'neutre',
  }
}

/** Statuts qui désignent un membre encore présent dans l'association. */
export const STATUTS_ACTIFS = ['A_JOUR', 'EN_RETARD', 'EN_ATTENTE', 'SUSPENDU'] as const
