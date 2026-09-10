import type { Role } from '@core/enums'

/**
 * Permissions applicatives, au format `domaine.action`.
 *
 * Le rôle porté par l'adhésion donne un socle ; le champ JSON
 * `Adhesion.permissions` permet ensuite d'accorder ou de retirer au cas par
 * cas, sans inventer un rôle de plus.
 */
export const PERMISSIONS = [
  'membres.lire',
  'membres.ecrire',
  'membres.supprimer',
  'membres.exporter',

  'cotisations.lire',
  'cotisations.ecrire',

  'caisse.lire',
  'caisse.ecrire',
  /// Clôturer un exercice, valider les écritures : le geste irréversible.
  'caisse.cloturer',

  'reunions.lire',
  'reunions.ecrire',
  /// Pointer les présences pendant la séance, sans pouvoir modifier la réunion.
  'reunions.pointer',

  'entraide.lire',
  'entraide.ecrire',
  /// Valider une demande d'aide : décision du bureau, pas du saisisseur.
  'entraide.valider',

  'tontine.lire',
  'tontine.ecrire',

  'documents.lire',
  'documents.ecrire',
  'documents.supprimer',

  'association.parametres',
  'association.acces',
  'association.journal',
] as const

export type Permission = (typeof PERMISSIONS)[number]

const TOUT: Permission[] = [...PERMISSIONS]

const LECTURE_SEULE: Permission[] = PERMISSIONS.filter((p) => p.endsWith('.lire'))

/**
 * Socle de permissions par rôle.
 *
 * Deux choix méritent explication :
 *
 * · Le **commissaire aux comptes** voit tout et n'écrit rien. C'est
 *   exactement son mandat : contrôler la caisse sans pouvoir la mouvementer.
 *   Lui donner l'écriture viderait la fonction de son sens.
 *
 * · Le **membre** ne voit ni le fichier des membres ni la caisse. Il consulte
 *   les réunions et les documents qui lui sont ouverts, rien de plus : une
 *   liste d'adhérents avec leurs numéros de téléphone n'a pas à circuler.
 */
const PERMISSIONS_PAR_ROLE: Record<Role, Permission[]> = {
  PRESIDENT: TOUT,

  SECRETAIRE: [
    'membres.lire',
    'membres.ecrire',
    'membres.exporter',
    'cotisations.lire',
    'caisse.lire',
    'reunions.lire',
    'reunions.ecrire',
    'reunions.pointer',
    'entraide.lire',
    'tontine.lire',
    'documents.lire',
    'documents.ecrire',
  ],

  TRESORIER: [
    'membres.lire',
    'cotisations.lire',
    'cotisations.ecrire',
    'caisse.lire',
    'caisse.ecrire',
    'caisse.cloturer',
    'reunions.lire',
    'reunions.pointer',
    'entraide.lire',
    'entraide.ecrire',
    'tontine.lire',
    'tontine.ecrire',
    'documents.lire',
    'documents.ecrire',
  ],

  COMMISSAIRE: [...LECTURE_SEULE, 'association.journal'],

  RESPONSABLE: [
    'membres.lire',
    'cotisations.lire',
    'reunions.lire',
    'reunions.pointer',
    'documents.lire',
    'entraide.lire',
    'tontine.lire',
  ],

  MEMBRE: ['reunions.lire', 'documents.lire'],

  LECTEUR: LECTURE_SEULE,
}

type Ajustements = {
  accorde?: string[]
  retire?: string[]
}

/**
 * Permissions effectives : socle du rôle, moins les retraits, plus les
 * ajouts. Les retraits sont appliqués avant les ajouts pour qu'une
 * permission explicitement accordée l'emporte toujours.
 */
export function resoudrePermissions(
  role: string,
  ajustementsJson?: string | null,
): Set<Permission> {
  const socle = PERMISSIONS_PAR_ROLE[role as Role] ?? []
  const effectives = new Set<Permission>(socle)

  if (!ajustementsJson) return effectives

  let ajustements: Ajustements = {}
  try {
    ajustements = JSON.parse(ajustementsJson) as Ajustements
  } catch {
    // JSON illisible : on s'en tient au socle du rôle plutôt que de
    // refuser l'accès à quelqu'un qui a normalement le droit.
    return effectives
  }

  for (const p of ajustements.retire ?? []) {
    effectives.delete(p as Permission)
  }
  for (const p of ajustements.accorde ?? []) {
    if ((PERMISSIONS as readonly string[]).includes(p)) {
      effectives.add(p as Permission)
    }
  }

  return effectives
}
