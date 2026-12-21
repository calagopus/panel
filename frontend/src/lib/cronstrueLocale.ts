const cronstrueLocaleAliases: Record<string, string> = { pt: 'pt_BR', zh: 'zh_CN', lv: 'en' };

export function cronstrueLocale(language: string): string {
  return cronstrueLocaleAliases[language] ?? language;
}
