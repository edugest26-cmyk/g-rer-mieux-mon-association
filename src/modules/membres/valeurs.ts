/**
 * Valeurs du formulaire de membre.
 *
 * Ce fichier n'est ni `'use client'` ni `'server-only'` : il est importé des
 * deux côtés, et c'est justement la raison de son existence.
 *
 * Un module marqué `'use client'` ne peut pas fournir de **valeur** à un
 * composant serveur : à la compilation, chacun de ses exports est remplacé
 * par une référence vers le client. Importer un objet constant depuis un tel
 * module donne donc cette référence, pas l'objet — et l'étaler ne produit
 * rien. Le formulaire s'affichait alors sans type de membre ni consentements,
 * et le serveur refusait la saisie pour un champ que personne ne voyait.
 */
export type ValeursMembre = {
  id?: string
  type: string
  numero: string
  civilite: string
  prenom: string
  nom: string
  denomination: string
  telephone: string
  telephone2: string
  telephoneMobileMoney: string
  email: string
  contactUrgenceNom: string
  contactUrgenceLien: string
  contactUrgenceTelephone: string
  categorieId: string
  dateNaissance: string
  genre: string
  profession: string
  villageOrigine: string
  quartier: string
  commune: string
  prefecture: string
  /** Photo actuelle, en URI de données ; vide si le membre n’en a pas. */
  photoUrl: string
  notes: string
  accepteMessages: boolean
  accepteImage: boolean
}

/** Fiche vierge : une personne physique qui accepte d'être convoquée. */
export const MEMBRE_VIDE: ValeursMembre = {
  type: 'PHYSIQUE',
  numero: '',
  civilite: '',
  prenom: '',
  nom: '',
  denomination: '',
  telephone: '',
  telephone2: '',
  telephoneMobileMoney: '',
  email: '',
  contactUrgenceNom: '',
  contactUrgenceLien: '',
  contactUrgenceTelephone: '',
  categorieId: '',
  dateNaissance: '',
  genre: '',
  profession: '',
  villageOrigine: '',
  quartier: '',
  commune: '',
  prefecture: '',
  photoUrl: '',
  notes: '',
  accepteMessages: true,
  accepteImage: false,
}
