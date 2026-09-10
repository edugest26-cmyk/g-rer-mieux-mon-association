import 'server-only'

import { createHash, randomBytes } from 'node:crypto'

import { cookies } from 'next/headers'

import { db } from '@core/db'

export const COOKIE_SESSION = 'germa_session'
/** Mémorise la dernière association ouverte, pour y revenir à la connexion. */
export const COOKIE_ASSOCIATION = 'germa_asso'

const DUREE_JOURS = 30

/**
 * Les sessions sont opaques et stockées en base : le cookie ne porte qu'un
 * secret aléatoire, dont seul le SHA-256 est conservé côté serveur. Une
 * fuite de la base ne permet donc pas de rejouer une session, et une session
 * se révoque immédiatement — ce qu'un jeton autoporteur ne permet pas.
 */
function hacher(jeton: string): string {
  return createHash('sha256').update(jeton).digest('hex')
}

export type CompteConnecte = {
  id: string
  prenom: string
  nom: string
  telephone: string | null
  email: string | null
  photoUrl: string | null
  estSuperAdmin: boolean
}

export async function ouvrirSession(
  compteId: string,
  meta: { adresseIp?: string | null; navigateur?: string | null } = {},
): Promise<void> {
  const jeton = randomBytes(32).toString('base64url')
  const expireLe = new Date(Date.now() + DUREE_JOURS * 24 * 60 * 60 * 1000)

  await db.session.create({
    data: {
      compteId,
      jetonHash: hacher(jeton),
      expireLe,
      adresseIp: meta.adresseIp ?? null,
      navigateur: meta.navigateur ?? null,
    },
  })

  const boite = await cookies()
  boite.set(COOKIE_SESSION, jeton, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires: expireLe,
  })
}

/**
 * Relit la session courante. Renvoie `null` si le cookie est absent,
 * inconnu, révoqué, expiré, ou si le compte a été désactivé.
 */
export async function lireSession(): Promise<{ sessionId: string; compte: CompteConnecte } | null> {
  const boite = await cookies()
  const jeton = boite.get(COOKIE_SESSION)?.value
  if (!jeton) return null

  const session = await db.session.findUnique({
    where: { jetonHash: hacher(jeton) },
    select: {
      id: true,
      expireLe: true,
      revoqueeLe: true,
      compte: {
        select: {
          id: true,
          prenom: true,
          nom: true,
          telephone: true,
          email: true,
          photoUrl: true,
          estSuperAdmin: true,
          desactiveLe: true,
        },
      },
    },
  })

  if (!session) return null
  if (session.revoqueeLe) return null
  if (session.expireLe.getTime() < Date.now()) return null
  if (session.compte.desactiveLe) return null

  // On recompose explicitement l'objet exposé plutôt que de propager la
  // ligne : seuls ces champs doivent circuler jusqu'aux composants.
  return {
    sessionId: session.id,
    compte: {
      id: session.compte.id,
      prenom: session.compte.prenom,
      nom: session.compte.nom,
      telephone: session.compte.telephone,
      email: session.compte.email,
      photoUrl: session.compte.photoUrl,
      estSuperAdmin: session.compte.estSuperAdmin,
    },
  }
}

export async function fermerSession(): Promise<void> {
  const boite = await cookies()
  const jeton = boite.get(COOKIE_SESSION)?.value

  if (jeton) {
    // `updateMany` plutôt que `update` : ne lève pas si le jeton est inconnu.
    await db.session.updateMany({
      where: { jetonHash: hacher(jeton), revoqueeLe: null },
      data: { revoqueeLe: new Date() },
    })
  }

  boite.delete(COOKIE_SESSION)
}

export async function memoriserAssociation(slug: string): Promise<void> {
  const boite = await cookies()
  boite.set(COOKIE_ASSOCIATION, slug, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  })
}
