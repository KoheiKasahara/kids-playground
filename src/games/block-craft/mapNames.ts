export const MAP_NAME_LENGTH = 24

export function readMapName(value: unknown) {
  if (typeof value === 'string' && value.length <= MAP_NAME_LENGTH) return value.trim() || undefined
}
