/**
 * Règles de robustesse des mots de passe.
 *
 * Séparées de `mot-de-passe.ts` : ce dernier importe bcrypt et est marqué
 * `server-only`, alors que ces règles doivent aussi être lisibles par le
 * formulaire, côté navigateur.
 *
 * La longueur protège bien mieux qu'une combinaison imposée de caractères
 * spéciaux, qui pousse surtout à des variantes prévisibles — et qui, sur un
 * clavier de téléphone, décourage plus qu'elle ne sécurise.
 */

export const LONGUEUR_MINIMALE = 8

export function verifierRobustesse(clair: string): string | null {
  if (clair.length < LONGUEUR_MINIMALE) {
    return `Le mot de passe doit contenir au moins ${LONGUEUR_MINIMALE} caractères.`
  }
  if (!/[a-zA-Z]/.test(clair) || !/[0-9]/.test(clair)) {
    return 'Le mot de passe doit mêler lettres et chiffres.'
  }
  return null
}
