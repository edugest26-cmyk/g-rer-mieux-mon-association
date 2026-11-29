/**
 * Lance wrangler en écartant toute clé d'API Cloudflare présente dans
 * l'environnement.
 *
 * Sur le poste de développement, une variable Windows CLOUDFLARE_API_TOKEN
 * sert à un autre projet et donne accès à un autre compte Cloudflare.
 * Wrangler la ferait passer avant la connexion `wrangler login` du compte
 * GERMA, et chaque commande échouerait en 403 — ou, pire, viserait le mauvais
 * compte. On la retire donc de l'environnement de ce seul processus : wrangler
 * utilise alors la connexion `wrangler login`, et `account_id`
 * (wrangler.jsonc) fixe le compte.
 *
 * Usage : npm run wrangler -- <commande>, par exemple
 *   npm run wrangler -- whoami
 *   npm run wrangler -- tail
 */
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

// Le paquet n'exporte pas son exécutable : on le prend dans node_modules.
const racine = join(dirname(fileURLToPath(import.meta.url)), '..')
const wrangler = join(racine, 'node_modules', 'wrangler', 'bin', 'wrangler.js')

const env = Object.fromEntries(
  Object.entries(process.env).filter(([cle]) => cle.toUpperCase() !== 'CLOUDFLARE_API_TOKEN'),
)

const { status } = spawnSync(
  process.execPath,
  [wrangler, ...process.argv.slice(2)],
  { stdio: 'inherit', env },
)
process.exit(status ?? 1)
