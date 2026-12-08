import { Directive, ElementRef, OnDestroy, OnInit, inject } from '@angular/core';

/**
 * Ajoute un bouton « Copier » à chaque bloc de code d'un contenu Markdown.
 * Le HTML du paquet est nettoyé par Angular (qui retire les `<button>`) : les boutons sont donc
 * créés ici avec l'API du DOM, après coup, et suivent les changements du contenu.
 */
@Directive({ selector: '[appCodeCopier]' })
export class CodeCopier implements OnInit, OnDestroy {
  private readonly hote = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private observateur?: MutationObserver;

  ngOnInit(): void {
    this.equiper();
    this.observateur = new MutationObserver(() => this.equiper());
    this.observateur.observe(this.hote, { childList: true, subtree: true });
  }

  ngOnDestroy(): void {
    this.observateur?.disconnect();
  }

  private equiper(): void {
    for (const pre of Array.from(this.hote.querySelectorAll('pre'))) {
      if (pre.querySelector(':scope > .code-copier')) continue;
      const bouton = document.createElement('button');
      bouton.type = 'button';
      bouton.className = 'code-copier';
      bouton.textContent = 'Copier';
      bouton.setAttribute('aria-label', 'Copier le code');
      bouton.addEventListener('click', () => void this.copier(pre, bouton));
      pre.prepend(bouton);
    }
  }

  private async copier(pre: HTMLElement, bouton: HTMLButtonElement): Promise<void> {
    const texte = pre.querySelector('code')?.textContent ?? '';
    try {
      await navigator.clipboard.writeText(texte);
      bouton.textContent = 'Copié ✓';
    } catch {
      bouton.textContent = 'Échec';
    }
    setTimeout(() => (bouton.textContent = 'Copier'), 1500);
  }
}
