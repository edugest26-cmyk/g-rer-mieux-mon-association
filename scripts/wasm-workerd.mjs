/**
 * Complète le client Prisma destiné à Cloudflare Workers.
 *
 * Le générateur `runtime = "workerd"` émet du code qui importe deux fichiers
 * voisins :
 *
 *     import("./query_compiler_fast_bg.js")
 *     import("./query_compiler_fast_bg.wasm?module")
 *
 * …mais il ne les dépose pas. Le paquet `@prisma/client` ne livre d'ailleurs
 * pas le `.wasm` : il n'existe qu'encodé en base64 dans un module JavaScript,
 * forme que Workers refuse — le runtime interdit de compiler du WebAssembly
 * à l'exécution, il faut un vrai module importé.
 *
 * Ce script décode donc le base64 en un `.wasm` et copie la glue JavaScript,
 * pour le seul moteur utilisé ici : PostgreSQL.
 *
 * Il tourne après chaque `prisma generate` (voir `postinstall`), sans quoi la
 * première installation venue effacerait ces fichiers et le déploiement
 * échouerait à l'exécution — pas à la construction, ce qui est pire.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const racine = join(dirname(fileURLToPath(import.meta.url)), '..')
const source = join(racine, 'node_modules', '@prisma', 'client', 'runtime')
const destination = join(racine, 'src', 'generated', 'prisma-workerd')

const MOTEUR = 'postgresql'
const BASE = 'query_compiler_fast_bg'

if (!existsSync(destination)) {
  console.error(
    `Client workerd absent (${destination}). Lancez d'abord « prisma generate ».`,
  )
  process.exit(1)
}

const glue = join(source, `${BASE}.${MOTEUR}.mjs`)
const base64 = join(source, `${BASE}.${MOTEUR}.wasm-base64.mjs`)

for (const fichier of [glue, base64]) {
  if (!existsSync(fichier)) {
    console.error(`Introuvable : ${fichier}`)
    process.exit(1)
  }
}

mkdirSync(destination, { recursive: true })
copyFileSync(glue, join(destination, `${BASE}.js`))

const contenu = readFileSync(base64, 'utf8')
const trouve = /const wasm = "([^"]+)"/.exec(contenu)
if (!trouve) {
  console.error(`Chaîne base64 introuvable dans ${base64}.`)
  process.exit(1)
}

const octets = Buffer.from(trouve[1], 'base64')

// En-tête d'un module WebAssembly : \0asm suivi de la version 1.
if (octets.subarray(0, 8).toString('hex') !== '0061736d01000000') {
  console.error('Le contenu décodé n’est pas un module WebAssembly valide.')
  process.exit(1)
}

writeFileSync(join(destination, `${BASE}.wasm`), octets)

console.log(
  `Client workerd complété : ${BASE}.js et ${BASE}.wasm (${(octets.length / 1048576).toFixed(2)} Mo).`,
)
