/**
 * Formatage des valeurs affichées.
 *
 * Les montants circulent en `bigint`, dans l'unité mineure de la devise.
 * Le franc guinéen n'a pas de subdivision (`decimales = 0`) : 50 000 GNF se
 * stocke `50000n`. L'euro en a deux : 120,50 € se stocke `12050n`.
 *
 * Toutes les fonctions prennent donc le nombre de décimales, jamais deviné.
 */

export type Devise = { code: string; decimales: number }

export const GNF: Devise = { code: 'GNF', decimales: 0 }

/** Convertit une unité mineure en nombre affichable. */
function versNombre(montant: bigint, decimales: number): number {
  if (decimales === 0) return Number(montant)
  return Number(montant) / 10 ** decimales
}

export function formatMontant(montant: bigint, devise: Devise, locale = 'fr-FR'): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: devise.code,
    minimumFractionDigits: devise.decimales,
    maximumFractionDigits: devise.decimales,
  }).format(versNombre(montant, devise.decimales))
}

/**
 * Variante sans symbole, pour les colonnes de tableau où la devise est
 * déjà annoncée en en-tête. Répéter « GNF » sur cinquante lignes n'ajoute
 * rien et allonge chaque ligne.
 */
export function formatNombre(montant: bigint, devise: Devise, locale = 'fr-FR'): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: devise.decimales,
    maximumFractionDigits: devise.decimales,
  }).format(versNombre(montant, devise.decimales))
}

/**
 * Ce qu'on écrit à côté d'un montant, devise par devise — y compris ce que
 * produit `formatMontant`, pour qu'un montant recopié reste lisible.
 * Les écritures longues d'abord : « F CFA » avant « CFA ».
 */
const ECRITURES_DEVISE: Record<string, readonly string[]> = {
  GNF: ['GNF', 'FG'],
  XOF: ['F CFA', 'FCFA', 'XOF', 'CFA'],
  EUR: ['EUR', '€'],
  USD: ['$US', 'USD', '$'],
}

/**
 * Un montant sans signe ni devise :
 *  - l'entier, d'un bloc (`50000`) ou par milliers réguliers (`50 000`,
 *    `50.000`, `1,500,000`) avec un seul et même séparateur ;
 *  - puis, éventuellement, une ou deux décimales.
 */
const FORME_MONTANT =
  /^(?<entier>\d+|[1-9]\d{0,2}(?<millier>[ .,])\d{3}(?:\k<millier>\d{3})*)(?:(?<virgule>[.,])(?<centimes>\d{1,2}))?$/

/** Plus grand montant accepté, en unité mineure : quinze chiffres. */
const MONTANT_MAXIMAL = 999999999999999n

/**
 * Lit une saisie utilisateur et la convertit en unité mineure.
 *
 * Ne devine jamais : une saisie qui n'a pas exactement la forme d'un montant
 * renvoie `null`, et c'est à l'utilisateur de la corriger. Retirer en silence
 * ce qui gêne ferait de « 50.000 » cinquante francs, et de « 5o000 » cinq
 * mille — des erreurs qu'on ne découvre qu'en comptant la caisse.
 */
export function lireMontant(saisie: string, devise: Devise): bigint | null {
  // `\s` couvre aussi les espaces insécables, fines (U+202F) comprises.
  let texte = saisie.replace(/\s+/g, ' ').trim()

  // La devise de l'association, et elle seule : « 50 € » saisi dans une
  // caisse en francs guinéens est une erreur, pas un 50 GNF.
  for (const ecriture of ECRITURES_DEVISE[devise.code] ?? [devise.code]) {
    const majuscules = texte.toUpperCase()
    if (majuscules.endsWith(ecriture)) {
      texte = texte.slice(0, -ecriture.length).trim()
      break
    }
    if (majuscules.startsWith(ecriture)) {
      texte = texte.slice(ecriture.length).trim()
      break
    }
  }

  const negatif = texte.startsWith('-')
  if (negatif) texte = texte.slice(1).trim()

  const groupes = FORME_MONTANT.exec(texte)?.groups
  if (!groupes) return null
  const { entier, millier, virgule, centimes = '' } = groupes

  // Le franc guinéen n'a pas de centimes : « 50.00 » est plus sûrement un
  // « 50.000 » auquel il manque un zéro que cinquante francs.
  if (centimes.length > devise.decimales) return null

  // Le même signe ne peut pas séparer les milliers et les décimales.
  if (virgule !== undefined && virgule === millier) return null

  // « 1,500 » en euros : un euro et demi, ou mille cinq cents ? On ne tranche
  // pas à la place de celui qui saisit.
  const uneSeuleVirgule = millier === ',' && entier.indexOf(',') === entier.lastIndexOf(',')
  if (devise.decimales > 0 && virgule === undefined && uneSeuleVirgule) return null

  // Assemblé chiffre à chiffre : aucun calcul en virgule flottante.
  const montant = BigInt(entier.replace(/[ .,]/g, '') + centimes.padEnd(devise.decimales, '0'))
  if (montant > MONTANT_MAXIMAL) return null

  return negatif ? -montant : montant
}

// ── Dates ────────────────────────────────────────────────────

export function formatDate(date: Date | string, locale = 'fr-FR'): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(d)
}

export function formatDateCourte(date: Date | string, locale = 'fr-FR'): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d)
}

export function formatDateHeure(date: Date | string, locale = 'fr-FR'): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

// ── Personnes ────────────────────────────────────────────────

/** Nom affiché d'un membre, personne physique ou morale. */
export function nomMembre(membre: {
  type: string
  prenom: string | null
  nom: string | null
  denomination: string | null
}): string {
  if (membre.type === 'MORALE') {
    return membre.denomination ?? 'Personne morale sans nom'
  }
  const complet = [membre.prenom, membre.nom].filter(Boolean).join(' ').trim()
  return complet === '' ? 'Membre sans nom' : complet
}

/** Initiales pour les avatars de repli. */
export function initiales(nom: string): string {
  return nom
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

/**
 * Met un numéro guinéen en forme : `622000001` → `622 00 00 01`.
 *
 * Les numéros circulent bruts en base — c'est ce qui permet de les comparer
 * et de les chercher — et ne sont mis en forme qu'à l'affichage.
 */
export function formatTelephone(numero: string | null | undefined): string {
  if (!numero) return '—'
  const chiffres = numero.replace(/\D/g, '')
  if (chiffres.length !== 9) return numero
  return `${chiffres.slice(0, 3)} ${chiffres.slice(3, 5)} ${chiffres.slice(5, 7)} ${chiffres.slice(7, 9)}`
}

/** Ne garde que les chiffres, pour stocker et comparer un numéro. */
export function normaliseTelephone(saisie: string): string {
  return saisie.replace(/\D/g, '')
}

/** Convertit un libellé en identifiant d'URL. */
export function versSlug(entree: string): string {
  return entree
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}

/**
 * Lit une date saisie au format `AAAA-MM-JJ` et la ramène au début du jour.
 *
 * Deux pièges que cette fonction évite.
 *
 * `new Date('2026-09-01')` est interprété en UTC, pas dans le fuseau local :
 * à l'ouest de Greenwich, la date affichée recule d'un jour.
 *
 * Surtout, un mouvement de caisse porte un **jour**, pas un instant. Si
 * certaines écritures sont datées à minuit et d'autres à dix heures, le
 * journal trié par date mélange l'ordre de saisie : l'opération qu'on vient
 * d'enregistrer se retrouve enfouie sous celles du matin, et le trésorier
 * croit l'avoir perdue. En ramenant tout au début du jour, l'ordre à
 * l'intérieur d'une journée revient à la date de création, qui est le bon
 * critère.
 */
export function lireJour(saisie: string): Date | null {
  const morceaux = /^(\d{4})-(\d{2})-(\d{2})$/.exec(saisie.trim())
  if (!morceaux) return null

  const annee = Number(morceaux[1])
  const mois = Number(morceaux[2])
  const jour = Number(morceaux[3])

  const date = new Date(annee, mois - 1, jour, 0, 0, 0, 0)

  // `new Date(2026, 12, 40)` ne lève pas, il déborde sur le mois suivant.
  if (date.getFullYear() !== annee || date.getMonth() !== mois - 1 || date.getDate() !== jour) {
    return null
  }
  return date
}

/**
 * Date au format attendu par `<input type="date">`.
 *
 * `toISOString()` ne convient pas : il convertit en UTC, et un soir à
 * l'ouest de Greenwich la date affichée serait celle du lendemain.
 */
export function versSaisieDate(date: Date): string {
  const mois = String(date.getMonth() + 1).padStart(2, '0')
  const jour = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${mois}-${jour}`
}
