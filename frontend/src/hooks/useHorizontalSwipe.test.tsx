import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, cleanup, fireEvent } from '@testing-library/react'
import { useHorizontalSwipe } from './useHorizontalSwipe'

afterEach(() => {
  cleanup()
})

// Componente mínimo que liga o hook a uma área de swipe. Dentro dela há um
// bloco marcado data-no-swipe para exercitar a salvaguarda de carrosséis.
function Harness({
  onSwipeLeft,
  onSwipeRight,
}: {
  onSwipeLeft?: () => void
  onSwipeRight?: () => void
}) {
  const handlers = useHorizontalSwipe({ onSwipeLeft, onSwipeRight })
  return (
    <main data-testid="area" {...handlers}>
      <div data-testid="content">conteúdo</div>
      <div data-no-swipe data-testid="carousel">
        <span data-testid="carousel-child">carrossel</span>
      </div>
    </main>
  )
}

/** Dispara um gesto de ponteiro do ponto inicial ao final sobre `el`. */
function swipe(
  el: Element,
  opts: {
    from: { x: number; y: number }
    to: { x: number; y: number }
    dt?: number
    pointerType?: string
  },
) {
  const { from, to, dt = 100, pointerType = 'touch' } = opts
  fireEvent.pointerDown(el, {
    pointerType,
    clientX: from.x,
    clientY: from.y,
  })
  // jsdom não controla timeStamp; o hook usa event.timeStamp, então injetamos
  // eventos com o delta desejado via a fábrica de PointerEvent abaixo.
  const up = new window.PointerEvent('pointerup', {
    bubbles: true,
    cancelable: true,
    clientX: to.x,
    clientY: to.y,
    pointerType,
  } as PointerEventInit)
  // Sobrescreve timeStamp para simular a duração do gesto de forma determinística.
  Object.defineProperty(up, 'timeStamp', { value: dt, configurable: true })
  el.dispatchEvent(up)
}

describe('useHorizontalSwipe', () => {
  it('chama onSwipeLeft num arrasto horizontal para a esquerda', () => {
    const onSwipeLeft = vi.fn()
    const onSwipeRight = vi.fn()
    const { getByTestId } = render(
      <Harness onSwipeLeft={onSwipeLeft} onSwipeRight={onSwipeRight} />,
    )

    const area = getByTestId('area')
    // pointerdown chega com timeStamp 0 no jsdom; garantimos dt pequeno no up.
    swipe(area, { from: { x: 200, y: 100 }, to: { x: 120, y: 105 }, dt: 120 })

    expect(onSwipeLeft).toHaveBeenCalledTimes(1)
    expect(onSwipeRight).not.toHaveBeenCalled()
  })

  it('chama onSwipeRight num arrasto horizontal para a direita', () => {
    const onSwipeLeft = vi.fn()
    const onSwipeRight = vi.fn()
    const { getByTestId } = render(
      <Harness onSwipeLeft={onSwipeLeft} onSwipeRight={onSwipeRight} />,
    )

    const area = getByTestId('area')
    swipe(area, { from: { x: 100, y: 100 }, to: { x: 190, y: 98 }, dt: 120 })

    expect(onSwipeRight).toHaveBeenCalledTimes(1)
    expect(onSwipeLeft).not.toHaveBeenCalled()
  })

  it('não navega num arrasto predominantemente vertical (scroll)', () => {
    const onSwipeLeft = vi.fn()
    const onSwipeRight = vi.fn()
    const { getByTestId } = render(
      <Harness onSwipeLeft={onSwipeLeft} onSwipeRight={onSwipeRight} />,
    )

    const area = getByTestId('area')
    swipe(area, { from: { x: 100, y: 100 }, to: { x: 115, y: 400 }, dt: 120 })

    expect(onSwipeLeft).not.toHaveBeenCalled()
    expect(onSwipeRight).not.toHaveBeenCalled()
  })

  it('ignora gestos de mouse (só touch navega)', () => {
    const onSwipeLeft = vi.fn()
    const { getByTestId } = render(<Harness onSwipeLeft={onSwipeLeft} />)

    const area = getByTestId('area')
    swipe(area, {
      from: { x: 200, y: 100 },
      to: { x: 100, y: 100 },
      dt: 120,
      pointerType: 'mouse',
    })

    expect(onSwipeLeft).not.toHaveBeenCalled()
  })

  it('reconhece o swipe quando o gesto termina em pointercancel (caso mobile)', () => {
    // No mobile o navegador costuma disparar pointercancel ao fim de um pan,
    // às vezes sem coordenadas úteis. O hook deve cair na última posição vista
    // no pointermove para ainda reconhecer a direção.
    const onSwipeLeft = vi.fn()
    const { getByTestId } = render(<Harness onSwipeLeft={onSwipeLeft} />)
    const area = getByTestId('area')

    fireEvent.pointerDown(area, { pointerType: 'touch', clientX: 240, clientY: 100 })
    fireEvent.pointerMove(area, { pointerType: 'touch', clientX: 120, clientY: 104 })
    // pointercancel sem coordenadas (clientX/Y = 0): deve usar a última do move.
    const cancel = new window.PointerEvent('pointercancel', {
      bubbles: true,
      pointerType: 'touch',
    } as PointerEventInit)
    Object.defineProperty(cancel, 'timeStamp', { value: 130, configurable: true })
    area.dispatchEvent(cancel)

    expect(onSwipeLeft).toHaveBeenCalledTimes(1)
  })

  it('ignora gestos iniciados dentro de uma área data-no-swipe', () => {
    const onSwipeLeft = vi.fn()
    const onSwipeRight = vi.fn()
    const { getByTestId } = render(
      <Harness onSwipeLeft={onSwipeLeft} onSwipeRight={onSwipeRight} />,
    )

    const area = getByTestId('area')
    const child = getByTestId('carousel-child')
    // pointerdown começa no filho do carrossel; o up pode acontecer na área.
    fireEvent.pointerDown(child, { pointerType: 'touch', clientX: 200, clientY: 100 })
    const up = new window.PointerEvent('pointerup', {
      bubbles: true,
      clientX: 100,
      clientY: 100,
      pointerType: 'touch',
    } as PointerEventInit)
    Object.defineProperty(up, 'timeStamp', { value: 120, configurable: true })
    area.dispatchEvent(up)

    expect(onSwipeLeft).not.toHaveBeenCalled()
    expect(onSwipeRight).not.toHaveBeenCalled()
  })
})
