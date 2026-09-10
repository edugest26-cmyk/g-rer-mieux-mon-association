'use client'

import { useMemo } from 'react'
import qrcode from 'qrcode-generator'

/**
 * Dessin effectif du code QR.
 *
 * Ce module n'est jamais chargé côté serveur — il n'est atteint que par
 * l'import dynamique de `code-qr.tsx`, déclaré `ssr: false`. C'est ce qui
 * autorise le `useMemo` : sur un composant client ordinaire, il s'exécuterait
 * aussi pendant le rendu serveur et ramènerait le coût là où l'on cherche
 * précisément à l'enlever.
 */
export default function MotifQr({ texte, etiquette }: { texte: string; etiquette: string }) {
  const motif = useMemo(() => dessiner(texte), [texte])

  return (
    <svg
      viewBox={`-4 -4 ${motif.cotes + 8} ${motif.cotes + 8}`}
      className="h-[15mm] w-[15mm] shrink-0 self-end"
      role="img"
      aria-label={etiquette}
    >
      {/* La marge de quatre modules autour du motif est exigée par la norme :
          sans elle, beaucoup de lecteurs ne trouvent pas le code. */}
      <rect x={-4} y={-4} width={motif.cotes + 8} height={motif.cotes + 8} fill="#ffffff" />
      <path d={motif.chemin} fill="#101722" />
    </svg>
  )
}

/**
 * Convertit un texte en tracé SVG.
 *
 * Un `<path>` unique plutôt qu'un millier de `<rect>` : une carte porte
 * environ 1 600 modules, et autant d'éléments alourdiraient chaque planche —
 * trente-deux cartes en feraient cinquante mille.
 *
 * Correction d'erreur au niveau M (≈ 15 %) : assez pour survivre à une
 * découpe imprécise ou à une carte cornée, sans densifier le code au point
 * de le rendre illisible en petit format.
 */
function dessiner(texte: string): { chemin: string; cotes: number } {
  const code = qrcode(0, 'M')
  code.addData(texte)
  code.make()

  const cotes = code.getModuleCount()
  let chemin = ''

  for (let ligne = 0; ligne < cotes; ligne++) {
    for (let colonne = 0; colonne < cotes; colonne++) {
      if (code.isDark(ligne, colonne)) {
        chemin += `M${colonne} ${ligne}h1v1h-1z`
      }
    }
  }

  return { chemin, cotes }
}
