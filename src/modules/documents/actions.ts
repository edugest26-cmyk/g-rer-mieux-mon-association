'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { journaliser } from '@core/audit'
import { exigerPermission } from '@core/auth/dal'
import { db } from '@core/db'
import { TYPES_DOCUMENT, VISIBILITES } from '@core/enums'
import { lireJour } from '@core/format'
import { erreursDeChamp, type EtatFormulaire } from '@core/formulaire'

/**
 * Les documents de l'association.
 *
 * Statuts, règlement intérieur, récépissé, procès-verbaux, contrats : ce que
 * l'association doit pouvoir retrouver le jour où l'administration, un
 * bailleur ou un successeur le demande.
 *
 * **Les fichiers ne sont pas hébergés ici.** Aucun stockage d'objets n'est
 * configuré, et prétendre le contraire ferait perdre des pièces. On
 * enregistre donc l'**emplacement** du document — un lien Drive, un partage,
 * une adresse — avec ce qui compte pour le retrouver : sa nature, à qui il
 * est ouvert, et la date à laquelle il expire.
 *
 * Cette dernière est la vraie valeur du module : un agrément périmé se
 * découvre d'ordinaire le jour où l'on en a besoin.
 */


function rafraichir(asso: string) {
  revalidatePath(`/${asso}/documents`)
  revalidatePath(`/${asso}/aujourdhui`)
}

const texte = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable()

// ── Dossiers ─────────────────────────────────────────────────

export async function creerDossier(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const nom = String(donnees.get('nom') ?? '').trim()
  const { association, compte } = await exigerPermission(asso, 'documents.ecrire')

  if (nom === '' || nom.length > 60) {
    return { erreur: 'Donnez un nom à ce dossier.', champs: { nom: 'Nom requis.' } }
  }

  const dernier = await db.dossierDocument.findFirst({
    where: { associationId: association.id },
    orderBy: { position: 'desc' },
    select: { position: true },
  })

  const dossier = await db.dossierDocument.create({
    data: {
      associationId: association.id,
      nom,
      position: (dernier?.position ?? 0) + 1,
    },
    select: { id: true, nom: true },
  })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Création de dossier',
    objetType: 'DossierDocument',
    objetId: dossier.id,
    changements: { nom: dossier.nom },
  })

  rafraichir(asso)
  return { succes: `Dossier « ${dossier.nom} » créé.` }
}

// ── Documents ────────────────────────────────────────────────

const schemaDocument = z.object({
  nom: z.string().trim().min(1, 'Donnez un nom à ce document.').max(120),
  type: z.enum(TYPES_DOCUMENT),
  fichierUrl: z
    .string()
    .trim()
    .min(1, 'Indiquez où se trouve le document.')
    .max(500)
    .refine(
      (v) => /^https?:\/\//i.test(v),
      'Le lien doit commencer par http:// ou https://.',
    ),
  dossierId: texte(40),
  visibilite: z.enum(VISIBILITES),
  description: texte(500),
  expireLe: texte(10),
})

export async function enregistrerDocument(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const { association, compte } = await exigerPermission(asso, 'documents.ecrire')

  const lu = schemaDocument.safeParse({
    nom: donnees.get('nom'),
    type: donnees.get('type'),
    fichierUrl: donnees.get('fichierUrl'),
    dossierId: donnees.get('dossierId') ?? '',
    visibilite: donnees.get('visibilite'),
    description: donnees.get('description') ?? '',
    expireLe: donnees.get('expireLe') ?? '',
  })
  if (!lu.success) return erreursDeChamp(lu.error)

  let expireLe: Date | null = null
  if (lu.data.expireLe) {
    expireLe = lireJour(lu.data.expireLe)
    if (!expireLe) return { erreur: 'Date invalide.', champs: { expireLe: 'Date invalide.' } }
  }

  if (lu.data.dossierId) {
    const dossier = await db.dossierDocument.findFirst({
      where: { id: lu.data.dossierId, associationId: association.id },
      select: { id: true },
    })
    if (!dossier) {
      return { erreur: 'Dossier inconnu.', champs: { dossierId: 'Choisissez un dossier.' } }
    }
  }

  const document = await db.document.create({
    data: {
      associationId: association.id,
      dossierId: lu.data.dossierId,
      nom: lu.data.nom,
      description: lu.data.description,
      type: lu.data.type,
      fichierUrl: lu.data.fichierUrl,
      visibilite: lu.data.visibilite,
      expireLe,
      deposeParId: compte.id,
    },
    select: { id: true, nom: true },
  })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: 'Dépôt de document',
    objetType: 'Document',
    objetId: document.id,
    changements: { nom: document.nom, type: lu.data.type, visibilite: lu.data.visibilite },
  })

  rafraichir(asso)
  return { succes: `« ${document.nom} » enregistré.` }
}

/**
 * Archive un document, ou le remet en service.
 *
 * On n'efface pas : un procès-verbal retiré du dossier reste la trace d'une
 * décision, et une association qui change de bureau doit pouvoir remonter
 * dans le temps.
 */
export async function archiverDocument(
  _precedent: EtatFormulaire,
  donnees: FormData,
): Promise<EtatFormulaire> {
  const asso = String(donnees.get('asso') ?? '')
  const documentId = String(donnees.get('documentId') ?? '')
  const { association, compte } = await exigerPermission(asso, 'documents.supprimer')

  const document = await db.document.findFirst({
    where: { id: documentId, associationId: association.id },
    select: { id: true, nom: true, archiveLe: true },
  })
  if (!document) return { erreur: 'Document introuvable.' }

  await db.document.update({
    where: { id: documentId },
    data: { archiveLe: document.archiveLe ? null : new Date() },
  })

  await journaliser({
    associationId: association.id,
    compteId: compte.id,
    action: document.archiveLe ? 'Désarchivage de document' : 'Archivage de document',
    objetType: 'Document',
    objetId: documentId,
    changements: { nom: document.nom },
  })

  rafraichir(asso)
  return { succes: document.archiveLe ? 'Document remis en service.' : 'Document archivé.' }
}
