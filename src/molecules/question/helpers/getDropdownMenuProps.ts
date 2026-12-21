export interface DropdownMenuProps {
  menuPosition: 'absolute' | 'fixed'
  menuShouldBlockScroll?: boolean
}

const isTouchDevice = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(pointer: coarse)').matches

/**
 * Menu settings for dropdown questions (design-system's react-select `Select`).
 *
 * Desktop keeps `menuPosition="fixed"`.
 *
 * On touch devices the on-screen keyboard covers the bottom of the page, but
 * react-select sizes a fixed menu against `window.innerHeight`, which the
 * keyboard does not shrink. The menu then either opens underneath the keyboard
 * or flips above the input, and because design-system's `Select` blocks page
 * scroll while the menu is open, the patient cannot scroll to the options.
 * There we position the menu in the page instead (it always opens below the
 * input, never flips) and leave page scroll enabled so it can be reached.
 */
export const getDropdownMenuProps = (): DropdownMenuProps =>
  isTouchDevice()
    ? { menuPosition: 'absolute', menuShouldBlockScroll: false }
    : { menuPosition: 'fixed' }
