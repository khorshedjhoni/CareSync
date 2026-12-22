export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function buildExactCaseInsensitiveRegex(value: string): RegExp {
  return new RegExp(`^\\s*${escapeRegex(value.trim())}\\s*$`, "i");
}
