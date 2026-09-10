import Link from 'next/link'

import { Logo } from '@core/ui/logo'

const RUBRIQUES = [
  {
    titre: 'Membres',
    texte:
      "Fiches complètes, catégories, village d'origine, consentements. Le numéro de téléphone suffit : pas besoin d'adresse e-mail pour être inscrit.",
  },
  {
    titre: 'Cotisations',
    texte:
      "Barèmes mensuels ou annuels, droit d'adhésion, appels, relances et suivi des arriérés — membre par membre.",
  },
  {
    titre: 'Caisse',
    texte:
      'Espèces, Orange Money, MTN Mobile Money : chaque caisse a son solde, et la référence de transaction est conservée pour trancher une contestation.',
  },
  {
    titre: 'Réunions',
    texte:
      "Feuille de séance : on pointe les présents, on encaisse au fur et à mesure, les amendes d'absence se génèrent à la clôture.",
  },
  {
    titre: 'Entraide',
    texte:
      "Barème voté par événement, déclaration d'un décès ou d'un mariage, versement au membre et contribution exceptionnelle des autres.",
  },
  {
    titre: 'Tontine',
    texte:
      'Participants et ordre de passage, mises de chaque tour, bénéficiaire, retards et défauts de versement.',
  },
]

export default function PageAccueil() {
  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <Link href="/" aria-label="GERMA, accueil">
            <Logo width={132} variant="mark" priority />
          </Link>

          <Link
            href="/connexion"
            className="inline-flex min-h-cible items-center rounded-lg bg-brand px-3.5 text-sm font-medium text-brand-ink hover:bg-brand-dark"
          >
            Se connecter
          </Link>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-5xl px-4 py-14 md:py-20">
          <h1 className="max-w-2xl text-3xl font-semibold tracking-tight text-ink md:text-4xl">
            Gérer mieux mon association
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-ink-soft">
            Membres, cotisations, caisse, réunions, entraide et tontine — conçu pour les
            associations de Guinée, sur téléphone comme sur ordinateur.
          </p>

          <p className="mt-6 max-w-2xl text-ink-soft">
            Le cahier du trésorier tient dans la poche : on pointe les présences en assemblée, on
            encaisse en espèces ou par mobile money, et le solde de caisse est juste au moment de
            fermer la séance.
          </p>

          <div className="mt-8">
            <Link
              href="/connexion"
              className="inline-flex min-h-cible items-center rounded-lg bg-brand px-5 text-sm font-medium text-brand-ink hover:bg-brand-dark"
            >
              Ouvrir mon association
            </Link>
          </div>
        </section>

        <section className="border-t border-line bg-surface">
          <div className="mx-auto max-w-5xl px-4 py-14">
            <h2 className="text-xl font-semibold tracking-tight text-ink">
              Le nécessaire, et ce qui vous ressemble
            </h2>
            <p className="mt-2 max-w-2xl text-ink-soft">
              Membres, cotisations, caisse et réunions servent à toutes les associations.
              L&apos;entraide et la tontine s&apos;activent selon ce que fait la vôtre — une
              association de ressortissants n&apos;a pas les mêmes besoins qu&apos;un club sportif.
            </p>

            <div className="mt-8 grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
              {RUBRIQUES.map((rubrique) => (
                <div key={rubrique.titre} className="bg-surface px-5 py-5">
                  <h3 className="font-medium text-ink">{rubrique.titre}</h3>
                  <p className="mt-1.5 text-sm text-ink-soft">{rubrique.texte}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-5xl px-4 py-14">
          <div className="card px-5 py-7 md:px-10 md:py-9">
            <h2 className="text-xl font-semibold tracking-tight text-ink">
              Chaque association chez elle
            </h2>
            <p className="mt-2 max-w-2xl text-ink-soft">
              Les données d&apos;une association ne circulent jamais vers une autre. Chaque
              opération est tracée — qui a encaissé, quand, et combien : de quoi protéger le
              trésorier autant que de quoi le contrôler.
            </p>
          </div>
        </section>
      </main>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-6">
          <Logo width={110} variant="mark" />
          <p className="text-sm text-ink-faint">
            Une association bien gérée, un avenir meilleur.
          </p>
        </div>
      </footer>
    </div>
  )
}
