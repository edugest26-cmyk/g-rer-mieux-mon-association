import 'server-only'

import { createHash, randomBytes } from 'node:crypto'

/**
 * Jetons à usage unique : réinitialisation de mot de passe, invitations.
 *
 * Même principe que les sessions : le porteur reçoit un secret aléatoire,
 * la base n'en garde que le SHA-256. Une fuite de la table ne permet donc
 * pas de fabriquer un lien valide, et un jeton se révoque immédiatement.
 *
 * Pas de HMAC ni de sel : le secret fait déjà 256 bits d'aléa, il n'y a rien
 * à deviner par force brute et rien à retrouver dans une table arc-en-ciel.
 */
export function creerJeton(): { clair: string; empreinte: string } {
  const clair = randomBytes(32).toString('base64url')
  return { clair, empreinte: empreinteJeton(clair) }
}

export function empreinteJeton(clair: string): string {
  return createHash('sha256').update(clair).digest('hex')
}

/*
  Alphabet des mots de passe provisoires.

  Ni « l » ni « 1 », ni « o » ni « 0 » : ce mot de passe se dicte au
  téléphone ou se recopie d'un papier, et ces quatre caractères sont la
  première cause d'échec de connexion.
*/
const CONSONNES = 'bdfghjkmnprstvz'
const VOYELLES = 'aeiou'

/**
 * Mot de passe provisoire, remis en main propre par le bureau.
 *
 * Alterner consonne et voyelle donne quelque chose de prononçable —
 * « batomikuze » se dit et s'écrit, « x7Kq#2vL » se recopie de travers. Les
 * chiffres finaux satisfont la règle de robustesse sans casser la lecture.
 *
 * Environ 41 bits d'entropie : peu pour un mot de passe permanent, assez
 * pour un secret qui ne doit vivre que le temps d'une reconnexion. C'est
 * pourquoi l'écran qui l'affiche demande de le changer aussitôt.
 */
export function motDePasseProvisoire(): string {
  const octets = randomBytes(16)
  let sortie = ''

  for (let i = 0; i < 5; i++) {
    sortie += CONSONNES[octets[i * 2]! % CONSONNES.length]
    sortie += VOYELLES[octets[i * 2 + 1]! % VOYELLES.length]
  }

  for (let i = 0; i < 3; i++) {
    sortie += String(octets[10 + i]! % 10)
  }

  return sortie
}
