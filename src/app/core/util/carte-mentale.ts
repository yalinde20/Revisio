import type { IPureNode } from 'markmap-common';

/**
 * Convertit le Markdown d'une carte mentale en arbre pour markmap.
 * Le HTML est désactivé : markmap injecte le contenu des nœuds tel quel dans la page, sans le
 * nettoyage d'Angular, donc un paquet piégé pourrait exécuter du code (audit RT-01). Le Markdown
 * (listes, gras, code) reste interprété ; les balises s'affichent comme du texte.
 * La bibliothèque est chargée à la demande (elle est lourde).
 */
export async function transformerCarteMentale(markdown: string): Promise<IPureNode> {
  const { Transformer } = await import('markmap-lib');
  const transformer = new Transformer();
  transformer.md.set({ html: false });
  return transformer.transform(markdown).root;
}
