// Connects the chart's numbers to the page. The elements are in src/components/ResultsChart.astro
// and ResultsTable.astro.
import {
  axisTop,
  buildBars,
  describeBin,
  formatPercent,
  GRID_LINES,
  MAX_BLOCKS,
  type Bar,
} from './chart';
import type { Tally } from './sampling';
import { EXACT } from './simulation';

function setText(root: ParentNode, selector: string, text: string): void {
  const element = root.querySelector(selector);
  if (element) element.textContent = text;
}

/** Battles, up to which each new one makes its bar flash. */
const FLASH_LIMIT = 16;

function countBattles(battles: number): string {
  return `${battles.toLocaleString('en-US')} ${battles === 1 ? 'battle' : 'battles'}`;
}

function details({ share, exact }: Bar): string {
  return `${formatPercent(share)} of battles · exact chance ${formatPercent(exact)}`;
}

/** Point out where the latest battle landed. */
function flash(column: HTMLElement): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const frames = [{ filter: 'brightness(1.9)' }, { filter: 'brightness(1)' }];
  column.querySelector('.bar')?.animate(frames, 900);
}

function drawAxis(chart: HTMLElement, top: number): void {
  chart.querySelectorAll('[data-grid]').forEach((label, line) => {
    label.textContent = ((top * line) / (GRID_LINES - 1)).toLocaleString('en-US');
  });
}

function drawColumns(columns: readonly HTMLElement[], bars: readonly Bar[], top: number): void {
  columns.forEach((column, bin) => {
    const bar = bars[bin];
    if (!bar) return;
    column.style.setProperty('--battles', String(Math.max(1, bar.battles)));
    column.classList.toggle('blocks', top <= MAX_BLOCKS);
    column.style.setProperty('--height', String(bar.battles / top));
    column.style.setProperty('--expected', String(bar.expected / top));
    column.ariaLabel = `${describeBin(bin)}: ${countBattles(bar.battles)}. ${details(bar)}`;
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
  setText(tooltip, 'strong', countBattles(bar.battles));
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
    // Tab reaches the chart once; the arrow keys then move between bars. Only the latest bar
    // can be reached with Tab, so that Tab and Shift+Tab both leave the chart.
    column.addEventListener('focus', () => {
      for (const other of columns) other.tabIndex = other === column ? 0 : -1;
    });
    column.addEventListener('keydown', ({ key }) => {
      if (key === 'ArrowLeft') focusColumn(bin - 1);
      if (key === 'ArrowRight') focusColumn(bin + 1);
    });
  });
}

/** Returns a function that redraws the chart and table inside `chart`. */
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
    const previous = bars;
    bars = buildBars(tally, EXACT);
    if (tally.total <= FLASH_LIMIT) {
      columns.forEach((column, bin) => {
        if ((bars[bin]?.battles ?? 0) > (previous[bin]?.battles ?? 0)) flash(column);
      });
    }
    const top = axisTop(bars);
    drawAxis(chart, top);
    drawColumns(columns, bars, top);
    showTooltip();
    if (table?.open) drawTable(chart, bars);
  };
}
