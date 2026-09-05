import { DestroyRef, Injectable, NgZone, Signal, inject, signal } from '@angular/core';

/**
 * Relógio compartilhado da página inteira.
 *
 * Tudo que depende de "hoje" — prazo, atraso, validade da reserva, multa em
 * aberto — lê daqui. Existe **um único** `setInterval` para a aplicação toda,
 * ligado quando o primeiro componente assina e desligado quando o último sai.
 *
 * Além de economizar temporizadores, isso resolve o problema que interessa: a
 * página inteira usa o mesmo "agora". Cada componente chamando `Date.now()` por
 * conta própria produziria uma tela em que o prazo de um card e a multa da
 * linha ao lado foram calculados em instantes diferentes.
 *
 * O intervalo roda com `runOutsideAngular`; a detecção de mudança só é
 * acordada quando o valor de fato muda.
 */
const TICK_MS = 30_000;

@Injectable({ providedIn: 'root' })
export class NowService {
  private zone = inject(NgZone);
  private timer: ReturnType<typeof setInterval> | null = null;
  private subscribers = 0;

  /** Milissegundos de "agora". 30s é bastante: o vertical trabalha em dia. */
  private readonly value = signal(Date.now());

  /** Sinal somente-leitura de "agora". */
  readonly now = this.value.asReadonly();

  private start() {
    if (this.timer !== null) return;
    this.zone.runOutsideAngular(() => {
      this.timer = setInterval(() => {
        const ms = Date.now();
        this.zone.run(() => this.value.set(ms));
      }, TICK_MS);
    });
  }

  private stop() {
    if (this.timer === null) return;
    clearInterval(this.timer);
    this.timer = null;
  }

  /**
   * Liga o relógio enquanto o componente que chamou estiver vivo e devolve o
   * sinal de "agora". Chamar de um contexto de injeção.
   */
  attach(): Signal<number> {
    const destroyRef = inject(DestroyRef);
    this.subscribers++;
    this.value.set(Date.now());
    this.start();
    destroyRef.onDestroy(() => {
      this.subscribers--;
      if (this.subscribers <= 0) {
        this.subscribers = 0;
        this.stop();
      }
    });
    return this.now;
  }
}
