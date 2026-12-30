import logo from '@/assets/logo.webp'
import mark from '@/assets/mark.webp'

export function BrandMark({ height = 36, compact = false }) {
  return (
    <picture className="flex shrink-0">
      {compact ? <source media="(max-width: 440px)" srcSet={mark} /> : null}
      <img
        src={logo}
        style={{ height, width: 'auto', maxWidth: 'none' }}
        alt="Speechomania"
        draggable="false"
      />
    </picture>
  )
}
