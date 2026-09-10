/**
 * Empreintes de mot de passe.
 *
 * **PBKDF2-HMAC-SHA256 via WebCrypto**, et non plus bcrypt.
 *
 * La raison est le runtime : sur Cloudflare Workers, `bcryptjs` est du
 * JavaScript pur interprété, là où `crypto.subtle` est natif. À solidité
 * comparable, le second coûte nettement moins de temps processeur — et le
 * temps processeur est précisément ce que Workers rationne, au point de tuer
 * une requête de connexion qui dépasse son budget.
 *
 * Ce module ne dépend d'aucune API Node : il tourne dans un Worker, dans le
 * serveur Next.js et dans les scripts de peuplement.
 *
 * ── Format ──────────────────────────────────────────────────
 *
 *     pbkdf2$sha256$<itérations>$<sel base64>$<clé base64>
 *
 * Le nombre d'itérations est **écrit dans l'empreinte**. On peut donc le
 * relever le jour où le matériel le justifie sans invalider les comptes
 * existants : chaque empreinte porte son propre paramètre, et les anciennes
 * se remplacent à la connexion suivante.
 */

const ALGORITHME = 'pbkdf2'
const HACHAGE = 'sha256'

/** Recommandation OWASP pour PBKDF2-HMAC-SHA256. */
const ITERATIONS_RECOMMANDEES = 600_000

/**
 * En dessous, l'empreinte ne protège plus grand-chose : on refuse plutôt que
 * de laisser une faute de frappe dans une variable d'environnement réduire
 * silencieusement le coût d'une attaque.
 */
const ITERATIONS_MINIMALES = 10_000

/**
 * Coût du hachage, réglable par `PBKDF2_ITERATIONS`.
 *
 * Par défaut la recommandation OWASP. Descendre échange de la sécurité contre
 * de la vitesse — PBKDF2 résiste déjà moins bien que bcrypt à une attaque par
 * carte graphique, faute d'être coûteux en mémoire — et ne se justifie que
 * sous une contrainte de plateforme : le plan gratuit de Cloudflare Workers
 * n'accorde que 10 ms de processeur par requête, quand 600 000 itérations en
 * coûtent environ 500.
 *
 * **Le choix n'est pas irréversible.** Le nombre d'itérations est inscrit
 * dans chaque empreinte (voir le format ci-dessus) : relever cette variable
 * plus tard remet automatiquement chaque compte au niveau fort, à sa
 * connexion suivante, sans que personne ait à changer de mot de passe.
 */
function iterations(): number {
  const brut = process.env.PBKDF2_ITERATIONS
  if (!brut) return ITERATIONS_RECOMMANDEES

  const valeur = Number(brut)
  if (!Number.isInteger(valeur) || valeur < ITERATIONS_MINIMALES) {
    throw new Error(
      `PBKDF2_ITERATIONS doit être un entier d'au moins ${ITERATIONS_MINIMALES} ; reçu « ${brut} ».`,
    )
  }
  return valeur
}

const OCTETS_SEL = 16
const BITS_CLE = 256

function versBase64(octets: Uint8Array): string {
  let binaire = ''
  for (const octet of octets) binaire += String.fromCharCode(octet)
  return btoa(binaire)
}

function depuisBase64(texte: string): Uint8Array {
  const binaire = atob(texte)
  const octets = new Uint8Array(binaire.length)
  for (let i = 0; i < binaire.length; i++) octets[i] = binaire.charCodeAt(i)
  return octets
}

async function deriver(clair: string, sel: Uint8Array, tours: number): Promise<Uint8Array> {
  const cle = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(clair),
    'PBKDF2',
    false,
    ['deriveBits'],
  )

  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: sel as BufferSource, iterations: tours, hash: 'SHA-256' },
    cle,
    BITS_CLE,
  )

  return new Uint8Array(bits)
}

export async function hacher(clair: string): Promise<string> {
  const tours = iterations()
  const sel = crypto.getRandomValues(new Uint8Array(OCTETS_SEL))
  const cle = await deriver(clair, sel, tours)
  return [ALGORITHME, HACHAGE, tours, versBase64(sel), versBase64(cle)].join('$')
}

/**
 * Comparaison à temps constant.
 *
 * Une comparaison qui s'arrête au premier octet différent laisse fuir, par
 * sa durée, combien d'octets étaient bons. On parcourt donc toute la
 * longueur, quoi qu'il arrive.
 */
function memeSecret(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  let ecart = 0
  for (let i = 0; i < a.length; i++) ecart |= a[i]! ^ b[i]!
  return ecart === 0
}

export async function verifier(clair: string, empreinte: string): Promise<boolean> {
  const parties = empreinte.split('$')
  if (parties.length !== 5) return false

  const [algorithme, hachage, toursEcrits, sel, cle] = parties
  if (algorithme !== ALGORITHME || hachage !== HACHAGE) return false

  const tours = Number(toursEcrits)
  // Une empreinte au nombre d'itérations absurde vient d'une corruption ou
  // d'une injection : la dériver quand même coûterait cher pour rien.
  if (!Number.isInteger(tours) || tours < 1000 || tours > 5_000_000) return false

  try {
    const attendue = await deriver(clair, depuisBase64(sel!), tours)
    return memeSecret(attendue, depuisBase64(cle!))
  } catch {
    return false
  }
}

/** Reconnaît une empreinte bcrypt, produite avant le passage à PBKDF2. */
export function estHeritee(empreinte: string): boolean {
  return /^\$2[aby]?\$/.test(empreinte)
}

/**
 * Indique qu'une empreinte mérite d'être refaite : ancien algorithme, ou
 * nombre d'itérations désormais insuffisant.
 */
export function doitEtreRehachee(empreinte: string): boolean {
  if (estHeritee(empreinte)) return true

  const parties = empreinte.split('$')
  if (parties.length !== 5) return true
  return Number(parties[2]) < iterations()
}
