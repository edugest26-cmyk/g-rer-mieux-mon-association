import 'server-only'

import { estHeritee, hacher, verifier } from './empreinte'

export { LONGUEUR_MINIMALE, verifierRobustesse } from './regles-mot-de-passe'
export { doitEtreRehachee } from './empreinte'

export function hacherMotDePasse(clair: string): Promise<string> {
  return hacher(clair)
}

/**
 * Vérifie un mot de passe, quel que soit l'algorithme de l'empreinte.
 *
 * Les empreintes bcrypt antérieures au passage à PBKDF2 restent acceptées,
 * pour qu'aucun compte ne se retrouve verrouillé par une migration. Le
 * module `bcryptjs` n'est chargé que dans ce cas : sur Cloudflare Workers,
 * le vérifier dépasse le budget processeur d'une requête, et une empreinte
 * héritée ne doit donc rester en base que le temps d'une connexion — après
 * quoi elle est refaite en PBKDF2 (voir `doitEtreRehachee`).
 */
export async function verifierMotDePasse(clair: string, empreinte: string): Promise<boolean> {
  if (!estHeritee(empreinte)) return verifier(clair, empreinte)

  const { default: bcrypt } = await import('bcryptjs')
  return bcrypt.compare(clair, empreinte)
}
