/**
 * Photo d'un membre.
 *
 * **Où elle est stockée : dans la base, en URI de données.** Pas dans un
 * stockage d'objets, et c'est délibéré.
 *
 * · Un seau public exposerait les visages des adhérents à qui devine une
 *   adresse. La fiche porte un consentement `accepteImage` ; le rendre
 *   inopérant par le mode de stockage serait malhonnête. En URI de données,
 *   la photo suit l'authentification de la page qui la contient.
 * · La sauvegarde de la base emporte les photos. Un stockage séparé est une
 *   seconde chose à sauvegarder, donc une chose à perdre.
 * · Une planche de trente cartes s'imprime sans trente requêtes réseau —
 *   ce qui compte quand la connexion est celle d'un cybercafé de Conakry.
 * · Et il n'y a pas de seau à provisionner : le déploiement a déjà assez
 *   de préalables.
 *
 * **La réduction dans le navigateur n'est pas une optimisation, c'est le
 * principe.** Une photo de téléphone pèse trois à cinq mégaoctets ; l'envoyer
 * telle quelle depuis un forfait guinéen coûte cher et échoue souvent. Après
 * recadrage et ré-encodage, la même photo pèse une trentaine de kilooctets.
 *
 * Le format 3/4 est celui du cadre imprimé sur la carte (15 × 20 mm). Trois
 * cents pixels de large y donnent environ 500 points par pouce, au-delà de ce
 * qu'une imprimante de bureau restitue.
 */

export const PHOTO_LARGEUR = 300
export const PHOTO_HAUTEUR = 400

/** Compromis usuel : au-delà, le poids double sans gain visible en 20 mm. */
export const PHOTO_QUALITE = 0.82

/**
 * Plafond de ce qui est accepté en base, en caractères.
 *
 * Une photo réduite en tient une trentaine de milliers ; la marge couvre les
 * navigateurs qui encodent mal, sans laisser un compte autorisé remplir la
 * base à coups de fichiers entiers.
 */
export const PHOTO_TAILLE_MAX = 96 * 1024

/** Ce que le sélecteur de fichier propose. */
export const PHOTO_FORMATS = 'image/jpeg,image/png,image/webp'

/** Au-delà, on refuse avant de décoder : le décodage prendrait la mémoire. */
export const PHOTO_SOURCE_MAX = 25 * 1024 * 1024

/*
  Le type d'image est en liste blanche, et `image/svg+xml` en est exclu : un
  SVG est un document, il peut porter du script. Les trois formats admis sont
  des images matricielles, qu'un décodeur défaillant ne peut qu'ignorer.
*/
const MOTIF = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/

export function estPhotoValide(valeur: string): boolean {
  return valeur.length <= PHOTO_TAILLE_MAX && MOTIF.test(valeur)
}

/** Poids approximatif d'une photo encodée, en kilooctets. */
export function poidsPhoto(valeur: string): number {
  const base64 = valeur.slice(valeur.indexOf(',') + 1)
  return Math.round((base64.length * 3) / 4 / 1024)
}
