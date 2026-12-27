/** Replace Wings' legacy container markers without recursively rewriting the configured prelude. */
export function replaceContainerPrelude(line: string, prelude: string): string {
  return line.replace(/container@(pterodactyl|calagopus|regex)~/g, () => prelude);
}
