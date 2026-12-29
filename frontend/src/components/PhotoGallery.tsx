import { useEffect, useState } from 'react'
import Modal from './Modal'
import PhotoLightbox from './PhotoLightbox'
import { Loading, ErrorState, EmptyState } from './StateViews'
import { getGalleryPhotos } from '../api/client'
import type { GalleryPhoto } from '../types'

interface PhotoGalleryProps {
  open: boolean
  onClose: () => void
}

// Modal da galeria de fotos de consumo (ver GET /stats/photos). Ao abrir, busca
// as fotos e mostra as miniaturas numa grade de duas colunas; cada miniatura é
// clicável para abrir o lightbox: a foto selecionada vira `selected` e o
// PhotoLightbox a exibe ampliada (fecha ao limpar a seleção).
export default function PhotoGallery({ open, onClose }: PhotoGalleryProps) {
  const [photos, setPhotos] = useState<GalleryPhoto[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  // Foto selecionada para o lightbox; null quando ele está fechado.
  const [selected, setSelected] = useState<GalleryPhoto | null>(null)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setLoading(true)
    setError(false)
    getGalleryPhotos()
      .then((data) => {
        if (cancelled) return
        setPhotos(data)
      })
      .catch(() => {
        if (cancelled) return
        setError(true)
      })
      .finally(() => {
        if (cancelled) return
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [open])

  return (
    <>
      <Modal open={open} title="Galeria de fotos" onClose={onClose}>
        {loading ? (
          <Loading message="Carregando fotos…" />
        ) : error ? (
          <ErrorState message="Não foi possível carregar as fotos." />
        ) : photos.length === 0 ? (
          <EmptyState message="Nenhuma foto ainda." />
        ) : (
          <ul className="grid grid-cols-2 gap-3">
            {photos.map((photo) => (
              <li key={photo.id}>
                <button
                  type="button"
                  className="block w-full overflow-hidden rounded-lg border border-monster-border focus:outline-none focus:ring-2 focus:ring-monster-accent"
                  onClick={() => setSelected(photo)}
                  aria-label={`Ver foto de ${photo.monster_name}`}
                >
                  <img
                    src={photo.photo_data}
                    alt={`Foto de ${photo.monster_name}`}
                    className="aspect-square w-full object-cover"
                    loading="lazy"
                  />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Modal>

      {/* Lightbox irmão do Modal (não filho) para cobrir a tela inteira por
          cima da galeria; clicar numa miniatura o abre, limpar a seleção fecha. */}
      <PhotoLightbox photo={selected} onClose={() => setSelected(null)} />
    </>
  )
}
