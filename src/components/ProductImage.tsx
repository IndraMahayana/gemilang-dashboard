import { useEffect, useState } from 'react'
import { Package } from 'lucide-react'
import { getDisplayImageUrl } from '../lib/imageUrl'

export default function ProductImage({ src, alt, className }: {
  src: string | null | undefined
  alt: string
  className: string
}) {
  const imageUrl = getDisplayImageUrl(src)
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const imageFailed = failedUrl === imageUrl

  useEffect(() => {
    if (failedUrl && failedUrl !== imageUrl) setFailedUrl(null)
  }, [failedUrl, imageUrl])

  return (
    <span className={className}>
      {imageUrl && !imageFailed
        ? <img src={imageUrl} alt={alt} onError={() => setFailedUrl(imageUrl)} />
        : <Package size={18} aria-label={alt} />}
    </span>
  )
}
