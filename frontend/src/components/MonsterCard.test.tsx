import { describe, it, expect, afterEach } from 'vitest'
import { render, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import MonsterCard from './MonsterCard'
import type { Monster, Review } from '../types'

afterEach(() => {
  cleanup()
})

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeReview(overrides: Partial<Review> = {}): Review {
  return {
    id: 1,
    monster_id: 1,
    tried: true,
    stars: null,
    note: null,
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

function makeMonster(overrides: Partial<Monster> = {}): Monster {
  return {
    id: 1,
    name: 'Monster Teste',
    line: null,
    color: null,
    flavor: null,
    caffeine_mg: null,
    volume_ml: null,
    calories: null,
    sugar_g: null,
    country: null,
    photo_url: null,
    background_image: null,
    created_at: '2026-01-01T00:00:00Z',
    review: null,
    ...overrides,
  }
}

function renderCard(monster: Monster) {
  return render(
    <MemoryRouter>
      <MonsterCard monster={monster} />
    </MemoryRouter>,
  )
}

const FALLBACK_IMAGE = '/images/logoVerde-Bpreta.jpg'

// ---------------------------------------------------------------------------
// (a) renderiza nome e imagem
// ---------------------------------------------------------------------------

describe('MonsterCard', () => {
  it('renderiza o nome e a imagem do monster', () => {
    const monster = makeMonster({
      name: 'Monster Mango Loco',
      photo_url: 'https://example.com/lata.png',
    })
    const { getByText, getByAltText } = renderCard(monster)

    expect(getByText('Monster Mango Loco')).toBeTruthy()
    const img = getByAltText('Monster Mango Loco') as HTMLImageElement
    expect(img.getAttribute('src')).toBe('https://example.com/lata.png')
  })

  // (b) usa o logo quando photo_url é null
  it('usa o logo de fallback quando photo_url é null', () => {
    const monster = makeMonster({ name: 'Sem Foto', photo_url: null })
    const { getByAltText } = renderCard(monster)

    const img = getByAltText('Sem Foto') as HTMLImageElement
    expect(img.getAttribute('src')).toBe(FALLBACK_IMAGE)
  })

  // (c) mostra a bolinha quando review.tried é true; não mostra quando false/null
  it('mostra o indicador de experimentado quando review.tried é true', () => {
    const monster = makeMonster({ review: makeReview({ tried: true }) })
    const { queryByLabelText } = renderCard(monster)

    expect(queryByLabelText('Experimentado')).not.toBeNull()
  })

  it('não mostra o indicador quando review.tried é false', () => {
    const monster = makeMonster({ review: makeReview({ tried: false }) })
    const { queryByLabelText } = renderCard(monster)

    expect(queryByLabelText('Experimentado')).toBeNull()
  })

  it('não mostra o indicador quando review é null', () => {
    const monster = makeMonster({ review: null })
    const { queryByLabelText } = renderCard(monster)

    expect(queryByLabelText('Experimentado')).toBeNull()
  })

  // (c') badge "Não experimentado" aparece quando tried é falso/ausente
  it('mostra o badge "Não experimentado" quando review é null', () => {
    const monster = makeMonster({ review: null })
    const { queryByLabelText } = renderCard(monster)

    expect(queryByLabelText('Não experimentado')).not.toBeNull()
  })

  it('mostra o badge "Não experimentado" quando review.tried é false', () => {
    const monster = makeMonster({ review: makeReview({ tried: false }) })
    const { queryByLabelText } = renderCard(monster)

    expect(queryByLabelText('Não experimentado')).not.toBeNull()
  })

  it('oculta o badge "Não experimentado" quando review.tried é true', () => {
    const monster = makeMonster({ review: makeReview({ tried: true }) })
    const { queryByLabelText } = renderCard(monster)

    expect(queryByLabelText('Não experimentado')).toBeNull()
  })

  // (d) link aponta para /monsters/:id
  it('o link aponta para /monsters/:id', () => {
    const monster = makeMonster({ id: 42, name: 'Com Link' })
    const { getByText } = renderCard(monster)

    const link = getByText('Com Link').closest('a')
    expect(link).not.toBeNull()
    expect(link?.getAttribute('href')).toBe('/monsters/42')
  })
})
