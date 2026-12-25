import { useEffect, useState } from 'react'

/** Vista de una foto elegida que todavía no se sube. */
export function FotoLocal({ foto, className }: { foto: File; className?: string }) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    const nueva = URL.createObjectURL(foto)
    setUrl(nueva)
    return () => URL.revokeObjectURL(nueva)
  }, [foto])
  return <img src={url} alt="Foto elegida" className={`rounded-md border bg-white object-contain ${className ?? ''}`} />
}
