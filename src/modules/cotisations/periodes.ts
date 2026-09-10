/**
 * Périodes de cotisation.
 *
 * Module partagé volontairement : ces fonctions sont synchrones, et un
 * fichier `'use server'` ne peut exporter que des fonctions asynchrones —
 * les y laisser ferait échouer la compilation. Le formulaire de la page en a
 * besoin autant que l'action qui émet les appels.
 */

const MOIS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
]

/**
 * Bornes du mois `AAAA-MM`.
 *
 * `suivant` sert aux requêtes : on interroge un **intervalle**
 * `[debut, suivant[` plutôt qu'une égalité sur `periodeDebut`. Une égalité
 * exacte suppose que toutes les échéances d'un mois portent la même heure —
 * ce qui n'est vrai que si une seule source les a créées. Le jour où l'une
 * d'elles est datée à dix heures, l'égalité ne trouve plus rien : le tableau
 * de bord affiche zéro, et surtout l'émission croit le mois vierge et
 * réémet tout.
 */
export function bornesDuMois(periode: string): { debut: Date; fin: Date; suivant: Date } | null {
  const morceaux = /^(\d{4})-(\d{2})$/.exec(periode)
  if (!morceaux) return null

  const annee = Number(morceaux[1])
  const mois = Number(morceaux[2])
  if (mois < 1 || mois > 12) return null

  return {
    debut: new Date(annee, mois - 1, 1),
    // Jour 0 du mois suivant : le dernier du mois courant, sans table des
    // longueurs ni cas particulier pour février.
    fin: new Date(annee, mois, 0),
    suivant: new Date(annee, mois, 1),
  }
}

/** « septembre 2026 » */
export function libellePeriode(debut: Date): string {
  return `${MOIS[debut.getMonth()]} ${debut.getFullYear()}`
}

/** Clé `AAAA-MM` d'une date. */
export function clePeriode(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

/**
 * Les mois qu'on propose à l'émission : le mois courant, les cinq
 * précédents, et le suivant.
 *
 * Le passé sert à rattraper une association qui reprend ses arriérés en
 * main ; le mois suivant, à préparer l'assemblée avant qu'elle se tienne.
 */
export function periodesProposees(reference = new Date()): { cle: string; libelle: string }[] {
  const liste: { cle: string; libelle: string }[] = []
  for (let decalage = 1; decalage >= -5; decalage--) {
    const d = new Date(reference.getFullYear(), reference.getMonth() + decalage, 1)
    liste.push({ cle: clePeriode(d), libelle: libellePeriode(d) })
  }
  return liste
}
