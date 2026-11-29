import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { formatMontant, formatNombre, lireMontant, type Devise } from './format'

const GNF: Devise = { code: 'GNF', decimales: 0 }
const XOF: Devise = { code: 'XOF', decimales: 0 }
const EUR: Devise = { code: 'EUR', decimales: 2 }
const USD: Devise = { code: 'USD', decimales: 2 }

/** Vérifie chaque saisie séparément, pour nommer celle qui échoue. */
function attend(devise: Devise, cas: [string, bigint | null][]) {
  for (const [saisie, attendu] of cas) {
    assert.equal(lireMontant(saisie, devise), attendu, `${devise.code} ${JSON.stringify(saisie)}`)
  }
}

describe('lireMontant, franc guinéen', () => {
  it('lit toutes les façons d’écrire les milliers', () => {
    attend(GNF, [
      ['50000', 50000n],
      ['50 000', 50000n],
      ['50.000', 50000n],
      ['50,000', 50000n],
      ['1.500.000', 1500000n],
      ['1,500,000', 1500000n],
      ['1 500 000', 1500000n],
      ['  50  000  ', 50000n],
      ['50 000', 50000n],
      ['50 000', 50000n],
      ['0', 0n],
    ])
  })

  it('accepte la devise de l’association à côté du montant', () => {
    attend(GNF, [
      ['50 000 GNF', 50000n],
      ['50000gnf', 50000n],
      ['50.000 FG', 50000n],
      ['GNF 50000', 50000n],
    ])
  })

  it('garde le signe, que l’appelant refusera', () => {
    attend(GNF, [
      ['-50000', -50000n],
      ['- 50 000 GNF', -50000n],
    ])
  })

  it('refuse les centimes, qui cachent souvent un zéro oublié', () => {
    attend(GNF, [
      ['50.00', null],
      ['50000,5', null],
      ['50000,00', null],
      ['1.500,50', null],
    ])
  })

  it('refuse au lieu de deviner', () => {
    attend(GNF, [
      ['', null],
      ['   ', null],
      ['-', null],
      ['.', null],
      ['abc', null],
      ['5o000', null],
      ['50 €', null],
      ['50000 francs', null],
      ['50 00', null],
      ['500 00', null],
      ['1 500000', null],
      ['0.500', null],
      ['1.500 000', null],
      ['1,500.000', null],
      ['50..000', null],
      ['50000.', null],
      ['50-000', null],
      ['50000-', null],
      ['+50000', null],
      ['1e5', null],
      ['GNF', null],
    ])
  })

  it('refuse un montant trop grand pour être vrai', () => {
    attend(GNF, [
      ['999999999999999', 999999999999999n],
      ['1000000000000000', null],
    ])
  })
})

describe('lireMontant, devise à centimes', () => {
  it('lit les décimales avec virgule ou point', () => {
    attend(EUR, [
      ['1500', 150000n],
      ['1500,5', 150050n],
      ['1500,50', 150050n],
      ['1500.50', 150050n],
      ['0,05', 5n],
      ['1 500,50', 150050n],
      ['1.500,50', 150050n],
      ['1,500.50', 150050n],
      ['120,50 €', 12050n],
      ['-12,30', -1230n],
    ])
  })

  it('reconnaît les milliers quand il n’y a pas d’ambiguïté', () => {
    attend(EUR, [
      ['1.500', 150000n],
      ['1 500', 150000n],
      ['1,500,000', 150000000n],
    ])
  })

  it('refuse ce qui peut se lire de deux façons', () => {
    attend(EUR, [
      ['1,500', null],
      ['1.500.50', null],
      ['1,500,50', null],
      ['1,234567', null],
      ['50 GNF', null],
    ])
  })
})

describe('lireMontant relit ce que l’application affiche', () => {
  const montants = [0n, 5n, 950n, 1500n, 50000n, 150000000n]

  for (const devise of [GNF, XOF, EUR, USD]) {
    it(devise.code, () => {
      for (const montant of montants) {
        assert.equal(lireMontant(formatMontant(montant, devise), devise), montant)
        assert.equal(lireMontant(formatNombre(montant, devise), devise), montant)
        // Les champs préremplis retirent les espaces de `formatNombre`.
        const prerempli = formatNombre(montant, devise).replace(/\s/g, '')
        assert.equal(lireMontant(prerempli, devise), montant)
      }
    })
  }
})
