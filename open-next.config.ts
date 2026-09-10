import { defineCloudflareConfig } from '@opennextjs/cloudflare'

/**
 * Adaptation de la construction Next.js pour Cloudflare Workers.
 *
 * Aucun surcharge pour l'instant : le cache incrémental et la file de
 * révalidation par défaut suffisent tant que l'application ne fait pas de
 * rendu statique régénéré. GERMA rend tout à la demande — chaque écran
 * dépend de l'association et du rôle de qui regarde.
 */
export default defineCloudflareConfig()
