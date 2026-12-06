import fs from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { DefinedTranslations } from 'shared';

const { default: baseTranslations } = await import('./src/translations.ts');
const translationFiles = fs.glob('extensions/*/src/translations.ts');

for await (const path of translationFiles) {
  const identifier = path.split(/[\\/]/)[1];
  const translations = await import(pathToFileURL(path).href);

  if (
    typeof translations === 'object' &&
    translations &&
    'default' in translations &&
    translations.default instanceof DefinedTranslations
  ) {
    translations.default.namespace = identifier.replaceAll('_', '.');
    baseTranslations.mergeFrom(translations.default);
  } else {
    console.error('Invalid frontend translations', identifier, translations);
  }
}

await fs.mkdir('public/translations', { recursive: true });

for (const [namespace, data] of Object.entries(baseTranslations.subTranslations)) {
  if (namespace === '') {
    await fs.writeFile('public/translations/en.json', JSON.stringify(data, null, 2) + '\n');
    await fs.rmdir('public/translations/en').catch(() => null);
  } else {
    await fs.mkdir(`public/translations/en`, { recursive: true });
    await fs.writeFile(`public/translations/en/${namespace}.json`, JSON.stringify(data, null, 2) + '\n');
  }
}
