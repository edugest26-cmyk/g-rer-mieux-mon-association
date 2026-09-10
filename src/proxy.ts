import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

/**
 * Proxy (ex-Middleware, renommé dans Next.js 16).
 *
 * Il ne fait qu'un contrôle *optimiste* : présence du cookie de session, pour
 * éviter d'afficher une coque d'application à un visiteur non connecté. La
 * véritable autorisation — session valide, appartenance à l'association,
 * permissions — est faite dans la DAL, au plus près des données.
 *
 * Il ne redirige délibérément pas un porteur de cookie hors de la page de
 * connexion : ne sachant pas si ce cookie est encore valide, il provoquerait
 * une boucle infinie avec la DAL dès qu'une session expire.
 */

const COOKIE_SESSION = 'germa_session'

/**
 * Pages accessibles sans cookie de session.
 *
 * Les trois écrans d'accès en font nécessairement partie : quelqu'un qui a
 * perdu son mot de passe n'a, par définition, pas de session — l'envoyer se
 * connecter pour pouvoir le réinitialiser serait un cercle fermé.
 *
 * `/reinitialiser` porte son jeton en paramètre d'URL ; le proxy ne regarde
 * que le chemin, et c'est l'action serveur qui juge de la validité.
 */
const PUBLIQUES = [
  '/',
  '/connexion',
  '/inscription',
  '/mot-de-passe-oublie',
  '/reinitialiser',
]

function estPublique(chemin: string): boolean {
  if (PUBLIQUES.includes(chemin)) return true
  // Pages ouvertes d'une association : adhésion en ligne, reçus partagés.
  return chemin.startsWith('/public/')
}

export function proxy(requete: NextRequest) {
  const { pathname } = requete.nextUrl

  if (estPublique(pathname)) return NextResponse.next()
  if (requete.cookies.get(COOKIE_SESSION)?.value) return NextResponse.next()

  const url = requete.nextUrl.clone()
  url.pathname = '/connexion'
  url.searchParams.set('suite', pathname)
  return NextResponse.redirect(url)
}

export const config = {
  /**
   * Exclut les assets et les routes internes : les faire transiter par le
   * proxy coûterait un aller-retour par image sans rien apporter.
   */
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
