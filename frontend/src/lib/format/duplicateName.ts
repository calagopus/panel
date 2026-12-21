const COPY_SUFFIX = ' (copy)';

export function duplicateName(name: string, maxLength?: number): string {
  if (maxLength === undefined) return `${name}${COPY_SUFFIX}`;

  return `${name.slice(0, Math.max(0, maxLength - COPY_SUFFIX.length))}${COPY_SUFFIX}`.slice(0, maxLength);
}
