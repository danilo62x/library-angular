import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { LibraryService } from './core/services/library.service';
import { UiService } from './core/services/ui.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<router-outlet />`,
})
export class AppComponent {
  // UiService aplica o tema persistido na construção.
  private ui = inject(UiService);
  private library = inject(LibraryService);

  constructor() {
    document.title = 'Acervo — Biblioteca';
    // Uma única passada na fila ao abrir: as reservas separadas que perderam a
    // validade cedem a vez antes de qualquer tela ler os dados. O "agora" é
    // resolvido aqui, uma vez, e entra como parâmetro.
    this.library.refreshHolds(Date.now());
  }
}
