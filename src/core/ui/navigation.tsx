'use client'

import type { Route } from 'next'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState } from 'react'
import {
  BookOpen,
  CalendarDays,
  FileText,
  HandHeart,
  Home,
  MoreHorizontal,
  PiggyBank,
  Receipt,
  Settings,
  Users,
  Wallet,
} from 'lucide-react'

import { cn } from '@core/ui/composants'

const ICONES = {
  accueil: Home,
  membres: Users,
  cotisations: Receipt,
  caisse: Wallet,
  reunions: CalendarDays,
  entraide: HandHeart,
  tontine: PiggyBank,
  documents: FileText,
  reglages: Settings,
  registre: BookOpen,
} as const

export type Entree = {
  vers: string
  libelle: string
  /** Libellé court, pour la barre du bas sur mobile. */
  court: string
  icone: keyof typeof ICONES
  /**
   * Entrée de premier rang : toujours visible, y compris dans la barre du
   * bas. Les autres sont regroupées sous « Gestion ».
   */
  principal?: boolean
  /**
   * Nombre à signaler par une pastille.
   *
   * Une seule entrée en porte une, et seulement pour ce qui ne peut pas
   * attendre. Tout marquer d'un point revient à ne rien marquer : on
   * apprend à ne plus les voir, y compris le jour où l'un compte vraiment.
   */
  compteur?: number
}

function Compteur({ valeur, libelle }: { valeur: number | undefined; libelle: string }) {
  if (!valeur || valeur <= 0) return null

  return (
    <span
      className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-warning px-1.5 text-xs font-semibold text-signal-ink"
      aria-label={`${valeur} en attente — ${libelle}`}
    >
      {valeur > 99 ? '99+' : valeur}
    </span>
  )
}

function useEstActive() {
  const chemin = usePathname()
  // `startsWith` pour que les sous-pages gardent leur rubrique surlignée.
  return (vers: string) => chemin === vers || chemin.startsWith(`${vers}/`)
}

/** Barre latérale, écrans larges. */
export function Navigation({ entrees }: { entrees: Entree[] }) {
  const estActive = useEstActive()
  const principales = entrees.filter((e) => e.principal)
  const secondaires = entrees.filter((e) => !e.principal)

  return (
    <nav className="space-y-0.5" aria-label="Navigation principale">
      {principales.map((e) => (
        <Lien key={e.vers} entree={e} active={estActive(e.vers)} />
      ))}

      {secondaires.length > 0 ? (
        <>
          <span className="block px-3 pb-1 pt-4 text-xs font-semibold uppercase tracking-wide text-ink-faint">
            Gestion
          </span>
          {secondaires.map((e) => (
            <Lien key={e.vers} entree={e} active={estActive(e.vers)} />
          ))}
        </>
      ) : null}
    </nav>
  )
}

function Lien({ entree, active }: { entree: Entree; active: boolean }) {
  const Icone = ICONES[entree.icone]

  return (
    <Link
      href={entree.vers as Route}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors',
        active
          ? 'bg-brand-soft font-medium text-brand-dark'
          : 'text-ink-soft hover:bg-surface-muted hover:text-ink',
      )}
    >
      <Icone className="h-4 w-4 shrink-0" aria-hidden />
      <span className="truncate">{entree.libelle}</span>
      <Compteur valeur={entree.compteur} libelle={entree.libelle} />
    </Link>
  )
}

/**
 * Barre du bas, mobile : les entrées de premier rang, et « Plus » pour le
 * reste. Le total des pastilles cachées remonte sur « Plus », sans quoi une
 * relance en retard resterait invisible jusqu'à ce qu'on pense à aller voir.
 */
export function NavigationMobile({ entrees }: { entrees: Entree[] }) {
  const estActive = useEstActive()
  const router = useRouter()
  const [ouvert, setOuvert] = useState(false)

  const principales = entrees.filter((e) => e.principal)
  const secondaires = entrees.filter((e) => !e.principal)
  const cachees = secondaires.reduce((s, e) => s + (e.compteur ?? 0), 0)

  return (
    <>
      <nav
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface md:hidden"
        aria-label="Navigation"
      >
        {principales.map((e) => {
          const Icone = ICONES[e.icone]
          const active = estActive(e.vers)

          return (
            <Link
              key={e.vers}
              href={e.vers as Route}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'relative flex flex-1 flex-col items-center gap-1 py-2 text-xs',
                active ? 'font-medium text-brand-dark' : 'text-ink-soft',
              )}
            >
              <Icone className="h-5 w-5" aria-hidden />
              {e.court}
              {e.compteur && e.compteur > 0 ? (
                <span className="absolute right-[22%] top-1 h-2 w-2 rounded-full bg-warning" />
              ) : null}
            </Link>
          )
        })}

        {secondaires.length > 0 ? (
          <button
            type="button"
            onClick={() => setOuvert(true)}
            className="relative flex flex-1 flex-col items-center gap-1 py-2 text-xs text-ink-soft"
          >
            <MoreHorizontal className="h-5 w-5" aria-hidden />
            Plus
            {cachees > 0 ? (
              <span className="absolute right-[22%] top-1 h-2 w-2 rounded-full bg-warning" />
            ) : null}
          </button>
        ) : null}
      </nav>

      {ouvert ? (
        <div className="fixed inset-0 z-40 md:hidden">
          <button
            type="button"
            aria-label="Fermer"
            className="absolute inset-0 bg-ink/30"
            onClick={() => setOuvert(false)}
          />
          <div className="absolute inset-x-0 bottom-0 rounded-t-2xl border-t border-line bg-surface px-3 pb-6 pt-4">
            <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wide text-ink-faint">
              Gestion
            </p>
            <div className="space-y-0.5">
              {secondaires.map((e) => {
                const Icone = ICONES[e.icone]

                return (
                  <button
                    key={e.vers}
                    type="button"
                    onClick={() => {
                      router.push(e.vers as Route)
                      setOuvert(false)
                    }}
                    className="flex min-h-cible w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm text-ink hover:bg-surface-muted"
                  >
                    <Icone className="h-4 w-4 shrink-0" aria-hidden />
                    {e.libelle}
                    <Compteur valeur={e.compteur} libelle={e.libelle} />
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
