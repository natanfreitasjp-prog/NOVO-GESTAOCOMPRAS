// Gera GUIA-DE-USO.md a partir do conteúdo usado na tela "Guia de uso" (client/src/lib/guide.js).
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { GUIDE, WHO_LABEL } from '../../client/src/lib/guide.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 -]/g, '').trim().replace(/\s+/g, '-');

const out = [
  '# Guia de uso – Central de Gestão de Compras e Suprimentos', '',
  '> Este guia também está dentro do sistema, no menu **Gestão → Guia de uso** (ou no ícone **?** do topo).',
  '> Arquivo gerado por `npm run guia` a partir de `client/src/lib/guide.js`; edite lá para mudar os dois.', '',
  '## Índice', '',
  ...GUIDE.map((s) => `- [${s.title}](#${slug(s.title)})${s.who !== 'todos' ? ` _(${WHO_LABEL[s.who]})_` : ''}`), '',
];
for (const s of GUIDE) {
  out.push(`## ${s.title}`, '');
  if (s.who !== 'todos') out.push(`_Perfil: ${WHO_LABEL[s.who]}_`, '');
  if (s.link) out.push(`Tela: \`${s.link}\``, '');
  out.push(s.intro, '');
  s.steps.forEach((st, i) => out.push(`${i + 1}. ${st}`));
  out.push('');
  if (s.tips?.length) { s.tips.forEach((t) => out.push(`> 💡 ${t}`)); out.push(''); }
}
writeFileSync(path.join(root, 'GUIA-DE-USO.md'), out.join('\n'));
console.log('GUIA-DE-USO.md gerado com', GUIDE.length, 'seções');
