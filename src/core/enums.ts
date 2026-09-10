/**
 * Valeurs métier admises et leurs libellés.
 *
 * Les statuts sont stockés en `String` plutôt qu'en `enum` PostgreSQL : ce
 * fichier fait foi, et ajouter une valeur ne demande pas de migration.
 * Chaque groupe expose le tableau (source de vérité, utilisable par Zod),
 * le type dérivé, et les libellés d'affichage.
 */

// ── Association ──────────────────────────────────────────────

export const NATURES = [
  'RESSORTISSANTS',
  'TONTINE',
  'COOPERATIVE',
  'ONG',
  'SPORTIVE',
  'CULTURELLE',
  'PARENTS_ELEVES',
  'RELIGIEUSE',
  'FEMMES',
  'JEUNES',
  'SYNDICAT',
  'AUTRE',
] as const
export type Nature = (typeof NATURES)[number]
export const NATURE_LIBELLES: Record<Nature, string> = {
  RESSORTISSANTS: 'Association de ressortissants',
  TONTINE: "Tontine ou mutuelle d'épargne",
  COOPERATIVE: 'Coopérative ou groupement',
  ONG: 'ONG ou association de projets',
  SPORTIVE: 'Association sportive',
  CULTURELLE: 'Association culturelle',
  PARENTS_ELEVES: "Association de parents d'élèves",
  RELIGIEUSE: 'Association religieuse',
  FEMMES: 'Groupement de femmes',
  JEUNES: 'Association de jeunes',
  SYNDICAT: 'Syndicat',
  AUTRE: 'Autre',
}

// ── Devises ──────────────────────────────────────────────────

/**
 * Devises proposées à la création d'une association.
 *
 * Le franc guinéen d'abord, le CFA ensuite — beaucoup d'associations de
 * ressortissants ont des membres au Sénégal ou en Côte d'Ivoire. L'euro et
 * le dollar servent à la diaspora.
 *
 * Le nombre de décimales voyage avec le code : les montants sont stockés en
 * unité mineure, et se tromper de décimales transformerait silencieusement
 * 50 000 GNF en 500,00 €.
 */
export const DEVISES = [
  { code: 'GNF', decimales: 0, libelle: 'Franc guinéen (GNF)' },
  { code: 'XOF', decimales: 0, libelle: 'Franc CFA (XOF)' },
  { code: 'EUR', decimales: 2, libelle: 'Euro (EUR)' },
  { code: 'USD', decimales: 2, libelle: 'Dollar américain (USD)' },
] as const

export type CodeDevise = (typeof DEVISES)[number]['code']

export const CODES_DEVISE = DEVISES.map((d) => d.code) as [CodeDevise, ...CodeDevise[]]

// ── Rôles du bureau ──────────────────────────────────────────

/**
 * Rôles applicatifs, nommés comme les fonctions du bureau : un trésorier se
 * reconnaît dans « trésorier », pas dans « éditeur ».
 */
export const ROLES = [
  'PRESIDENT',
  'SECRETAIRE',
  'TRESORIER',
  'COMMISSAIRE',
  'RESPONSABLE',
  'MEMBRE',
  'LECTEUR',
] as const
export type Role = (typeof ROLES)[number]
export const ROLE_LIBELLES: Record<Role, string> = {
  PRESIDENT: 'Président',
  SECRETAIRE: 'Secrétaire',
  TRESORIER: 'Trésorier',
  COMMISSAIRE: 'Commissaire aux comptes',
  RESPONSABLE: 'Responsable',
  MEMBRE: 'Membre',
  LECTEUR: 'Lecteur',
}

export const MANDATS = [
  'PRESIDENT',
  'VICE_PRESIDENT',
  'SECRETAIRE_GENERAL',
  'SECRETAIRE_ADJOINT',
  'TRESORIER',
  'TRESORIER_ADJOINT',
  'COMMISSAIRE_AUX_COMPTES',
  'CHARGE_ORGANISATION',
  'CONSEILLER',
  'AUTRE',
] as const
export type MandatRole = (typeof MANDATS)[number]
export const MANDAT_LIBELLES: Record<MandatRole, string> = {
  PRESIDENT: 'Président',
  VICE_PRESIDENT: 'Vice-président',
  SECRETAIRE_GENERAL: 'Secrétaire général',
  SECRETAIRE_ADJOINT: 'Secrétaire adjoint',
  TRESORIER: 'Trésorier',
  TRESORIER_ADJOINT: 'Trésorier adjoint',
  COMMISSAIRE_AUX_COMPTES: 'Commissaire aux comptes',
  CHARGE_ORGANISATION: "Chargé de l'organisation",
  CONSEILLER: 'Conseiller',
  AUTRE: 'Autre',
}

// ── Membres ──────────────────────────────────────────────────

export const TYPES_MEMBRE = ['PHYSIQUE', 'MORALE'] as const
export type TypeMembre = (typeof TYPES_MEMBRE)[number]
export const TYPE_MEMBRE_LIBELLES: Record<TypeMembre, string> = {
  PHYSIQUE: 'Personne physique',
  MORALE: 'Personne morale',
}

export const STATUTS_MEMBRE = [
  'EN_ATTENTE',
  'A_JOUR',
  'EN_RETARD',
  'SUSPENDU',
  'DEMISSIONNAIRE',
  'RADIE',
  'DECEDE',
] as const
export type StatutMembre = (typeof STATUTS_MEMBRE)[number]
export const STATUT_MEMBRE_LIBELLES: Record<StatutMembre, string> = {
  EN_ATTENTE: 'En attente',
  A_JOUR: 'À jour',
  EN_RETARD: 'En retard',
  SUSPENDU: 'Suspendu',
  DEMISSIONNAIRE: 'Démissionnaire',
  RADIE: 'Radié',
  DECEDE: 'Décédé',
}

// ── Cotisations ──────────────────────────────────────────────

export const PERIODICITES = [
  'MENSUELLE',
  'TRIMESTRIELLE',
  'SEMESTRIELLE',
  'ANNUELLE',
  'PONCTUELLE',
  'A_VIE',
] as const
export type Periodicite = (typeof PERIODICITES)[number]
export const PERIODICITE_LIBELLES: Record<Periodicite, string> = {
  MENSUELLE: 'Mensuelle',
  TRIMESTRIELLE: 'Trimestrielle',
  SEMESTRIELLE: 'Semestrielle',
  ANNUELLE: 'Annuelle',
  PONCTUELLE: 'Ponctuelle',
  A_VIE: 'À vie',
}

export const STATUTS_APPEL = ['A_REGLER', 'PARTIEL', 'REGLE', 'EXONERE', 'ANNULE'] as const
export type StatutAppel = (typeof STATUTS_APPEL)[number]
export const STATUT_APPEL_LIBELLES: Record<StatutAppel, string> = {
  A_REGLER: 'À régler',
  PARTIEL: 'Partiellement réglé',
  REGLE: 'Réglé',
  EXONERE: 'Exonéré',
  ANNULE: 'Annulé',
}

// ── Amendes ──────────────────────────────────────────────────

export const MOTIFS_AMENDE = ['ABSENCE', 'RETARD', 'MANQUEMENT', 'AUTRE'] as const
export type MotifAmende = (typeof MOTIFS_AMENDE)[number]
export const MOTIF_AMENDE_LIBELLES: Record<MotifAmende, string> = {
  ABSENCE: 'Absence',
  RETARD: 'Retard',
  MANQUEMENT: 'Manquement',
  AUTRE: 'Autre',
}

export const STATUTS_AMENDE = ['A_REGLER', 'PARTIEL', 'REGLE', 'LEVEE', 'ANNULEE'] as const
export type StatutAmende = (typeof STATUTS_AMENDE)[number]
export const STATUT_AMENDE_LIBELLES: Record<StatutAmende, string> = {
  A_REGLER: 'À régler',
  PARTIEL: 'Partiellement réglée',
  REGLE: 'Réglée',
  LEVEE: 'Levée',
  ANNULEE: 'Annulée',
}

// ── Caisse et règlements ─────────────────────────────────────

export const TYPES_CAISSE = ['ESPECES', 'BANQUE', 'ORANGE_MONEY', 'MTN_MOMO', 'AUTRE'] as const
export type TypeCaisse = (typeof TYPES_CAISSE)[number]
export const TYPE_CAISSE_LIBELLES: Record<TypeCaisse, string> = {
  ESPECES: 'Espèces',
  BANQUE: 'Compte bancaire',
  ORANGE_MONEY: 'Orange Money',
  MTN_MOMO: 'MTN Mobile Money',
  AUTRE: 'Autre',
}

/**
 * Moyens de paiement, dans l'ordre où ils servent réellement en Guinée.
 * Le chèque figure pour mémoire.
 */
export const MOYENS = ['ESPECES', 'ORANGE_MONEY', 'MTN_MOMO', 'VIREMENT', 'CHEQUE', 'AUTRE'] as const
export type Moyen = (typeof MOYENS)[number]
export const MOYEN_LIBELLES: Record<Moyen, string> = {
  ESPECES: 'Espèces',
  ORANGE_MONEY: 'Orange Money',
  MTN_MOMO: 'MTN Mobile Money',
  VIREMENT: 'Virement',
  CHEQUE: 'Chèque',
  AUTRE: 'Autre',
}

/** Les moyens qui portent une référence de transaction à saisir. */
export const MOYENS_MOBILES: Moyen[] = ['ORANGE_MONEY', 'MTN_MOMO']

// ── Réunions ─────────────────────────────────────────────────

export const TYPES_REUNION = [
  'ASSEMBLEE_MENSUELLE',
  'AG_ORDINAIRE',
  'AG_EXTRAORDINAIRE',
  'BUREAU',
  'CONSEIL',
  'COMMISSION',
  'AUTRE',
] as const
export type TypeReunion = (typeof TYPES_REUNION)[number]
export const TYPE_REUNION_LIBELLES: Record<TypeReunion, string> = {
  ASSEMBLEE_MENSUELLE: 'Assemblée mensuelle',
  AG_ORDINAIRE: 'Assemblée générale ordinaire',
  AG_EXTRAORDINAIRE: 'Assemblée générale extraordinaire',
  BUREAU: 'Réunion de bureau',
  CONSEIL: "Conseil d'administration",
  COMMISSION: 'Commission',
  AUTRE: 'Autre',
}

export const STATUTS_REUNION = [
  'PROGRAMMEE',
  'CONVOQUEE',
  'EN_COURS',
  'TENUE',
  'PV_APPROUVE',
  'ANNULEE',
] as const
export type StatutReunion = (typeof STATUTS_REUNION)[number]
export const STATUT_REUNION_LIBELLES: Record<StatutReunion, string> = {
  PROGRAMMEE: 'Programmée',
  CONVOQUEE: 'Convoquée',
  EN_COURS: 'En cours',
  TENUE: 'Tenue',
  PV_APPROUVE: 'PV approuvé',
  ANNULEE: 'Annulée',
}

export const STATUTS_PRESENCE = ['CONVOQUE', 'PRESENT', 'REPRESENTE', 'ABSENT', 'EXCUSE'] as const
export type StatutPresence = (typeof STATUTS_PRESENCE)[number]
export const STATUT_PRESENCE_LIBELLES: Record<StatutPresence, string> = {
  CONVOQUE: 'Non pointé',
  PRESENT: 'Présent',
  REPRESENTE: 'Représenté',
  ABSENT: 'Absent',
  EXCUSE: 'Excusé',
}

// ── Entraide ─────────────────────────────────────────────────

export const EVENEMENTS_ENTRAIDE = [
  'DECES',
  'MARIAGE',
  'NAISSANCE',
  'BAPTEME',
  'MALADIE',
  'ACCIDENT',
  'SINISTRE',
  'VOYAGE',
  'PELERINAGE',
  'DIPLOME',
  'AUTRE',
] as const
export type EvenementEntraide = (typeof EVENEMENTS_ENTRAIDE)[number]
export const EVENEMENT_ENTRAIDE_LIBELLES: Record<EvenementEntraide, string> = {
  DECES: 'Décès',
  MARIAGE: 'Mariage',
  NAISSANCE: 'Naissance',
  BAPTEME: 'Baptême',
  MALADIE: 'Maladie',
  ACCIDENT: 'Accident',
  SINISTRE: 'Sinistre',
  VOYAGE: 'Voyage',
  PELERINAGE: 'Pèlerinage',
  DIPLOME: 'Diplôme',
  AUTRE: 'Autre',
}

export const LIENS_PARENTE = [
  'MEMBRE',
  'CONJOINT',
  'ENFANT',
  'PERE',
  'MERE',
  'FRATRIE',
  'AUTRE_PARENT',
  'SANS_OBJET',
] as const
export type LienParente = (typeof LIENS_PARENTE)[number]
export const LIEN_PARENTE_LIBELLES: Record<LienParente, string> = {
  MEMBRE: 'Le membre lui-même',
  CONJOINT: 'Conjoint',
  ENFANT: 'Enfant',
  PERE: 'Père',
  MERE: 'Mère',
  FRATRIE: 'Frère ou sœur',
  AUTRE_PARENT: 'Autre parent',
  SANS_OBJET: 'Sans objet',
}

// ── Mouvements de caisse ─────────────────────────────────────

export const SENS = ['ENTREE', 'SORTIE'] as const
export type Sens = (typeof SENS)[number]
export const SENS_LIBELLES: Record<Sens, string> = {
  ENTREE: 'Entrée',
  SORTIE: 'Sortie',
}

export const STATUTS_MOUVEMENT = ['BROUILLON', 'VALIDE', 'ANNULE'] as const
export type StatutMouvement = (typeof STATUTS_MOUVEMENT)[number]
export const STATUT_MOUVEMENT_LIBELLES: Record<StatutMouvement, string> = {
  BROUILLON: 'Brouillon',
  VALIDE: 'Validé',
  ANNULE: 'Annulé',
}

/**
 * Rubriques proposées, dans les termes employés en assemblée.
 *
 * Ce ne sont que des suggestions : le champ reste libre, parce qu'aucune
 * liste ne couvrira le « carburant de la moto du secrétaire » ni la
 * « location de bâches pour le baptême ». Une nomenclature imposée pousse
 * à tout ranger dans « Divers », et le compte rendu n'apprend plus rien.
 */
export const RUBRIQUES_RECETTE = [
  'Cotisations',
  'Droit d\u2019adhésion',
  'Amendes',
  'Dons et soutiens',
  'Subvention',
  'Contributions entraide',
  'Tontine',
  'Activité génératrice de revenus',
  'Remboursement',
  'Autre recette',
] as const

export const RUBRIQUES_DEPENSE = [
  'Aide entraide',
  'Location de salle',
  'Transport et carburant',
  'Restauration',
  'Sonorisation et bâches',
  'Fournitures et bureau',
  'Communication et crédit',
  'Frais bancaires et mobile money',
  'Frais de mission',
  'Investissement et matériel',
  'Autre dépense',
] as const

// ── Tontine ──────────────────────────────────────────────────

export const PERIODICITES_TONTINE = [
  'HEBDOMADAIRE',
  'QUINZAINE',
  'MENSUELLE',
  'PAR_REUNION',
] as const
export type PeriodiciteTontine = (typeof PERIODICITES_TONTINE)[number]
export const PERIODICITE_TONTINE_LIBELLES: Record<PeriodiciteTontine, string> = {
  HEBDOMADAIRE: 'Chaque semaine',
  QUINZAINE: 'Tous les quinze jours',
  MENSUELLE: 'Chaque mois',
  PAR_REUNION: 'À chaque assemblée',
}

export const MODES_ATTRIBUTION = [
  'TIRAGE_AU_SORT',
  'ORDRE_ADHESION',
  'ORDRE_CHOISI',
  'ENCHERE',
] as const
export type ModeAttribution = (typeof MODES_ATTRIBUTION)[number]
export const MODE_ATTRIBUTION_LIBELLES: Record<ModeAttribution, string> = {
  TIRAGE_AU_SORT: 'Tirage au sort',
  ORDRE_ADHESION: "Ordre d'adhésion",
  ORDRE_CHOISI: 'Ordre convenu',
  ENCHERE: 'Enchère (décote)',
}

export const STATUTS_TONTINE = ['PREPARATION', 'EN_COURS', 'TERMINEE', 'INTERROMPUE'] as const
export type StatutTontine = (typeof STATUTS_TONTINE)[number]
export const STATUT_TONTINE_LIBELLES: Record<StatutTontine, string> = {
  PREPARATION: 'En préparation',
  EN_COURS: 'En cours',
  TERMINEE: 'Terminée',
  INTERROMPUE: 'Interrompue',
}

export const STATUTS_TOUR = ['A_VENIR', 'EN_COURS', 'COLLECTE', 'VERSE', 'ANNULE'] as const
export type StatutTour = (typeof STATUTS_TOUR)[number]
export const STATUT_TOUR_LIBELLES: Record<StatutTour, string> = {
  A_VENIR: 'À venir',
  EN_COURS: 'En cours',
  COLLECTE: 'Collecté',
  VERSE: 'Versé',
  ANNULE: 'Annulé',
}

/**
 * `DEFAUT` est le cas grave : un participant qui cesse de verser après avoir
 * reçu. La tontine doit pouvoir le nommer — c'est sa seule protection.
 */
export const STATUTS_MISE = ['A_VERSER', 'PARTIEL', 'VERSE', 'EN_RETARD', 'DEFAUT'] as const
export type StatutMise = (typeof STATUTS_MISE)[number]
export const STATUT_MISE_LIBELLES: Record<StatutMise, string> = {
  A_VERSER: 'À verser',
  PARTIEL: 'Partiel',
  VERSE: 'Versé',
  EN_RETARD: 'En retard',
  DEFAUT: 'Défaut',
}

// ── Documents ────────────────────────────────────────────────

export const TYPES_DOCUMENT = [
  'STATUTS',
  'REGLEMENT_INTERIEUR',
  'RECEPISSE',
  'PV',
  'RAPPORT',
  'CONTRAT',
  'FACTURE',
  'RECU',
  'ATTESTATION',
  'PHOTO',
  'AUTRE',
] as const
export type TypeDocument = (typeof TYPES_DOCUMENT)[number]
export const TYPE_DOCUMENT_LIBELLES: Record<TypeDocument, string> = {
  STATUTS: 'Statuts',
  REGLEMENT_INTERIEUR: 'Règlement intérieur',
  RECEPISSE: 'Récépissé de déclaration',
  PV: 'Procès-verbal',
  RAPPORT: 'Rapport',
  CONTRAT: 'Contrat ou convention',
  FACTURE: 'Facture',
  RECU: 'Reçu',
  ATTESTATION: 'Attestation',
  PHOTO: 'Photo',
  AUTRE: 'Autre',
}

/**
 * À qui le document est ouvert.
 *
 * `BUREAU` par défaut : un contrat ou une facture n'a pas à circuler avant
 * qu'on ait décidé de le partager.
 */
export const VISIBILITES = ['BUREAU', 'MEMBRES', 'PUBLIC'] as const
export type Visibilite = (typeof VISIBILITES)[number]
export const VISIBILITE_LIBELLES: Record<Visibilite, string> = {
  BUREAU: 'Bureau seulement',
  MEMBRES: 'Tous les membres',
  PUBLIC: 'Public',
}
