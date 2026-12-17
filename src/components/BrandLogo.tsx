import { useState } from 'react'
import { Boxes } from 'lucide-react'

export default function BrandLogo({ className = '' }: { className?: string }) {
  const [logoAvailable, setLogoAvailable] = useState(true)

  if (!logoAvailable) {
    return (
      <div className={`brand ${className}`}>
        <div className="brand-mark"><Boxes size={21} strokeWidth={2.2} /></div>
        <div className="brand-copy"><strong>Gemilang</strong><span>meubel &amp; electronic</span></div>
      </div>
    )
  }

  return (
    <div className={`brand ${className}`}>
      <img className="brand-logo-image" src="/logo.webp" alt="Logo Gemilang" onError={() => setLogoAvailable(false)} />
      <div className="brand-copy"><strong>Gemilang</strong><span>meubel &amp; electronic</span></div>
    </div>
  )
}
