import 'server-only'

import { PrismaPg } from '@prisma/adapter-pg'

import { PrismaClient } from '@/generated/prisma-workerd/client'

/**
 * Client Prisma partagé.
 *
 * Depuis Prisma 7 la connexion passe obligatoirement par un *driver adapter*.
 *
 * **Création paresseuse.** Le client n'est construit qu'au premier accès, à
 * l'intérieur d'une requête. Sur Cloudflare Workers, le code de portée
 * globale s'exécute à l'instanciation de l'isolat, avant que l'environnement
 * ne soit rattaché : y lire la configuration et ouvrir une connexion
 * échouerait, et l'erreur ne se voit qu'au déploiement, pas à la
 * construction. Le proxy en bas de fichier garde la même écriture —
 * `db.membre.findMany()` — sans que chaque appelant ait à s'en soucier.
 *
 * **Deux façons d'atteindre PostgreSQL.**
 *
 * En local, `DATABASE_URL` suffit : un processus Node garde son pool entre
 * deux requêtes.
 *
 * Sur Workers, non — un isolat ne conserve rien de garanti, et chaque
 * invocation ouvrirait sa propre connexion jusqu'à épuiser le quota de la
 * base en quelques secondes de trafic. **Hyperdrive** tient ce pool côté
 * Cloudflare et expose une chaîne de connexion locale à l'isolat. C'est
 * aussi le seul chemin réseau vers PostgreSQL que Cloudflare documente
 * depuis un Worker.
 */
function chaineDeConnexion(): string {
  const parHyperdrive = viaHyperdrive()
  if (parHyperdrive) return parHyperdrive

  const url = process.env.DATABASE_URL
  if (url) return url

  throw new Error(
    "Aucune connexion à la base. En local, copiez .env.example vers .env ; " +
      'sur Cloudflare, liez Hyperdrive (voir wrangler.jsonc) ou définissez ' +
      'DATABASE_URL comme secret.',
  )
}

/**
 * Chaîne fournie par Hyperdrive, si le Worker en a une.
 *
 * L'import est dynamique et l'échec silencieux : hors de Cloudflare — en
 * `next dev`, dans les scripts, pendant la construction — il n'y a pas de
 * contexte à lire, et ce n'est pas une anomalie.
 */
function viaHyperdrive(): string | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getCloudflareContext } = require('@opennextjs/cloudflare') as {
      getCloudflareContext: (o?: { async: false }) => {
        env?: Record<string, { connectionString?: string } | undefined>
      }
    }
    return getCloudflareContext().env?.HYPERDRIVE?.connectionString ?? null
  } catch {
    return null
  }
}

const globalPourPrisma = globalThis as unknown as { prisma?: PrismaClient }

/**
 * Vrai à l'intérieur d'un Worker Cloudflare.
 *
 * Le runtime s'y annonce par cet identifiant fixe ; c'est le contrôle que
 * Cloudflare recommande, et il ne dépend d'aucune variable d'environnement
 * qu'on pourrait oublier de définir.
 */
function surWorkers(): boolean {
  return typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers'
}

function creer(): PrismaClient {
  /*
    Une seule connexion par isolat sur Workers.

    Le pooling se fait déjà en amont, dans Hyperdrive : ouvrir plusieurs
    sockets depuis l'isolat n'apporte rien et provoque des erreurs qui ne
    ressemblent à rien — « portal "" does not exist », « connection
    terminated unexpectedly » — quand plusieurs requêtes lancées en parallèle
    s'entrelacent sur le même canal. Avec une connexion, le pilote les met en
    file au lieu de les mélanger.

    Ailleurs, on laisse le pilote décider : un processus Node de longue durée
    profite d'un vrai pool local.
  */
  const config = surWorkers()
    ? { connectionString: chaineDeConnexion(), max: 1 }
    : { connectionString: chaineDeConnexion() }

  return new PrismaClient({
    adapter: new PrismaPg(config),
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  })
}

function client(): PrismaClient {
  /*
    Sur Workers, **un client par requête**.

    Un isolat sert plusieurs requêtes, et il serait tentant de garder le
    client entre elles. C'est interdit : le client détient une socket
    PostgreSQL ouverte, et le runtime refuse qu'un objet d'entrée-sortie créé
    pendant une requête serve à une autre. Le symptôme est déroutant — une
    requête sur deux se bloque et meurt sur « code had hung », sans erreur
    parlante.

    Rouvrir à chaque fois ne coûte pas cher parce que Hyperdrive tient le
    pool de connexions à l'extérieur de l'isolat : c'est précisément le
    problème qu'il résout.
  */
  if (surWorkers()) return creer()

  // Ailleurs — `next dev`, scripts — le processus vit longtemps : sans cache,
  // chaque rechargement de module ouvrirait un pool de plus.
  const existant = globalPourPrisma.prisma
  if (existant) return existant

  const nouveau = creer()
  globalPourPrisma.prisma = nouveau
  return nouveau
}

export const db = new Proxy({} as PrismaClient, {
  get(_cible, propriete) {
    const reel = client()
    const valeur = Reflect.get(reel, propriete) as unknown
    // Les méthodes doivent rester liées au client réel : détachées, leur
    // `this` serait le proxy et `$transaction` échouerait.
    return typeof valeur === 'function' ? valeur.bind(reel) : valeur
  },
})
