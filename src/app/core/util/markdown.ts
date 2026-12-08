import hljs from 'highlight.js/lib/core';
import java from 'highlight.js/lib/languages/java';
import javascript from 'highlight.js/lib/languages/javascript';
import python from 'highlight.js/lib/languages/python';
import xml from 'highlight.js/lib/languages/xml';
import json from 'highlight.js/lib/languages/json';
import bash from 'highlight.js/lib/languages/bash';
import sql from 'highlight.js/lib/languages/sql';
import { Marked } from 'marked';

// Seulement les langages utiles (le cœur de highlight.js seul pèse peu, chaque langage ajoute quelques Ko)
hljs.registerLanguage('java', java);
hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('python', python);
hljs.registerLanguage('xml', xml);
hljs.registerLanguage('json', json);
hljs.registerLanguage('bash', bash);
hljs.registerLanguage('sql', sql);

function echapper(texte: string): string {
  return texte.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * Bloc de code : coloré par highlight.js quand le langage est connu (js, java, python, xml...),
 * sinon texte brut échappé. Les classes `hljs-*` passent le nettoyage d'Angular (attribut class).
 */
const marqueur = new Marked({
  gfm: true,
  breaks: false,
  async: false,
  renderer: {
    code({ text, lang }) {
      const langage = (lang ?? '').trim().split(/\s+/)[0].toLowerCase();
      const code = text.replace(/\n$/, '');
      if (langage && hljs.getLanguage(langage)) {
        const html = hljs.highlight(code, { language: langage, ignoreIllegals: true }).value;
        return `<pre><code class="hljs language-${echapper(langage)}">${html}</code></pre>\n`;
      }
      return `<pre><code>${echapper(code)}</code></pre>\n`;
    },
  },
});

/**
 * Markdown vers HTML. Le résultat est destiné à `[innerHTML]` : Angular le nettoie
 * (scripts, gestionnaires d'événements, URLs dangereuses) avant l'insertion, ce qui compte
 * parce que le contenu des paquets vient de fichiers qu'on ne maîtrise pas à 100 %.
 */
export function rendreMarkdown(source: string): string {
  return marqueur.parse(source, { async: false });
}

/** Markdown en ligne (code, gras, italique) sans bloc : pour les énoncés et les options. */
export function rendreMarkdownEnLigne(source: string): string {
  return marqueur.parseInline(source, { async: false });
}
