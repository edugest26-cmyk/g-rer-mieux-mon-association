'use client'

import { useRef, useState } from 'react'

import { UserRound } from 'lucide-react'

import { Bouton } from '@core/ui/composants'
import {
  PHOTO_FORMATS,
  PHOTO_HAUTEUR,
  PHOTO_LARGEUR,
  PHOTO_QUALITE,
  PHOTO_SOURCE_MAX,
  PHOTO_TAILLE_MAX,
  poidsPhoto,
} from '@modules/membres/photo'

/**
 * Choix de la photo d'un membre.
 *
 * Toute la réduction se fait ici, avant le moindre octet envoyé : c'est la
 * seule façon de rendre l'opération tenable sur un forfait mobile. Le champ
 * n'envoie donc jamais le fichier d'origine — seulement une vignette de
 * {@link PHOTO_LARGEUR} × {@link PHOTO_HAUTEUR}, ré-encodée en JPEG.
 *
 * Trois champs cachés portent l'intention plutôt que l'état :
 * `photo` ne vaut quelque chose que si l'on vient d'en choisir une, et
 * `photoSupprimee` distingue « inchangée » de « retirée ». Sans cela, chaque
 * enregistrement de fiche renverrait la photo existante au serveur — trente
 * kilooctets pour corriger un numéro de téléphone.
 */
export function ChampPhoto({ valeurInitiale }: { valeurInitiale: string }) {
  const [apercu, setApercu] = useState(valeurInitiale)
  const [nouvelle, setNouvelle] = useState('')
  const [supprimee, setSupprimee] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const [enCours, setEnCours] = useState(false)
  const entree = useRef<HTMLInputElement>(null)

  async function choisir(fichier: File | undefined) {
    if (!fichier) return
    setErreur(null)

    if (fichier.size > PHOTO_SOURCE_MAX) {
      setErreur('Image trop lourde. Prenez la photo depuis l’appareil photo du téléphone.')
      return
    }

    setEnCours(true)
    try {
      const reduite = await reduire(fichier)
      if (reduite.length > PHOTO_TAILLE_MAX) {
        setErreur('Cette image ne se laisse pas réduire. Essayez-en une autre.')
        return
      }
      setApercu(reduite)
      setNouvelle(reduite)
      setSupprimee(false)
    } catch {
      setErreur('Image illisible. Formats acceptés : JPEG, PNG, WebP.')
    } finally {
      setEnCours(false)
      // Sans cela, rechoisir le même fichier après une erreur ne déclenche rien.
      if (entree.current) entree.current.value = ''
    }
  }

  function retirer() {
    setApercu('')
    setNouvelle('')
    setSupprimee(true)
    setErreur(null)
  }

  return (
    <div className="flex items-start gap-4">
      <input type="hidden" name="photo" value={nouvelle} />
      <input type="hidden" name="photoSupprimee" value={supprimee ? '1' : ''} />

      <div className="h-[68px] w-[51px] shrink-0 overflow-hidden rounded-lg border border-line-strong bg-surface-muted">
        {apercu ? (
          // Une URI de données : `next/image` n'a rien à optimiser ici,
          // l'image est déjà à sa taille finale.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={apercu} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-ink-faint">
              <UserRound aria-hidden className="h-6 w-6" strokeWidth={1.5} />
            </span>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <input
          ref={entree}
          type="file"
          accept={PHOTO_FORMATS}
          className="hidden"
          onChange={(e) => void choisir(e.target.files?.[0])}
        />

        <div className="flex flex-wrap gap-2">
          <Bouton
            type="button"
            variante="secondaire"
            disabled={enCours}
            onClick={() => entree.current?.click()}
          >
            {enCours ? 'Réduction…' : apercu ? 'Changer la photo' : 'Ajouter une photo'}
          </Bouton>

          {apercu ? (
            <Bouton type="button" variante="discret" onClick={retirer}>
              Retirer
            </Bouton>
          ) : null}
        </div>

        {erreur ? (
          <p className="mt-1.5 text-xs text-danger">{erreur}</p>
        ) : (
          <p className="mt-1.5 text-xs text-ink-faint">
            Réduite dans le téléphone avant l&apos;envoi
            {nouvelle ? ` — ${poidsPhoto(nouvelle)} Ko` : ''}. Elle apparaît sur sa carte de
            membre. La case « accepte que sa photo soit utilisée » se trouve plus bas.
          </p>
        )}
      </div>
    </div>
  )
}

/** Image décodée, et de quoi rendre la mémoire qu'elle occupe. */
type Source = {
  image: CanvasImageSource
  largeur: number
  hauteur: number
  liberer: () => void
}

/**
 * Décode le fichier en respectant son orientation EXIF.
 *
 * Une photo prise en tenant le téléphone de travers porte sa rotation dans
 * ses métadonnées, pas dans ses pixels. Dessinée sur un canevas sans le
 * `imageOrientation` ci-dessous, elle sort couchée — et personne ne comprend
 * pourquoi, puisqu'elle s'affiche droite partout ailleurs.
 */
async function charger(fichier: File): Promise<Source> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(fichier, { imageOrientation: 'from-image' })
      return {
        image: bitmap,
        largeur: bitmap.width,
        hauteur: bitmap.height,
        liberer: () => bitmap.close(),
      }
    } catch {
      // Navigateur sans l'option, ou format qu'il ne décode pas : on retombe
      // sur la balise `img`, qui applique l'orientation d'elle-même.
    }
  }

  const url = URL.createObjectURL(fichier)
  const image = new Image()
  image.src = url
  await image.decode()

  return {
    image,
    largeur: image.naturalWidth,
    hauteur: image.naturalHeight,
    liberer: () => URL.revokeObjectURL(url),
  }
}

/** Recadre au format de la carte, puis ré-encode. */
async function reduire(fichier: File): Promise<string> {
  const source = await charger(fichier)

  try {
    const canevas = document.createElement('canvas')
    canevas.width = PHOTO_LARGEUR
    canevas.height = PHOTO_HAUTEUR

    const pinceau = canevas.getContext('2d')
    if (!pinceau) throw new Error('canevas indisponible')

    // La plus grande zone au format 3/4 que la source contienne.
    const vise = PHOTO_LARGEUR / PHOTO_HAUTEUR
    const rapport = source.largeur / source.hauteur
    const largeur = rapport > vise ? source.hauteur * vise : source.largeur
    const hauteur = rapport > vise ? source.hauteur : source.largeur / vise

    /*
      Horizontalement au centre ; verticalement au tiers supérieur.

      Un portrait pris en pied doit perdre des pieds, pas un front : couper
      symétriquement décapiterait la moitié des photos d'assemblée.
    */
    pinceau.drawImage(
      source.image,
      (source.largeur - largeur) / 2,
      (source.hauteur - hauteur) * 0.35,
      largeur,
      hauteur,
      0,
      0,
      PHOTO_LARGEUR,
      PHOTO_HAUTEUR,
    )

    return canevas.toDataURL('image/jpeg', PHOTO_QUALITE)
  } finally {
    source.liberer()
  }
}
