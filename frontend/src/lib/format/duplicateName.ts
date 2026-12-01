export function duplicateName(name: string, maxLength?: number): string {
  const copy = `${name} (copy)`;

  return maxLength === undefined ? copy : copy.slice(0, maxLength);
}
