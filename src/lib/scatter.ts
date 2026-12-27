/** A repeatable stand-in for a random number from 0 to 1, so scenery always looks the same. */
export function scatter(i: number, j: number): number {
  const value = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return value - Math.floor(value);
}
