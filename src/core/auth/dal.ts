import 'server-only'

import { cache } from 'react'

import { forbidden, notFound, redirect } from 'next/navigation'

import { db } from '@core/db'
import type { Devise } from '@core/format'
import { lirePacks } from '@core/packs'
import { type Permission, resoudrePermissions } from '@core/permissions'

import { lireSession, type CompteConnecte } from './session'

/**
 * Couche d'accès aux données.
 *
 * Toute lecture ou écriture rattachée à une association passe par
 * `exigerAssociation()` : c'est le seul endroit où l'on vérifie que le
 * compte connecté y appartient. Les requêtes Prisma qui suivent filtrent
 * ensuite systématiquement sur `associationId`.
 *
 * Les fonctions sont mémoïsées par `cache()` : un rendu qui appelle
 * `exigerAssociation()` depuis la page et depuis trois composants ne
 * déclenche qu'une seule requête.
 */

export const session = cache(async () => lireSession())

/** Exige une session valide, sinon renvoie vers la connexion. */
export const exigerCompte = cache(async (): Promise<CompteConnecte> => {
  const s = await session()
  if (!s) redirect('/connexion')
  return s.compte
})

/** Associations auxquelles le compte connecté appartient encore. */
export const mesAssociations = cache(async () => {
  const s = await session()
  if (!s) return []

  const adhesions = await db.adhesion.findMany({
    where: { compteId: s.compte.id, sortiLe: null },
    select: {
      role: true,
      parDefaut: true,
      association: {
        select: { id: true, slug: true, nom: true, nature: true, logoUrl: true, archiveeLe: true },
      },
    },
    orderBy: [{ parDefaut: 'desc' }, { entreLe: 'asc' }],
  })

  return adhesions
    .filter((a) => !a.association.archiveeLe)
    .map((a) => ({ ...a.association, role: a.role }))
})

export type ContexteAssociation = {
  association: {
    id: string
    slug: string
    nom: string
    nature: string
    logoUrl: string | null
    devise: Devise
    niveauComptable: string
    exerciceMoisDebut: number
    exerciceJourDebut: number
  }
  adhesion: { id: string; role: string }
  compte: CompteConnecte
  permissions: Set<Permission>
  peut: (permission: Permission) => boolean
  packs: Set<string>
  aPack: (cle: string) => boolean
}

/**
 * Vérifie que le compte connecté a accès à l'association `slug` et renvoie
 * le contexte complet.
 *
 * Une association inconnue et une association à laquelle on n'appartient pas
 * donnent toutes deux un 404 : répondre 403 sur la seconde révélerait son
 * existence à quelqu'un qui n'a rien à y faire.
 */
export const exigerAssociation = cache(async (slug: string): Promise<ContexteAssociation> => {
  const s = await session()
  if (!s) redirect('/connexion')

  const adhesion = await db.adhesion.findFirst({
    where: {
      compteId: s.compte.id,
      sortiLe: null,
      association: { slug, archiveeLe: null },
    },
    select: {
      id: true,
      role: true,
      permissions: true,
      association: {
        select: {
          id: true,
          slug: true,
          nom: true,
          nature: true,
          logoUrl: true,
          devise: true,
          deviseDecimales: true,
          niveauComptable: true,
          exerciceMoisDebut: true,
          exerciceJourDebut: true,
          packs: true,
        },
      },
    },
  })

  if (!adhesion) notFound()

  const permissions = resoudrePermissions(adhesion.role, adhesion.permissions)
  const packs = lirePacks(adhesion.association.packs)

  return {
    association: {
      id: adhesion.association.id,
      slug: adhesion.association.slug,
      nom: adhesion.association.nom,
      nature: adhesion.association.nature,
      logoUrl: adhesion.association.logoUrl,
      devise: {
        code: adhesion.association.devise,
        decimales: adhesion.association.deviseDecimales,
      },
      niveauComptable: adhesion.association.niveauComptable,
      exerciceMoisDebut: adhesion.association.exerciceMoisDebut,
      exerciceJourDebut: adhesion.association.exerciceJourDebut,
    },
    adhesion: { id: adhesion.id, role: adhesion.role },
    compte: s.compte,
    permissions,
    peut: (permission: Permission) => permissions.has(permission),
    packs,
    aPack: (cle: string) => packs.has(cle),
  }
})

/**
 * Module dont relève chaque famille de permissions.
 *
 * Demander `tontine.ecrire`, c'est nécessairement travailler dans le pack
 * tontine : le contrôle du pack se fait donc ici, sans le répéter sur chaque
 * page. Sans cela, désactiver un pack masquerait son entrée de menu tout en
 * laissant ses écrans accessibles par leur adresse — un trompe-l'œil.
 */
const PACK_PAR_PREFIXE: Record<string, string> = {
  entraide: 'entraide',
  tontine: 'tontine',
}

/**
 * Variante d'`exigerAssociation()` qui exige en plus une permission précise.
 * À appeler en tête de chaque Server Action qui écrit, et de chaque page
 * réservée.
 */
export async function exigerPermission(
  slug: string,
  permission: Permission,
): Promise<ContexteAssociation> {
  const contexte = await exigerAssociation(slug)

  const pack = PACK_PAR_PREFIXE[permission.split('.')[0] ?? '']
  if (pack && !contexte.aPack(pack)) notFound()

  if (!contexte.peut(permission)) forbidden()

  return contexte
}
