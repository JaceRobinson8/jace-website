// Connects the chart's numbers to the page. The elements are in src/components/ResultsChart.astro.
import { axisTop, buildBars, describeBin, formatPercent, GRID_LINES, type Bar } from './chart';
import type { Tally } from './sampling';
import { EXACT } from './simulation';

function setText(root: ParentNode, selector: string, text: string): void {
  const element = root.querySelector(selector);
  if (element) element.textContent = text;
}

/** The same numbers that the table shows, in one line. */
function details({ exact, battles }: Bar): string {
  return `Exact ${formatPercent(exact)} · ${battles.toLocaleString('en-US')} battles`;
}

function drawAxis(chart: HTMLElement, top: number): void {
  chart.querySelectorAll('[data-grid]').forEach((label, line) => {
    label.textContent = formatPercent((top * line) / (GRID_LINES - 1), 0);
  });
}

function drawColumns(columns: readonly HTMLElement[], bars: readonly Bar[], top: number): void {
  columns.forEach((column, bin) => {
    const bar = bars[bin];
    if (!bar) return;
    column.style.setProperty('--share', String(bar.share / top));
    column.style.setProperty('--exact', String(bar.exact / top));
    column.ariaLabel = `${describeBin(bin)}: ${formatPercent(bar.share)}. ${details(bar)}`;
  });
}

function drawTable(chart: HTMLElement, bars: readonly Bar[]): void {
  chart.querySelectorAll('tbody tr').forEach((row, bin) => {
    const bar = bars[bin];
    if (!bar) return;
    setText(row, '[data-cell="battles"]', bar.battles.toLocaleString('en-US'));
    setText(row, '[data-cell="share"]', formatPercent(bar.share));
  });
}

function drawTooltip(tooltip: HTMLElement, bin: number, bar: Bar | undefined): void {
  tooltip.hidden = !bar;
  if (!bar) return;
  tooltip.style.setProperty('--bin', String(bin));
  setText(tooltip, 'strong', formatPercent(bar.share));
  setText(tooltip, '[data-tip="result"]', describeBin(bin));
  setText(tooltip, '[data-tip="details"]', details(bar));
}

/** Call `onChange` with the bar being pointed at or focused, or -1 when there isn't one. */
function watchColumns(columns: readonly HTMLElement[], onChange: (bin: number) => void): void {
  const focusColumn = (bin: number) => {
    columns[Math.max(0, Math.min(columns.length - 1, bin))]?.focus();
  };
  columns.forEach((column, bin) => {
    for (const event of ['pointerenter', 'focus']) {
      column.addEventListener(event, () => {
        onChange(bin);
      });
    }
    for (const event of ['pointerleave', 'blur']) {
      column.addEventListener(event, () => {
        onChange(-1);
      });
    }
    // Tab reaches the chart once; the arrow keys then move between bars.
    column.addEventListener('keydown', ({ key }) => {
      if (key === 'ArrowLeft') focusColumn(bin - 1);
      if (key === 'ArrowRight') focusColumn(bin + 1);
    });
  });
}

/** Returns a function that redraws the chart. */
export function createChart(chart: HTMLElement): (tally: Tally) => void {
  const columns = [...chart.querySelectorAll<HTMLElement>('.column')];
  const tooltip = chart.querySelector<HTMLElement>('.tooltip');
  const table = chart.querySelector('details');
  let bars: Bar[] = [];
  let active = -1;

  const showTooltip = () => {
    if (tooltip) drawTooltip(tooltip, active, bars[active]);
  };
  watchColumns(columns, (bin) => {
    active = bin;
    showTooltip();
  });
  table?.addEventListener('toggle', () => {
    drawTable(chart, bars);
  });

  return (tally) => {
    bars = buildBars(tally, EXACT);
    const top = axisTop(bars);
    drawAxis(chart, top);
    drawColumns(columns, bars, top);
    showTooltip();
    if (table?.open) drawTable(chart, bars);
  };
}
