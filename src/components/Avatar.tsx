import type { Character } from '../types'

export function Avatar({ character, size = 38 }: { character: Pick<Character, 'name' | 'avatarHue' | 'portraitUrl'>; size?: number }) {
  const initials = character.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
  return (
    <div
      className="avatar"
      style={{
        width: size,
        height: size,
        backgroundImage: character.portraitUrl ? `url(${character.portraitUrl})` : undefined,
        backgroundColor: character.portraitUrl ? undefined : `hsl(${character.avatarHue} 42% 32%)`,
      }}
      title={character.name}
    >
      {character.portraitUrl ? null : initials}
    </div>
  )
}
