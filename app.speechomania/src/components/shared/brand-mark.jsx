import mark from '@/assets/mark.webp'

export function BrandMark({ size = 32, className }) {
  return (
    <img
      src={mark}
      width={size}
      height={size}
      className={className}
      alt="Speechomania"
      draggable="false"
    />
  )
}
