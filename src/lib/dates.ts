const formatter = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  // A frontmatter date is midnight UTC. Formatting it in US local time would show the day before.
  timeZone: 'UTC',
});

/** Format a date for readers, e.g. "December 26, 2026". */
export function formatDate(date: Date): string {
  return formatter.format(date);
}
