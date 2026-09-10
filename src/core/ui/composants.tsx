import type { ComponentProps, ReactNode } from 'react'

import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Fusionne des classes Tailwind en laissant la dernière l'emporter. */
export function cn(...entrees: Parameters<typeof clsx>) {
  return twMerge(clsx(entrees))
}

// ── Surfaces ─────────────────────────────────────────────────

export function Carte({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('card', className)} {...props} />
}

export function EnteteCarte({
  titre,
  description,
  action,
}: {
  titre: ReactNode
  description?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line px-4 py-3.5 sm:px-5">
      <div className="min-w-0">
        <h2 className="text-sm font-semibold text-ink">{titre}</h2>
        {description ? <p className="mt-0.5 text-sm text-ink-faint">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}

export function EntetePage({
  titre,
  description,
  action,
}: {
  titre: ReactNode
  description?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight text-ink">{titre}</h1>
        {description ? <p className="mt-1 text-sm text-ink-soft">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}

// ── Statuts ──────────────────────────────────────────────────

export type Ton = 'neutre' | 'positif' | 'attention' | 'danger' | 'marque'

const TONS: Record<Ton, string> = {
  neutre: 'bg-neutral-soft text-ink-soft',
  positif: 'bg-positive-soft text-positive',
  attention: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
  marque: 'bg-brand-soft text-brand-dark',
}

export function Pastille({
  ton = 'neutre',
  children,
  className,
}: {
  ton?: Ton
  children: ReactNode
  className?: string
}) {
  return <span className={cn('chip', TONS[ton], className)}>{children}</span>
}

// ── Chiffres clés ────────────────────────────────────────────

export function Indicateur({
  libelle,
  valeur,
  precision,
  ton = 'neutre',
  className,
}: {
  libelle: ReactNode
  valeur: ReactNode
  precision?: ReactNode
  ton?: Ton
  /** Pour qu'un chiffre long occupe toute la largeur sur téléphone. */
  className?: string
}) {
  const couleur =
    ton === 'positif'
      ? 'text-positive'
      : ton === 'danger'
        ? 'text-danger'
        : ton === 'attention'
          ? 'text-warning'
          : 'text-ink'

  return (
    <div className={cn('card px-4 py-3.5 sm:px-5 sm:py-4', className)}>
      <p className="text-xs font-medium uppercase tracking-wide text-ink-faint">{libelle}</p>
      <p className={cn('tabular mt-1.5 text-xl font-semibold sm:text-2xl', couleur)}>{valeur}</p>
      {precision ? <p className="mt-1 text-xs text-ink-faint">{precision}</p> : null}
    </div>
  )
}

// ── Tableaux ─────────────────────────────────────────────────

export function Tableau({ className, ...props }: ComponentProps<'table'>) {
  return (
    <div className="overflow-x-auto">
      <table className={cn('w-full border-collapse text-sm', className)} {...props} />
    </div>
  )
}

export function Th({ className, ...props }: ComponentProps<'th'>) {
  return (
    <th
      className={cn(
        'border-b border-line px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-ink-faint',
        className,
      )}
      {...props}
    />
  )
}

export function Td({ className, ...props }: ComponentProps<'td'>) {
  return <td className={cn('border-b border-line px-4 py-3 align-middle', className)} {...props} />
}

// ── États vides ──────────────────────────────────────────────

export function EtatVide({
  titre,
  description,
  action,
}: {
  titre: ReactNode
  description?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="px-6 py-12 text-center">
      <p className="text-sm font-medium text-ink">{titre}</p>
      {description ? (
        <p className="mx-auto mt-1 max-w-md text-sm text-ink-faint">{description}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}

// ── Formulaires ──────────────────────────────────────────────

export function Champ({
  label,
  aide,
  erreur,
  children,
}: {
  label: ReactNode
  aide?: ReactNode
  erreur?: ReactNode
  children: ReactNode
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-ink">{label}</span>
      {children}
      {aide && !erreur ? <span className="mt-1 block text-xs text-ink-faint">{aide}</span> : null}
      {erreur ? <span className="mt-1 block text-xs text-danger">{erreur}</span> : null}
    </label>
  )
}

const CHAMP_BASE =
  'block min-h-cible w-full rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-faint focus:border-brand focus:outline-none disabled:cursor-not-allowed disabled:bg-surface-muted'

export function Saisie({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(CHAMP_BASE, className)} {...props} />
}

export function Selection({ className, ...props }: ComponentProps<'select'>) {
  return <select className={cn(CHAMP_BASE, className)} {...props} />
}

export function ZoneTexte({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cn(CHAMP_BASE, 'min-h-24', className)} {...props} />
}

export function Alerte({ ton = 'danger', children }: { ton?: Ton; children: ReactNode }) {
  return (
    <div role="alert" className={cn('rounded-lg px-3.5 py-2.5 text-sm', TONS[ton])}>
      {children}
    </div>
  )
}

// ── Boutons ──────────────────────────────────────────────────

// `min-h-cible` : 44 px, la plus petite cible qu'un doigt atteint sans viser.
// Vaut aussi dans les tableaux, où l'on pointe des présences debout, en réunion.
const BOUTON_BASE =
  'inline-flex min-h-cible items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60'

export const BOUTONS = {
  principal: cn(BOUTON_BASE, 'bg-brand text-brand-ink hover:bg-brand-dark'),
  secondaire: cn(
    BOUTON_BASE,
    'border border-line-strong bg-surface text-ink hover:bg-surface-muted',
  ),
  discret: cn(BOUTON_BASE, 'text-ink-soft hover:bg-surface-muted hover:text-ink'),
  danger: cn(BOUTON_BASE, 'bg-danger text-signal-ink hover:opacity-90'),
} as const

export function Bouton({
  variante = 'principal',
  className,
  ...props
}: ComponentProps<'button'> & { variante?: keyof typeof BOUTONS }) {
  return <button className={cn(BOUTONS[variante], className)} {...props} />
}
