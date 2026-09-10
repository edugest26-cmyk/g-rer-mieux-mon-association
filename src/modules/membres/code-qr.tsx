'use client'

import dynamique from 'next/dynamic'

/**
 * Code QR d'une carte de membre, dessiné **dans le navigateur**.
 *
 * Ce n'est pas une préférence d'architecture, c'est une question de budget.
 * Un code coûte environ 5 ms de processeur, une planche de trente-deux en
 * coûte 172 — quand le plan gratuit de Cloudflare Workers n'en accorde que
 * 10 par requête. Calculé sur le serveur, l'écran des cartes ne pouvait pas
 * s'afficher ; calculé ici, il ne coûte rien à personne d'autre qu'à la
 * machine qui regarde.
 *
 * Le gain est double : le serveur n'envoie plus que la fiche de contact —
 * une centaine de caractères — au lieu du tracé complet, ce qui allège
 * considérablement la page d'une planche. Sur une connexion mobile
 * guinéenne, cela se sent.
 *
 * **`ssr: false` fait tout le travail.** Un composant client est malgré tout
 * rendu une première fois sur le serveur ; sans ce drapeau, le calcul y
 * reviendrait par la porte de derrière. Ici le module n'est ni chargé ni
 * exécuté côté serveur — il n'arrive qu'au navigateur.
 */
const MotifQr = dynamique(() => import('@modules/membres/code-qr-motif'), {
  ssr: false,
  // La place est réservée dès le premier rendu : sans cela la carte se
  // réorganiserait sous les yeux, et une planche de trente-deux sauterait.
  loading: () => <span className="h-[15mm] w-[15mm] shrink-0 self-end" aria-hidden />,
})

export function CodeQr({ texte, etiquette }: { texte: string; etiquette: string }) {
  return <MotifQr texte={texte} etiquette={etiquette} />
}
