'use client'

import { useActionState, useState } from 'react'

import { PERIODICITES, PERIODICITE_LIBELLES, type Periodicite } from '@core/enums'
import type { EtatFormulaire } from '@core/formulaire'
import { BoutonEnvoi } from '@core/ui/bouton-envoi'
import { Alerte, Champ, Saisie, Selection, ZoneTexte } from '@core/ui/composants'
import { SaisieMontant } from '@core/ui/saisie-montant'
import { archiverBareme, classerAppel, creerBareme, emettreAppels } from '@modules/cotisations/actions'

/**
 * Émission des appels d'un mois.
 *
 * Un seul choix — lequel — parce que c'est la seule question. Les barèmes
 * actifs décident du reste, et relancer un mois déjà émis ne duplique rien.
 */
export function FormulaireEmission({
  asso,
  periodes,
  periodeParDefaut,
}: {
  asso: string
  periodes: { cle: string; libelle: string }[]
  periodeParDefaut: string
}) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(emettreAppels, null)

  return (
    <form action={action} className="space-y-3 px-4 py-4 sm:px-5">
      <input type="hidden" name="asso" value={asso} />

      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}
      {etat?.succes ? <Alerte ton="positif">{etat.succes}</Alerte> : null}

      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-44 flex-1">
          <Champ label="Mois à appeler" erreur={etat?.champs?.periode}>
            <Selection name="periode" defaultValue={periodeParDefaut}>
              {periodes.map((p) => (
                <option key={p.cle} value={p.cle}>
                  {p.libelle}
                </option>
              ))}
            </Selection>
          </Champ>
        </div>

        <BoutonEnvoi enCours="Émission…">Émettre les appels</BoutonEnvoi>
      </div>
    </form>
  )
}

/**
 * Exonérer ou annuler une échéance.
 *
 * Les deux gestes se ressemblent mais ne disent pas la même chose :
 * exonérer parle du membre qu'on dispense, annuler d'une saisie fautive.
 * Le motif est demandé dans les deux cas — c'est lui qu'on relira.
 */
export function ClasserAppel({ asso, appelId }: { asso: string; appelId: string }) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(classerAppel, null)

  return (
    <details className="mt-1.5">
      <summary className="cursor-pointer list-none text-xs font-medium text-ink-faint hover:text-brand">
        Exonérer ou annuler
      </summary>

      <form action={action} className="mt-2 space-y-2 rounded-lg bg-surface-muted p-3">
        <input type="hidden" name="asso" value={asso} />
        <input type="hidden" name="appelId" value={appelId} />

        {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}

        <Champ label="Motif">
          <Saisie name="motif" placeholder="Maladie, décision d’assemblée, saisie en double…" />
        </Champ>

        <div className="flex flex-wrap gap-2">
          <BoutonEnvoi variante="secondaire" name="decision" value="EXONERE" enCours="…">
            Exonérer le membre
          </BoutonEnvoi>
          <BoutonEnvoi variante="discret" name="decision" value="ANNULE" enCours="…">
            Annuler l&apos;appel
          </BoutonEnvoi>
        </div>
      </form>
    </details>
  )
}

/** Création d'un barème. */
export function FormulaireBareme({
  asso,
  categories,
}: {
  asso: string
  categories: { id: string; nom: string }[]
}) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(creerBareme, null)
  const [droitEntree, setDroitEntree] = useState(false)

  return (
    <form action={action} className="space-y-3 px-4 py-4 sm:px-5">
      <input type="hidden" name="asso" value={asso} />

      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}
      {etat?.succes ? <Alerte ton="positif">{etat.succes}</Alerte> : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <Champ label="Nom" erreur={etat?.champs?.nom}>
          <Saisie name="nom" placeholder="Cotisation mensuelle — membre actif" required />
        </Champ>

        <Champ label="Montant" erreur={etat?.champs?.montant}>
          <SaisieMontant etat={etat} name="montant" required />
        </Champ>

        <Champ label="Périodicité">
          <Selection name="periodicite" defaultValue="MENSUELLE">
            {PERIODICITES.map((p) => (
              <option key={p} value={p}>
                {PERIODICITE_LIBELLES[p as Periodicite]}
              </option>
            ))}
          </Selection>
        </Champ>

        <Champ
          label="Catégorie visée"
          erreur={etat?.champs?.categorieId}
          aide="Sans catégorie, le barème s’applique à tous les membres cotisants."
        >
          <Selection name="categorieId" defaultValue="">
            <option value="">Tous les membres</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nom}
              </option>
            ))}
          </Selection>
        </Champ>

        <div className="sm:col-span-2">
          <Champ label="Description">
            <ZoneTexte name="description" className="min-h-16" />
          </Champ>
        </div>
      </div>

      <label className="flex min-h-cible cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          name="estDroitEntree"
          checked={droitEntree}
          onChange={(e) => setDroitEntree(e.target.checked)}
          className="h-5 w-5 shrink-0 rounded border-line-strong text-brand focus:ring-brand"
        />
        <span className="text-sm text-ink">
          Droit d&apos;adhésion — réclamé une seule fois à l&apos;entrée
          <span className="mt-0.5 block text-xs text-ink-faint">
            Exclu de l&apos;émission mensuelle : il se réclame au moment de l&apos;inscription.
          </span>
        </span>
      </label>

      <BoutonEnvoi variante="secondaire" enCours="Création…">
        Créer le barème
      </BoutonEnvoi>
    </form>
  )
}

/** Archive un barème, ou le remet en service. */
export function BasculerBareme({
  asso,
  baremeId,
  archive,
}: {
  asso: string
  baremeId: string
  archive: boolean
}) {
  const [etat, action] = useActionState<EtatFormulaire, FormData>(archiverBareme, null)

  return (
    <form action={action}>
      <input type="hidden" name="asso" value={asso} />
      <input type="hidden" name="baremeId" value={baremeId} />
      {etat?.erreur ? <Alerte>{etat.erreur}</Alerte> : null}
      <BoutonEnvoi variante="discret" enCours="…" className="text-xs">
        {archive ? 'Remettre en service' : 'Archiver'}
      </BoutonEnvoi>
    </form>
  )
}
