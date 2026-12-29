// Redimensionamento de imagens no cliente, antes do upload/armazenamento.
//
// A regra de dimensionamento (`computeTargetSize`) é pura e sem dependência de
// DOM, para ser testada de forma determinística. A decodificação e o desenho
// em canvas (`fileToResizedDataUrl`) ficam isolados numa função que depende do
// browser (createImageBitmap / <img> / <canvas>).

/** Dimensões em pixels (inteiros >= 1). */
export interface Size {
  width: number
  height: number
}

/**
 * Calcula as dimensões de destino preservando a razão de aspecto, de modo que
 * o maior lado do resultado fique <= `maxEdge`. Nunca amplia: se a imagem já
 * cabe (max(w, h) <= maxEdge), devolve as dimensões originais. Os lados do
 * resultado são arredondados e garantidos como >= 1.
 *
 * Função pura. Assume `w`, `h`, `maxEdge` >= 1.
 */
export function computeTargetSize(w: number, h: number, maxEdge: number): Size {
  const longest = Math.max(w, h)

  // Não amplia imagens que já cabem no limite.
  if (longest <= maxEdge) {
    return { width: w, height: h }
  }

  const scale = maxEdge / longest
  const width = Math.max(1, Math.round(w * scale))
  const height = Math.max(1, Math.round(h * scale))
  return { width, height }
}

/**
 * Decodifica um arquivo de imagem, redimensiona para as dimensões de
 * `computeTargetSize` e devolve um data URL JPEG com a qualidade informada.
 *
 * Usa `createImageBitmap` quando disponível, com fallback para um `<img>` com
 * object URL. A Promise é rejeitada se a imagem não decodificar.
 */
export function fileToResizedDataUrl(
  file: File,
  maxEdge: number,
  quality: number,
): Promise<string> {
  return decodeImage(file).then(({ source, width, height, release }) => {
    try {
      const target = computeTargetSize(width, height, maxEdge)

      const canvas = document.createElement('canvas')
      canvas.width = target.width
      canvas.height = target.height

      const ctx = canvas.getContext('2d')
      if (!ctx) {
        throw new Error('Não foi possível obter o contexto 2D do canvas.')
      }

      ctx.drawImage(source, 0, 0, target.width, target.height)
      return canvas.toDataURL('image/jpeg', quality)
    } finally {
      release()
    }
  })
}

/** Fonte decodificada pronta para desenhar, com suas dimensões naturais. */
interface DecodedImage {
  source: CanvasImageSource
  width: number
  height: number
  /** Libera recursos (close do bitmap ou revoke do object URL). */
  release: () => void
}

function decodeImage(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === 'function') {
    return createImageBitmap(file).then((bitmap) => ({
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      release: () => bitmap.close(),
    }))
  }

  return decodeViaImgElement(file)
}

function decodeViaImgElement(file: File): Promise<DecodedImage> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()

    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth,
        height: img.naturalHeight,
        release: () => URL.revokeObjectURL(url),
      })
    }

    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Não foi possível decodificar a imagem.'))
    }

    img.src = url
  })
}
