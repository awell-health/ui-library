import { getDropdownMenuProps } from './getDropdownMenuProps'

const mockPointer = (coarse: boolean) => {
  window.matchMedia = jest.fn().mockImplementation((query: string) => ({
    matches: query === '(pointer: coarse)' ? coarse : false,
    media: query,
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  }))
}

describe('getDropdownMenuProps', () => {
  const originalMatchMedia = window.matchMedia

  afterEach(() => {
    window.matchMedia = originalMatchMedia
  })

  it('keeps the fixed menu on desktop', () => {
    mockPointer(false)

    expect(getDropdownMenuProps()).toEqual({ menuPosition: 'fixed' })
  })

  it('positions the menu in the page and leaves scroll enabled on touch devices', () => {
    mockPointer(true)

    expect(getDropdownMenuProps()).toEqual({
      menuPosition: 'absolute',
      menuShouldBlockScroll: false,
    })
  })

  it('falls back to the desktop settings when matchMedia is unavailable', () => {
    // jsdom does not implement matchMedia; neither do some embedded webviews.
    // @ts-expect-error simulating an environment without matchMedia
    window.matchMedia = undefined

    expect(getDropdownMenuProps()).toEqual({ menuPosition: 'fixed' })
  })
})
