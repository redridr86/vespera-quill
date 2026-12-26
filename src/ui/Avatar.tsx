import type { AvatarPosition } from '../types'

export function Avatar({
  src,
  name,
  hue = 260,
  position,
  size = 36,
  className = 'avatar',
  title,
}: {
  src?: string
  name: string
  hue?: number
  position?: AvatarPosition
  size?: number
  className?: string
  title?: string
}) {
  const objectPosition = `${position?.x ?? 50}% ${position?.y ?? 20}%`
  return (
    <div
      className={className}
      title={title ?? name}
      style={{
        ['--hue' as string]: hue,
        width: size,
        height: size,
        overflow: 'hidden',
        padding: 0,
      }}
    >
      {src ? (
        <img src={src} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition }} />
      ) : (
        name[0] ?? '?'
      )}
    </div>
  )
}

export function avatarPositionCss(position?: AvatarPosition): string {
  return `${position?.x ?? 50}% ${position?.y ?? 20}%`
}
