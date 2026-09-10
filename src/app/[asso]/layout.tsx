import type { Route } from 'next'
import Link from 'next/link'

import { exigerAssociation } from '@core/auth/dal'
import { db } from '@core/db'
import { ROLE_LIBELLES, type Role } from '@core/enums'
import { initiales } from '@core/format'
import { BoutonEnvoi } from '@core/ui/bouton-envoi'
import { Logo } from '@core/ui/logo'
import { Navigation, NavigationMobile, type Entree } from '@core/ui/navigation'
import { deconnexion } from '@modules/compte/actions'

export default async function DispositionAssociation({ children, params }: LayoutProps<'/[asso]'>) {
  const { asso } = await params

  // Contrôle d'accès unique pour toute la section : une association inconnue
  // ou à laquelle le compte n'appartient pas donne un 404 depuis la DAL.
  const { association, adhesion, compte, peut, aPack } = await exigerAssociation(asso)

  /*
    L'ordre suit l'année d'une association : on regarde, on s'occupe des
    membres, on encaisse, on tient la caisse. Les quatre premières restent
    toujours accessibles ; le reste tient sous « Gestion », et derrière un
    bouton « Plus » sur mobile.
  */
  const toutes: (Entree & { permission?: boolean })[] = [
    {
      vers: `/${asso}/aujourdhui`,
      libelle: "Aujourd'hui",
      court: 'Accueil',
      icone: 'accueil',
      principal: true,
    },
    {
      vers: `/${asso}/membres`,
      libelle: 'Membres',
      court: 'Membres',
      icone: 'membres',
      principal: true,
      permission: peut('membres.lire'),
    },
    {
      vers: `/${asso}/reunions`,
      libelle: 'Réunions',
      court: 'Réunions',
      icone: 'reunions',
      principal: true,
      permission: peut('reunions.lire'),
    },
    {
      vers: `/${asso}/caisse`,
      libelle: 'Caisse',
      court: 'Caisse',
      icone: 'caisse',
      principal: true,
      permission: peut('caisse.lire'),
      compteur: await compterImpayes(association.id, peut('cotisations.lire')),
    },
    {
      vers: `/${asso}/cotisations`,
      libelle: 'Cotisations',
      court: 'Cotis.',
      icone: 'cotisations',
      permission: peut('cotisations.lire'),
    },
    {
      vers: `/${asso}/entraide`,
      libelle: 'Entraide',
      court: 'Entraide',
      icone: 'entraide',
      permission: aPack('entraide') && peut('entraide.lire'),
    },
    {
      vers: `/${asso}/tontine`,
      libelle: 'Tontine',
      court: 'Tontine',
      icone: 'tontine',
      permission: aPack('tontine') && peut('tontine.lire'),
    },
    {
      vers: `/${asso}/documents`,
      libelle: 'Documents',
      court: 'Docs',
      icone: 'documents',
      permission: peut('documents.lire'),
    },
    {
      vers: `/${asso}/reglages`,
      libelle: 'Réglages',
      court: 'Réglages',
      icone: 'reglages',
      permission: peut('association.parametres'),
    },
  ]

  // Une entrée n'apparaît que si le rôle permet de l'ouvrir : afficher un
  // lien qui mène à un refus n'apprend rien d'utile.
  const entrees: Entree[] = toutes.flatMap(({ permission, ...entree }) =>
    permission === false ? [] : [entree],
  )

  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-line bg-surface md:flex">
        <div className="border-b border-line px-4 py-3">
          <Link href="/" aria-label="GERMA, accueil">
            <Logo width={104} variant="mark" />
          </Link>
        </div>

        <div className="border-b border-line px-4 py-4">
          <Link href="/associations" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-xs font-semibold text-brand-dark">
              {initiales(association.nom)}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-ink">
                {association.nom}
              </span>
              <span className="block truncate text-xs text-ink-faint">
                {ROLE_LIBELLES[adhesion.role as Role] ?? adhesion.role}
              </span>
            </span>
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-3">
          <Navigation entrees={entrees} />
        </div>

        <div className="border-t border-line px-3 py-3">
          <p className="truncate px-3 pb-2 text-xs text-ink-faint">
            {compte.prenom} {compte.nom}
          </p>
          <form action={deconnexion}>
            <BoutonEnvoi variante="discret" className="w-full justify-start" enCours="…">
              Se déconnecter
            </BoutonEnvoi>
          </form>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* En-tête mobile : l'association et la sortie, rien de plus. */}
        <header className="flex items-center gap-3 border-b border-line bg-surface px-4 py-3 md:hidden">
          <Link href={'/associations' as Route} className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-xs font-semibold text-brand-dark">
              {initiales(association.nom)}
            </span>
            <span className="truncate text-sm font-semibold text-ink">{association.nom}</span>
          </Link>

          <div className="ml-auto shrink-0">
            <form action={deconnexion}>
              <BoutonEnvoi variante="discret" enCours="…">
                Quitter
              </BoutonEnvoi>
            </form>
          </div>
        </header>

        {/* `pb-20` sur mobile : la barre du bas ne doit pas masquer le contenu. */}
        <main className="mx-auto max-w-6xl px-4 py-5 pb-24 md:px-8 md:py-8 md:pb-8">
          {children}
        </main>
      </div>

      <NavigationMobile entrees={entrees} />
    </div>
  )
}

/**
 * Nombre de cotisations échues et non soldées.
 *
 * C'est la seule pastille de l'application : une cotisation en retard est la
 * seule chose qu'une association ne peut pas remettre à plus tard sans que
 * la caisse s'en ressente.
 */
async function compterImpayes(associationId: string, actif: boolean): Promise<number> {
  if (!actif) return 0

  return db.appelCotisation.count({
    where: {
      associationId,
      statut: { in: ['A_REGLER', 'PARTIEL'] },
      echeanceLe: { lt: new Date() },
    },
  })
}
