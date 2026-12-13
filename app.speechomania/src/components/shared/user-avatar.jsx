import { useEffect, useState } from 'react'
import { cx } from '@/utils/cx'

const cache = new Map()
let library

const loadLibrary = () =>
  (library ??= Promise.all([import('@dicebear/core'), import('@dicebear/styles/gaze.json')]).then(
    ([core, definition]) => ({ core, style: new core.Style(definition.default) })
  ))

async function avatarUrl(seed) {
  if (!cache.has(seed)) {
    const { core, style } = await loadLibrary()
    const svg = new core.Avatar(style, { seed }).toString()
    cache.set(seed, `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`)
  }
  return cache.get(seed)
}

export function UserAvatar({ seed, name, size = 32, className }) {
  const [loaded, setLoaded] = useState(() => ({ seed, src: cache.get(seed) ?? null }))
  const src = loaded.seed === seed ? loaded.src : (cache.get(seed) ?? null)

  useEffect(() => {
    let active = true
    avatarUrl(seed).then((url) => active && setLoaded({ seed, src: url }))
    return () => {
      active = false
    }
  }, [seed])

  const classes = cx('shrink-0 rounded-full bg-[#eef0f3] object-cover', className)
  const style = { width: size, height: size }
  if (!src)
    return (
      <span
        role="img"
        aria-label={name ? `${name}'s avatar` : undefined}
        className={classes}
        style={style}
      />
    )
  return (
    <img
      src={src}
      alt={name ? `${name}'s avatar` : ''}
      width={size}
      height={size}
      className={classes}
      style={style}
    />
  )
}
