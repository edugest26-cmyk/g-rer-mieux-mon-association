import type { Metadata } from 'next'
import Link from 'next/link'

import { exigerCompte, mesAssociations } from '@core/auth/dal'
import { NATURE_LIBELLES, ROLE_LIBELLES, type Nature, type Role } from '@core/enums'
import { initiales } from '@core/format'
import { BoutonEnvoi } from '@core/ui/bouton-envoi'
import { BOUTONS, Carte, EtatVide, Pastille } from '@core/ui/composants'
import { Logo } from '@core/ui/logo'
import { deconnexion } from '@modules/compte/actions'

export const metadata: Metadata = { title: 'Mes associations' }

export default async function PageAssociations() {
  const compte = await exigerCompte()
  const associations = await mesAssociations()

  /*
    Cette page n'escamote plus le cas d'une seule association.

    Elle redirigeait auparavant vers l'unique association trouvée, ce qui
    paraissait aimable mais la rendait inatteignable : le lien « mes
    associations » de l'en-tête y revenait pour en repartir aussitôt, et le
    bouton ci-dessous avec elle. Entrer directement reste le comportement
    normal — c'est désormais la connexion qui s'en charge.
  */

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <Link href="/" className="mb-8 inline-block" aria-label="GERMA, accueil">
        <Logo width={132} variant="mark" />
      </Link>

      <div className="mb-6 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-ink">
            Bonjour {compte.prenom}
          </h1>
          <p className="mt-1 text-sm text-ink-soft">
            {associations.length === 0
              ? "Vous n'êtes rattaché à aucune association."
              : 'Choisissez l’association à ouvrir.'}
          </p>
        </div>

        <form action={deconnexion}>
          <BoutonEnvoi variante="discret" enCours="…">
            Se déconnecter
          </BoutonEnvoi>
        </form>
      </div>

      {associations.length === 0 ? (
        <Carte>
          <EtatVide
            titre="Aucune association pour l’instant"
            description="Créez la vôtre — trois questions suffisent. Si quelqu’un doit vous y rattacher, demandez-lui de vous ouvrir un accès depuis ses réglages."
          />
          <div className="flex justify-center px-4 pb-5">
            <Link href="/associations/nouvelle" className={BOUTONS.principal}>
              Créer une association
            </Link>
          </div>
        </Carte>
      ) : (
        <>
          <div className="space-y-3">
            {associations.map((asso) => (
              <Link key={asso.id} href={`/${asso.slug}/aujourdhui`} className="block">
                <Carte className="flex items-center gap-4 px-4 py-4 transition-colors hover:border-brand sm:px-5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-sm font-semibold text-brand-dark">
                    {initiales(asso.nom)}
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-ink">{asso.nom}</p>
                    <p className="truncate text-sm text-ink-faint">
                      {NATURE_LIBELLES[asso.nature as Nature] ?? asso.nature}
                    </p>
                  </div>

                  <Pastille ton="marque">{ROLE_LIBELLES[asso.role as Role] ?? asso.role}</Pastille>
                </Carte>
              </Link>
            ))}
          </div>

          {/* Discret quand il y a déjà une association : en créer une seconde
              est une action rare, elle ne doit pas rivaliser avec celle qu'on
              vient ouvrir tous les jours. */}
          <div className="mt-5 text-center">
            <Link
              href="/associations/nouvelle"
              className="text-sm font-medium text-brand hover:underline"
            >
              Créer une autre association
            </Link>
          </div>
        </>
      )}
    </div>
  )
}
