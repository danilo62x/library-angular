import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { NgApexchartsModule } from 'ng-apexcharts';
import type { ApexOptions } from 'apexcharts';
import { UiService } from '@app/core/services/ui.service';

/**
 * Theme-aware ng-apexcharts wrapper. Merges brand-palette + dark-mode defaults
 * with the caller's options so charts match the template.
 */
@Component({
  selector: 'app-apex-chart',
  standalone: true,
  imports: [NgApexchartsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <apx-chart
      [series]="$any(merged().series)"
      [chart]="$any(merged().chart)"
      [colors]="$any(merged().colors)"
      [grid]="$any(merged().grid)"
      [tooltip]="$any(merged().tooltip)"
      [legend]="$any(merged().legend)"
      [dataLabels]="$any(merged().dataLabels)"
      [stroke]="$any(merged().stroke)"
      [xaxis]="$any(merged().xaxis)"
      [yaxis]="$any(merged().yaxis)"
      [labels]="$any(merged().labels)"
      [fill]="$any(merged().fill)"
      [plotOptions]="$any(merged().plotOptions)"
      [responsive]="$any(merged().responsive)"
    />
  `,
})
export class ApexChartComponent {
  private ui = inject(UiService);

  readonly type = input.required<string>();
  readonly series = input.required<ApexOptions['series']>();
  readonly options = input<ApexOptions>({});
  readonly height = input<number | string>(300);

  readonly merged = computed<ApexOptions>(() => {
    const o = this.options();
    const dark = this.ui.darkMode();
    const fg = dark ? '#98a2b3' : '#667085';
    const grid = dark ? '#1f2937' : '#e4e7ec';
    return {
      // `...o` primeiro: no fim ele sobrescreveria o `chart`/`grid`/`tooltip`
      // já mesclados, trazendo de volta a barra de ferramentas e o foreColor padrão.
      ...o,
      series: this.series(),
      chart: {
        type: this.type() as any,
        height: this.height(),
        fontFamily: 'Outfit, sans-serif',
        foreColor: fg,
        toolbar: { show: false },
        zoom: { enabled: false },
        ...o.chart,
      },
      colors: o.colors ?? ['#465fff', '#12b76a', '#f79009', '#f04438', '#0ba5ec'],
      grid: { borderColor: grid, strokeDashArray: 4, ...o.grid },
      tooltip: { theme: dark ? 'dark' : 'light', ...o.tooltip },
      legend: { labels: { colors: fg }, ...o.legend },
      dataLabels: { enabled: false, ...o.dataLabels },
      stroke: { curve: 'smooth', width: 2, ...o.stroke },
      xaxis: o.xaxis ?? {},
      yaxis: o.yaxis ?? {},
      labels: o.labels ?? [],
      fill: o.fill ?? {},
      plotOptions: o.plotOptions ?? {},
      responsive: o.responsive ?? [],
    };
  });
}
