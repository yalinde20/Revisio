import type { IPureNode } from 'markmap-common';
import { transformerCarteMentale } from './carte-mentale';

function contenus(noeud: IPureNode): string[] {
  return [noeud.content, ...(noeud.children ?? []).flatMap(contenus)];
}

describe('transformerCarteMentale', () => {
  it('garde la structure Markdown (listes imbriquées)', async () => {
    const racine = await transformerCarteMentale('# Cours\n\n## A\n- a1\n- a2\n\n## B');
    expect(contenus(racine)).toEqual(jasmine.arrayContaining(['Cours', 'A', 'a1', 'a2', 'B']));
  });

  it("n'interprète pas le HTML d'un paquet piégé (audit RT-01)", async () => {
    const piege =
      '# Racine\n\n## <img src=x onerror="window.__pwned=1">\n\n## <a href="javascript:window.__pwned=1">clic</a>\n\n## <svg onload="window.__pwned=1"></svg>';
    const html = contenus(await transformerCarteMentale(piege)).join('\n');
    expect(html).not.toMatch(/<(img|a|svg|script|iframe)[\s>]/i);
    expect(html).toContain('&lt;img');
  });
});
