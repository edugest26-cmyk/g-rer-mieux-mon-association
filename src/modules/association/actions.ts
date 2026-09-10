'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { difference, journaliser } from '@core/audit'
import { exigerPermission } from '@core/auth/dal'
import { db } from '@core/db'
import { NATURES } from '@core/enums'
import { lireJour, normaliseTelephone } from '@core/format'
import { erreursDeChamp, type EtatFormulaire } from '@core/formulaire'
import { ecrirePacks, lirePacks, packParCle } from '@core/packs'

/**
 * Les réglages de l'association.
 *
 * Deux natures de réglages, aux conséquences très différentes :
 *
 * · Ceux qui **décrivent** — nom, adresse, numéro de récépissé — se
 *   corrigent librement.
 *
 * · Ceux qui **réinterprètent l'existant** — la devise au premier chef — ne
 *   se touchent plus dès qu'il y a des écritures. Les montants sont stockés
 *   en unité mineure : passer de 0 à 2 décimales transformerait
 *   silencieusement 50 000 GNF en 500,00 €. On refuse plutôt que de laisser
 *   faire.
 */

function rafraichir(asso: string) {
  revalidatePath(`/${asso}`, 'layout')
}

const texte = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable()

// ── Identité ─────────────────────────────────────────────────

const schemaAssociation = z.object({
  nom: z.string().trim().min(1, 'Le nom est requis.').max(140),
  denomination: texte(180),
  nature: z.enum(NATURES),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(160)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .refine((v) => v === null || z.email().safeParse(v).success, 'Adresse e-mail invalide.'),
  telephone: texte(30),
  telephone2: texte(30),
  siteWeb: texte(200),
  adresse: texte(160),
  quartier: texte(80),
  commune: texte(80),
  prefecture: texte(80),
  region: texte(80),
  numeroRecepisse: texte(60),
  dateRecepisse: texte(10),
  numeroAgrement: texte(60),
  nif: texte(40),
})

export async function modifierAssociation(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const { association, compte } = await exigerPermission(asso, 'association.parametres')

  const lu = schemaAssociation.safeParse({
    nom: donnees.get('nom'),
    denomination: donnees.get('denomination') ?? '',
    nature: donnees.get('nature'),
    email: donnees.get('email') ?? '',
    telephone: donnees.get('telephone') ?? '',
    telephone2: donnees.get('telephone2') ?? '',
    siteWeb: donnees.get('siteWeb') ?? '',
    adresse: donnees.get('adresse') ?? '',
    quartier: donnees.get('quartier') ?? '',
    commune: donnees.get('commune') ?? '',
    prefecture: donnees.get('prefecture') ?? '',
    region: donnees.get('region') ?? '',
    numeroRecepisse: donnees.get('numeroRecepisse') ?? '',
    dateRecepisse: donnees.get('dateRecepisse') ?? '',
    numeroAgrement: donnees.get('numeroAgrement') ?? '',
    nif: donnees.get('nif') ?? '',
  })
  if (!lu.success) return erreursDeChamp(lu.error)

  let dateRecepisse: Date | null = null
  if (lu.data.dateRecepisse) {
    dateRecepisse = lireJour(lu.data.dateRecepisse)
    if (!dateRecepisse) {
      return { erreur: 'Date invalide.', champs: { dateRecepisse: 'Date invalide.' } }
    }
  }

  const avant = await db.association.findUniqueOrThrow({
    where: { id: association.id },
  })

  const nouvelles = {
    nom: lu.data.nom,
    denomination: lu.data.denomination,
    nature: lu.data.nature,
    email: lu.data.email,
    telephone: lu.data.telephone ? normaliseTelephone(lu.data.telephone) : null,
    telephone2: lu.data.telephone2 ? normaliseTelephone(lu.data.telephone2) : null,
    siteWeb: lu.data.siteWeb,
    adresse: lu.data.adresse,
    quartier: lu.data.quartier,
    commune: lu.data.commune,
    prefecture: lu.data.prefecture,
    region: lu.data.region,
    numeroRecepisse: lu.data.numeroRecepisse,
    dateRecepisse,
    numeroAgrement: lu.data.numeroAgrement,
    nif: lu.data.nif,
  }

  await db.association.update({ where: { id: association.id }, data: nouvelles })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Modification des réglages',
    objetType: 'Association',
    objetId: association.id,
    changements: difference(avant as unknown as Record<string, unknown>, nouvelles),
  })

  rafraichir(asso)
  return { succes: 'Réglages enregistrés.' }
}

// ── Packs métier ─────────────────────────────────────────────

/**
 * Active ou désactive un pack.
 *
 * Désactiver ne détruit rien : les données du pack restent en base, et le
 * réactiver les retrouve intactes. Ce qui disparaît, c'est l'entrée de menu
 * **et l'accès aux écrans** — la couche d'accès aux données refuse les
 * permissions du pack, sinon désactiver serait un trompe-l'œil laissant les
 * adresses ouvertes.
 */
export async function basculerPack(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const cle = String(donnees.get('pack') ?? '')
  const { association, compte } = await exigerPermission(asso, 'association.parametres')

  const pack = packParCle(cle)
  if (!pack) return { erreur: 'Module inconnu.' }

  const actuel = await db.association.findUniqueOrThrow({
    where: { id: association.id },
    select: { packs: true },
  })

  const actifs = lirePacks(actuel.packs)
  const etaitActif = actifs.has(cle)
  if (etaitActif) actifs.delete(cle)
  else actifs.add(cle)

  await db.association.update({
    where: { id: association.id },
    data: { packs: ecrirePacks(actifs) },
  })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: etaitActif ? 'Désactivation d’un module' : 'Activation d’un module',
    objetType: 'Association',
    objetId: association.id,
    changements: { module: pack.nom },
  })

  rafraichir(asso)
  return {
    succes: etaitActif
      ? `${pack.nom} désactivé. Les données sont conservées : le réactiver les retrouve.`
      : `${pack.nom} activé.`,
  }
}

// ── Comptabilité ─────────────────────────────────────────────

/**
 * Passe du livre de caisse au SYSCOHADA, ou l'inverse.
 *
 * Le passage n'efface rien : les mouvements restent saisis de la même façon,
 * la comptabilité en partie double s'y superpose. On peut donc commencer
 * simple et se mettre en conformité le jour où un bailleur l'exige.
 */
export async function changerNiveauComptable(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const niveau = String(donnees.get('niveauComptable') ?? '')
  const { association, compte } = await exigerPermission(asso, 'association.parametres')

  if (niveau !== 'CAISSE' && niveau !== 'SYSCOHADA') {
    return { erreur: 'Niveau comptable inconnu.' }
  }

  await db.association.update({
    where: { id: association.id },
    data: { niveauComptable: niveau },
  })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Changement de niveau comptable',
    objetType: 'Association',
    objetId: association.id,
    changements: { de: association.niveauComptable, vers: niveau },
  })

  rafraichir(asso)
  return {
    succes:
      niveau === 'SYSCOHADA'
        ? 'Comptabilité SYSCOHADA activée. Les saisies existantes sont conservées.'
        : 'Livre de caisse simple rétabli.',
  }
}

// ── Devise ───────────────────────────────────────────────────

const DEVISES: Record<string, number> = { GNF: 0, XOF: 0, EUR: 2, USD: 2 }

/**
 * Change la devise — et refuse dès qu'il existe des écritures.
 *
 * Les montants sont stockés en unité mineure : `50000` vaut 50 000 GNF, mais
 * 500,00 € une fois passé à deux décimales. Changer la devise après coup
 * réinterpréterait toute la comptabilité sans rien recalculer, et personne ne
 * s'en apercevrait avant de comparer avec le cahier.
 */
export async function changerDevise(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const code = String(donnees.get('devise') ?? '').toUpperCase()
  const { association, compte } = await exigerPermission(asso, 'association.parametres')

  const decimales = DEVISES[code]
  if (decimales === undefined) return { erreur: 'Devise non prise en charge.' }
  if (code === association.devise.code) return { succes: 'C’est déjà la devise en usage.' }

  const ecritures = await db.mouvementCaisse.count({ where: { associationId: association.id } })
  const appels = await db.appelCotisation.count({ where: { associationId: association.id } })

  if (ecritures > 0 || appels > 0) {
    return {
      erreur:
        'Impossible : des montants sont déjà enregistrés. Les changer de devise les réinterpréterait sans les convertir. Créez une nouvelle association si vous devez tenir des comptes dans une autre monnaie.',
    }
  }

  await db.association.update({
    where: { id: association.id },
    data: { devise: code, deviseDecimales: decimales },
  })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Changement de devise',
    objetType: 'Association',
    objetId: association.id,
    changements: { de: association.devise.code, vers: code },
  })

  rafraichir(asso)
  return { succes: `Devise passée en ${code}.` }
}

// ── Catégories de membres ────────────────────────────────────

const schemaCategorie = z.object({
  nom: z.string().trim().min(1, 'Donnez un nom à cette catégorie.').max(60),
  code: z
    .string()
    .trim()
    .min(1, 'Un code court est requis.')
    .max(20)
    .transform((v) => v.toUpperCase().replace(/[^A-Z0-9_]/g, '_')),
  description: texte(200),
  droitDeVote: z.coerce.boolean(),
  exemptCotisation: z.coerce.boolean(),
})

export async function creerCategorie(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const { association, compte } = await exigerPermission(asso, 'association.parametres')

  const lu = schemaCategorie.safeParse({
    nom: donnees.get('nom'),
    code: donnees.get('code'),
    description: donnees.get('description') ?? '',
    droitDeVote: donnees.get('droitDeVote') === 'on',
    exemptCotisation: donnees.get('exemptCotisation') === 'on',
  })
  if (!lu.success) return erreursDeChamp(lu.error)

  const dernier = await db.categorieMembre.findFirst({
    where: { associationId: association.id },
    orderBy: { position: 'desc' },
    select: { position: true },
  })

  try {
    const categorie = await db.categorieMembre.create({
      data: {
        associationId: association.id,
        nom: lu.data.nom,
        code: lu.data.code,
        description: lu.data.description,
        droitDeVote: lu.data.droitDeVote,
        exemptCotisation: lu.data.exemptCotisation,
        position: (dernier?.position ?? 0) + 1,
      },
      select: { id: true, nom: true },
    })

    await journaliser({
      associationId: association.id,
      compteId: compte.id,
      action: 'Création de catégorie',
      objetType: 'CategorieMembre',
      objetId: categorie.id,
      changements: {
        nom: categorie.nom,
        droitDeVote: lu.data.droitDeVote,
        exemptCotisation: lu.data.exemptCotisation,
      },
    })

    rafraichir(asso)
    return { succes: `Catégorie « ${categorie.nom} » créée.` }
  } catch {
    return { erreur: 'Ce code est déjà utilisé.', champs: { code: 'Code déjà pris.' } }
  }
}

/**
 * Archive une catégorie, ou la remet en service.
 *
 * On ne supprime pas : des membres y sont rattachés, et des barèmes la
 * visent. L'archivage la retire des choix sans casser ce qui existe.
 */
export async function archiverCategorie(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const categorieId = String(donnees.get('categorieId') ?? '')
  const { association, compte } = await exigerPermission(asso, 'association.parametres')

  const categorie = await db.categorieMembre.findFirst({
    where: { id: categorieId, associationId: association.id },
    select: { id: true, nom: true, archiveeLe: true, _count: { select: { membres: true } } },
  })
  if (!categorie) return { erreur: 'Catégorie introuvable.' }

  if (!categorie.archiveeLe && categorie._count.membres > 0) {
    return {
      erreur: `${categorie._count.membres} membre${categorie._count.membres > 1 ? 's sont rattachés' : ' est rattaché'} à cette catégorie. Changez-les de catégorie avant de l’archiver.`,
    }
  }

  await db.categorieMembre.update({
    where: { id: categorieId },
    data: { archiveeLe: categorie.archiveeLe ? null : new Date() },
  })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: categorie.archiveeLe ? 'Remise en service de catégorie' : 'Archivage de catégorie',
    objetType: 'CategorieMembre',
    objetId: categorieId,
    changements: { nom: categorie.nom },
  })

  rafraichir(asso)
  return { succes: categorie.archiveeLe ? 'Catégorie remise en service.' : 'Catégorie archivée.' }
}
