'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'

import { difference, journaliser } from '@core/audit'
import { exigerPermission } from '@core/auth/dal'
import { db } from '@core/db'
import { MOYENS, TYPES_MEMBRE } from '@core/enums'
import { formatMontant, lireMontant, normaliseTelephone } from '@core/format'
import { erreursDeChamp, type EtatFormulaire } from '@core/formulaire'
import { imputer } from '@modules/cotisations/imputation'
import { numeroSuivant } from '@modules/membres/numerotation'
import { estPhotoValide } from '@modules/membres/photo'

/**
 * Le fichier des membres.
 *
 * C'est le registre de l'association : qui en fait partie, depuis quand, et
 * à quel titre. Tout le reste s'y rattache — une cotisation, une présence,
 * une aide versée renvoient toujours à une fiche.
 *
 * Deux principes tiennent ce module :
 *
 * · **On ne supprime pas un membre qui a une histoire financière.** Effacer
 *   sa fiche effacerait les règlements qui expliquent le solde de caisse.
 *   On enregistre une sortie — démission, radiation, décès — et la fiche
 *   reste consultable.
 *
 * · **Le téléphone identifie.** En Guinée, c'est par lui que passent les
 *   convocations, les relances et le mobile money. Deux membres avec le même
 *   numéro dans une même association, c'est une double saisie.
 */

function rafraichir(asso: string, membreId?: string) {
  revalidatePath(`/${asso}/membres`)
  if (membreId) revalidatePath(`/${asso}/membres/${membreId}`)
  revalidatePath(`/${asso}/aujourdhui`)
}

const texte = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable()

const schemaMembre = z
  .object({
    type: z.enum(TYPES_MEMBRE),
    numero: z.string().trim().min(1, 'Numéro requis.').max(30),

    civilite: texte(10),
    prenom: texte(60),
    nom: texte(60),
    denomination: texte(120),

    telephone: texte(30),
    telephone2: texte(30),
    telephoneMobileMoney: texte(30),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .max(160)
      .transform((v) => (v === '' ? null : v))
      .nullable()
      .refine((v) => v === null || z.email().safeParse(v).success, 'Adresse e-mail invalide.'),

    contactUrgenceNom: texte(80),
    contactUrgenceLien: texte(40),
    contactUrgenceTelephone: texte(30),

    categorieId: texte(40),
    dateNaissance: texte(10),
    genre: texte(1),
    profession: texte(80),

    villageOrigine: texte(80),
    quartier: texte(80),
    commune: texte(80),
    prefecture: texte(80),

    notes: texte(2000),
    accepteMessages: z.coerce.boolean(),
    accepteImage: z.coerce.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.type === 'MORALE') {
      if (!v.denomination) {
        ctx.addIssue({
          code: 'custom',
          path: ['denomination'],
          message: 'Nom de la structure requis.',
        })
      }
    } else if (!v.nom) {
      ctx.addIssue({ code: 'custom', path: ['nom'], message: 'Nom requis.' })
    }
  })

/** Les champs communs à la création et à la modification. */
function versDonnees(v: z.infer<typeof schemaMembre>) {
  const morale = v.type === 'MORALE'
  return {
    type: v.type,
    // Une personne morale n'a ni civilité ni prénom ; une personne physique
    // n'a pas de raison sociale. Changer de type ne doit pas laisser traîner
    // les champs de l'autre.
    civilite: morale ? null : v.civilite,
    prenom: morale ? null : v.prenom,
    nom: morale ? null : v.nom,
    denomination: morale ? v.denomination : null,
    dateNaissance: !morale && v.dateNaissance ? new Date(v.dateNaissance) : null,
    genre: morale ? null : v.genre,
    profession: morale ? null : v.profession,

    telephone: v.telephone ? normaliseTelephone(v.telephone) : null,
    telephone2: v.telephone2 ? normaliseTelephone(v.telephone2) : null,
    telephoneMobileMoney: v.telephoneMobileMoney
      ? normaliseTelephone(v.telephoneMobileMoney)
      : null,
    email: v.email,

    contactUrgenceNom: v.contactUrgenceNom,
    contactUrgenceLien: v.contactUrgenceLien,
    contactUrgenceTelephone: v.contactUrgenceTelephone
      ? normaliseTelephone(v.contactUrgenceTelephone)
      : null,

    categorieId: v.categorieId,
    villageOrigine: v.villageOrigine,
    quartier: v.quartier,
    commune: v.commune,
    prefecture: v.prefecture,
    notes: v.notes,

    accepteMessages: v.accepteMessages,
    accepteImage: v.accepteImage,
  }
}

function lire(donnees: FormData) {
  return schemaMembre.safeParse({
    type: donnees.get('type') ?? 'PHYSIQUE',
    numero: donnees.get('numero') ?? '',
    civilite: donnees.get('civilite') ?? '',
    prenom: donnees.get('prenom') ?? '',
    nom: donnees.get('nom') ?? '',
    denomination: donnees.get('denomination') ?? '',
    telephone: donnees.get('telephone') ?? '',
    telephone2: donnees.get('telephone2') ?? '',
    telephoneMobileMoney: donnees.get('telephoneMobileMoney') ?? '',
    email: donnees.get('email') ?? '',
    contactUrgenceNom: donnees.get('contactUrgenceNom') ?? '',
    contactUrgenceLien: donnees.get('contactUrgenceLien') ?? '',
    contactUrgenceTelephone: donnees.get('contactUrgenceTelephone') ?? '',
    categorieId: donnees.get('categorieId') ?? '',
    dateNaissance: donnees.get('dateNaissance') ?? '',
    genre: donnees.get('genre') ?? '',
    profession: donnees.get('profession') ?? '',
    villageOrigine: donnees.get('villageOrigine') ?? '',
    quartier: donnees.get('quartier') ?? '',
    commune: donnees.get('commune') ?? '',
    prefecture: donnees.get('prefecture') ?? '',
    notes: donnees.get('notes') ?? '',
    accepteMessages: donnees.get('accepteMessages') === 'on',
    accepteImage: donnees.get('accepteImage') === 'on',
  })
}


/**
 * Photo transmise par le formulaire.
 *
 * Trois issues, et la distinction compte : une **valeur** remplace la photo,
 * `null` l’efface, `undefined` laisse celle qui est en base — Prisma
 * ignore un champ `undefined`, en création comme en modification. Le formulaire
 * n’envoie donc l’image que lorsqu’on vient d’en choisir une, au lieu de la
 * renvoyer à chaque enregistrement de fiche.
 *
 * La validation est faite ici et pas seulement dans le navigateur : le champ
 * est un simple `input` caché, et rien n’empêche d’en poster autre chose.
 */
function lirePhoto(
  donnees: FormData,
  type: string,
): { photo: string | null | undefined } | { erreur: string } {
  // Une personne morale n’a pas de visage : changer de type efface la photo,
  // comme il efface déjà le prénom.
  if (type === 'MORALE') return { photo: null }

  const brute = String(donnees.get('photo') ?? '')
  if (brute) {
    if (!estPhotoValide(brute)) {
      return { erreur: 'Photo refusée. Choisissez une image JPEG, PNG ou WebP.' }
    }
    return { photo: brute }
  }

  return { photo: String(donnees.get('photoSupprimee') ?? '') === '1' ? null : undefined }
}

/**
 * Vérifie que la catégorie et le numéro de téléphone sont utilisables.
 * Renvoie un état d'erreur, ou `null` si tout va bien.
 */
async function conflits(
  associationId: string,
  v: z.infer<typeof schemaMembre>,
  exclureId?: string,
): Promise<EtatFormulaire> {
  if (v.categorieId) {
    const categorie = await db.categorieMembre.findFirst({
      where: { id: v.categorieId, associationId },
      select: { id: true },
    })
    if (!categorie) {
      return { erreur: 'Catégorie inconnue.', champs: { categorieId: 'Choisissez une catégorie.' } }
    }
  }

  const telephone = v.telephone ? normaliseTelephone(v.telephone) : null
  if (telephone) {
    const doublon = await db.membre.findFirst({
      where: {
        associationId,
        telephone,
        ...(exclureId ? { NOT: { id: exclureId } } : {}),
      },
      select: { numero: true, prenom: true, nom: true, denomination: true },
    })
    if (doublon) {
      const qui =
        doublon.denomination ??
        [doublon.prenom, doublon.nom].filter(Boolean).join(' ').trim() ??
        'un autre membre'
      return {
        erreur: `Ce numéro est déjà celui de ${qui} (${doublon.numero}).`,
        champs: { telephone: 'Numéro déjà utilisé.' },
      }
    }
  }

  return null
}

export async function creerMembre(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const { association, compte } = await exigerPermission(asso, 'membres.ecrire')

  const lu = lire(donnees)
  if (!lu.success) return erreursDeChamp(lu.error)

  const souci = await conflits(association.id, lu.data)
  if (souci) return souci

  const photo = lirePhoto(donnees, lu.data.type)
  if ('erreur' in photo) return { erreur: photo.erreur, champs: { photo: 'Image refusée.' } }

  /*
    Deux saisies simultanées peuvent viser le même numéro — deux membres du
    bureau qui inscrivent des adhérents le même soir d'assemblée. La
    contrainte d'unicité tranche ; on réessaie avec le numéro suivant plutôt
    que de renvoyer une erreur incompréhensible à quelqu'un qui n'a rien fait
    de faux.
  */
  let numero = lu.data.numero
  let cree: { id: string; numero: string } | null = null

  for (let essai = 0; essai < 5 && !cree; essai++) {
    try {
      cree = await db.membre.create({
        data: {
          associationId: association.id,
          numero,
          statut: 'EN_ATTENTE',
          consentementLe: new Date(),
          ...versDonnees(lu.data),
          photoUrl: photo.photo,
        },
        select: { id: true, numero: true },
      })
    } catch (erreur) {
      if (!estConflitDeNumero(erreur)) throw erreur
      numero = numeroSuivant(numero)
    }
  }

  if (!cree) {
    return {
      erreur: 'Numéro d’adhérent déjà pris. Choisissez-en un autre.',
      champs: { numero: 'Déjà utilisé.' },
    }
  }

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Création de membre',
    objetType: 'Membre',
    objetId: cree.id,
    changements: { numero: cree.numero, nom: lu.data.nom ?? lu.data.denomination },
  })

  rafraichir(asso)
  // Hors du `try` : `redirect()` signale la redirection en levant, et le
  // rattraper la transformerait en erreur de création.
  redirect(`/${asso}/membres/${cree.id}`)
}

/** Reconnaît la violation de l'unicité `(associationId, numero)`. */
function estConflitDeNumero(erreur: unknown): boolean {
  return (
    typeof erreur === 'object' &&
    erreur !== null &&
    'code' in erreur &&
    (erreur as { code: unknown }).code === 'P2002'
  )
}

export async function modifierMembre(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const membreId = String(donnees.get('membreId') ?? '')
  const { association, compte } = await exigerPermission(asso, 'membres.ecrire')

  const existant = await db.membre.findFirst({
    where: { id: membreId, associationId: association.id },
  })
  if (!existant) return { erreur: 'Membre introuvable.' }

  const lu = lire(donnees)
  if (!lu.success) return erreursDeChamp(lu.error)

  const souci = await conflits(association.id, lu.data, membreId)
  if (souci) return souci

  const photo = lirePhoto(donnees, lu.data.type)
  if ('erreur' in photo) return { erreur: photo.erreur, champs: { photo: 'Image refusée.' } }

  const nouvelles = { numero: lu.data.numero, ...versDonnees(lu.data) }

  try {
    await db.membre.update({
      where: { id: membreId },
      data: { ...nouvelles, photoUrl: photo.photo },
    })
  } catch (erreur) {
    if (estConflitDeNumero(erreur)) {
      return { erreur: 'Ce numéro est déjà attribué.', champs: { numero: 'Déjà utilisé.' } }
    }
    throw erreur
  }

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Modification de membre',
    objetType: 'Membre',
    objetId: membreId,
    changements: {
      ...difference(existant as unknown as Record<string, unknown>, nouvelles),
      /*
        La photo est tenue hors du comparateur : deux fois trente kilooctets
        de base64 par enregistrement rendraient le journal illisible autant
        que volumineux. On note le geste, pas l'image — et l'entrée
        n'apparaît que si quelqu'un a effectivement touché à la photo.
      */
      ...(photo.photo === undefined
        ? {}
        : {
            photo: {
              de: existant.photoUrl ? 'présente' : 'absente',
              vers: photo.photo ? 'présente' : 'absente',
            },
          }),
    },
  })

  rafraichir(asso, membreId)
  return { succes: 'Fiche enregistrée.' }
}

// ── Situation dans l'association ─────────────────────────────

const SORTIES = ['DEMISSIONNAIRE', 'RADIE', 'DECEDE'] as const

const schemaSituation = z.object({
  statut: z.enum(['EN_ATTENTE', 'A_JOUR', 'EN_RETARD', 'SUSPENDU', ...SORTIES]),
  motif: texte(200),
})

/**
 * Change la situation d'un membre : admission, suspension, sortie.
 *
 * Une sortie horodate `sortiLe`, ce qui retire le membre des appels de
 * cotisation, des convocations et du corps électoral — sans effacer ce
 * qu'il a versé. Une réintégration efface la date de sortie : on revient
 * dans une association, c'est même fréquent après régularisation.
 */
export async function changerSituation(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const membreId = String(donnees.get('membreId') ?? '')
  const { association, compte } = await exigerPermission(asso, 'membres.ecrire')

  const lu = schemaSituation.safeParse({
    statut: donnees.get('statut'),
    motif: donnees.get('motif') ?? '',
  })
  if (!lu.success) return erreursDeChamp(lu.error)

  const membre = await db.membre.findFirst({
    where: { id: membreId, associationId: association.id },
    select: { id: true, statut: true, sortiLe: true },
  })
  if (!membre) return { erreur: 'Membre introuvable.' }

  const sort = (SORTIES as readonly string[]).includes(lu.data.statut)

  await db.membre.update({
    where: { id: membreId },
    data: {
      statut: lu.data.statut,
      sortiLe: sort ? (membre.sortiLe ?? new Date()) : null,
      motifSortie: sort ? lu.data.motif : null,
    },
  })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Changement de situation',
    objetType: 'Membre',
    objetId: membreId,
    changements: { de: membre.statut, vers: lu.data.statut, motif: lu.data.motif },
  })

  rafraichir(asso, membreId)
  return { succes: sort ? 'Sortie enregistrée.' : 'Situation mise à jour.' }
}

/**
 * Supprime définitivement une fiche — et refuse dès qu'elle a une histoire.
 *
 * Un membre qui a versé de l'argent ou siégé en assemblée fait partie des
 * comptes : sa disparition rendrait le solde de caisse inexplicable. La
 * suppression ne sert donc qu'à réparer une saisie faite par erreur.
 */
export async function supprimerMembre(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const membreId = String(donnees.get('membreId') ?? '')
  const { association, compte } = await exigerPermission(asso, 'membres.supprimer')

  const membre = await db.membre.findFirst({
    where: { id: membreId, associationId: association.id },
    select: {
      id: true,
      numero: true,
      prenom: true,
      nom: true,
      denomination: true,
      _count: { select: { reglements: true, appels: true, amendes: true, presences: true } },
    },
  })
  if (!membre) return { erreur: 'Membre introuvable.' }

  const { reglements, appels, amendes, presences } = membre._count
  if (reglements > 0 || appels > 0 || amendes > 0 || presences > 0) {
    return {
      erreur:
        'Ce membre a des cotisations, des règlements ou des présences enregistrés : sa fiche ne peut plus être supprimée. Enregistrez une démission ou une radiation.',
    }
  }

  await db.membre.delete({ where: { id: membreId } })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Suppression de membre',
    objetType: 'Membre',
    objetId: membreId,
    changements: { numero: membre.numero, nom: membre.denomination ?? membre.nom },
  })

  rafraichir(asso)
  redirect(`/${asso}/membres`)
}

// ── Encaissement hors séance ─────────────────────────────────

const schemaEncaissement = z.object({
  montant: z.string().trim().min(1, 'Montant requis.'),
  moyen: z.enum(MOYENS),
  caisseId: z.string().min(1, 'Choisissez une caisse.'),
  reference: texte(80),
})

/**
 * Encaisse un versement reçu en dehors d'une réunion.
 *
 * Même imputation que la feuille de séance — de la dette la plus ancienne à
 * la plus récente — parce que c'est le même geste : quelqu'un règle son
 * ardoise, un mardi chez le trésorier plutôt qu'un dimanche en assemblée.
 */
export async function encaisserMembre(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const membreId = String(donnees.get('membreId') ?? '')
  const { association, compte } = await exigerPermission(asso, 'cotisations.ecrire')

  const lu = schemaEncaissement.safeParse({
    montant: donnees.get('montant'),
    moyen: donnees.get('moyen'),
    caisseId: donnees.get('caisseId'),
    reference: donnees.get('reference') ?? '',
  })
  if (!lu.success) return erreursDeChamp(lu.error)

  const montant = lireMontant(lu.data.montant, association.devise)
  if (montant === null || montant <= 0n) {
    return { erreur: 'Montant invalide.', champs: { montant: 'Saisissez un montant.' } }
  }

  const [membre, caisse] = await Promise.all([
    db.membre.findFirst({
      where: { id: membreId, associationId: association.id },
      select: { id: true, type: true, prenom: true, nom: true, denomination: true },
    }),
    db.caisse.findFirst({
      where: { id: lu.data.caisseId, associationId: association.id, archiveeLe: null },
      select: { id: true },
    }),
  ])
  if (!membre) return { erreur: 'Membre introuvable.' }
  if (!caisse) return { erreur: 'Caisse introuvable.' }

  const nom =
    membre.type === 'MORALE'
      ? (membre.denomination ?? 'Personne morale')
      : [membre.prenom, membre.nom].filter(Boolean).join(' ').trim() || 'Membre'

  const resultat = await imputer({
    associationId: association.id,
    devise: association.devise,
    membreId: membre.id,
    caisseId: caisse.id,
    montant,
    moyen: lu.data.moyen,
    reference: lu.data.reference,
    encaisseParId: compte.id,
    libelle: `Encaissement — ${nom}`,
  })

  if (!resultat.ok) {
    return {
      erreur: resultat.erreur,
      champs: resultat.champ ? { [resultat.champ]: 'Supérieur au dû.' } : undefined,
    }
  }

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Encaissement',
    objetType: 'Membre',
    objetId: membre.id,
    changements: { montant, moyen: lu.data.moyen, soldes: resultat.soldes },
  })

  rafraichir(asso, membreId)
  revalidatePath(`/${asso}/caisse`)

  return {
    succes:
      resultat.restantApres > 0n
        ? `${formatMontant(montant, association.devise)} encaissés. Reste ${formatMontant(resultat.restantApres, association.devise)}.`
        : `${formatMontant(montant, association.devise)} encaissés — ${nom} est à jour.`,
  }
}

/**
 * Lève une amende.
 *
 * « Levée » et non « supprimée » : en assemblée, une amende se lève sur
 * décision, après explication du membre. La trace de ce qu'on lui avait
 * infligé, et de qui l'a levée, reste — c'est ce qui rend la décision
 * opposable la fois suivante.
 */
export async function leverAmende(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const amendeId = String(donnees.get('amendeId') ?? '')
  const motif = String(donnees.get('motif') ?? '').trim()
  const { association, compte } = await exigerPermission(asso, 'cotisations.ecrire')

  const amende = await db.amende.findFirst({
    where: { id: amendeId, associationId: association.id },
    select: { id: true, membreId: true, statut: true, montant: true, regle: true, libelle: true },
  })
  if (!amende) return { erreur: 'Amende introuvable.' }
  if (amende.statut === 'LEVEE') return { erreur: 'Cette amende est déjà levée.' }

  // Une amende déjà payée ne se lève pas : il faudrait rembourser, ce qui
  // est une sortie de caisse, pas un trait de plume sur une ardoise.
  if (amende.regle > 0n) {
    return {
      erreur:
        'Cette amende a déjà été réglée en tout ou partie. Passez par un remboursement en caisse.',
    }
  }

  await db.amende.update({
    where: { id: amendeId },
    data: { statut: 'LEVEE', leveeLe: new Date(), motifLevee: motif === '' ? null : motif },
  })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: "Levée d'amende",
    objetType: 'Amende',
    objetId: amendeId,
    changements: { montant: amende.montant, libelle: amende.libelle, motif },
  })

  rafraichir(asso, amende.membreId)
  return { succes: 'Amende levée.' }
}
