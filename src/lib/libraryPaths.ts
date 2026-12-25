export const LIBRARY_KINDS = ['characters', 'personas', 'images'] as const
export type LibraryKind = (typeof LIBRARY_KINDS)[number]

export function isLibraryKind(value: string): value is LibraryKind {
  return (LIBRARY_KINDS as readonly string[]).includes(value)
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
}

export function libraryFolderName(name: string, id: string): string {
  const slug = slugify(name) || 'item'
  const shortId = id.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8) || 'id'
  return `${slug}-${shortId}`
}

export function libraryItemPath(kind: LibraryKind, folder: string): string {
  return `library/${kind}/${folder}`
}

export function isSafeLibraryId(id: string): boolean {
  return /^[a-zA-Z0-9._-]+$/.test(id) && !id.includes('..')
}
