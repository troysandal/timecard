/**
 * pointerdown/mousedown handler for a bottom bar button that opens a sheet. When focus is in a score card row, the tap
 * leaves it there, so the sheet remembers that input and puts focus back on it when it closes.
 */
export function keepRowFocus(e: Event) {
  if ((document.activeElement as HTMLElement | null)?.closest('tbody')) e.preventDefault()
}
