import path from 'node:path'

import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  experimental: {
    // Active `forbidden()` / `unauthorized()` et les pages 403/401 associées.
    // Sans ce drapeau, un refus de permission ne peut être signalé qu'en 404,
    // ce qui rend le RBAC illisible pour l'utilisateur comme pour le support.
    authInterrupts: true,
  },
  turbopack: {
    // Ancre la racine au projet : un package-lock.json présent plus haut dans
    // l'arborescence utilisateur ferait autrement remonter Turbopack trop loin.
    root: path.resolve(import.meta.dirname),
  },
  // Vérifie les `href` à la compilation. Les littéraux gabarits construits
  // à partir du slug (`/${org}/adherents`) sont validés tels quels ; seules
  // les chaînes non littérales demandent un cast `as Route`.
  typedRoutes: true,
  // Le client Prisma pour Workers charge son moteur WebAssembly par un chemin
  // que Turbopack ne sait pas borner : il trace alors le projet entier (~61 000
  // fichiers), et l'adaptateur Cloudflare embarque chaque .wasm rencontré —
  // outillage Prisma, PostgreSQL embarqué de `prisma dev`… —
  // soit 52 Mo inutiles, au-delà de la taille maximale d'un Worker (3 Mo en
  // gratuit, 10 Mo en payant). Aucun de ces paquets ne sert à l'exécution.
  outputFileTracingExcludes: {
    '/**': [
      './node_modules/prisma/**',
      './node_modules/@prisma/dev/**',
      './node_modules/@prisma/studio-core/**',
      './node_modules/@electric-sql/**',
      './node_modules/blake3-wasm/**',
    ],
  },
}

export default nextConfig
