import type { SelectItem } from '@awell-health/design-system'
import type { Option } from '../../../types'
import {
  multiValueToSelectItems,
  optionsToSelectItems,
  selectValueToOptions,
  selectValueToSingleValue,
  singleValueToSelectItem,
} from './selectAdapters'

const makeOption = (partial: Partial<Option>): Option =>
  ({
    __typename: 'Option',
    id: 'id-default',
    label: 'label-default',
    value: 0,
    value_string: '0',
    ...partial,
  } as Option)

// Two options that intentionally share the same `value` but differ in `id`/`label`.
// This is the scenario that used to display the wrong label.
const duplicateValueOptions: Option[] = [
  makeOption({ id: 'id-1', label: 'Label 1', value: 'x' as unknown as number }),
  makeOption({ id: 'id-2', label: 'Label 2', value: 'x' as unknown as number }),
]

// Two options sharing the deprecated numeric `value` default (-1, as for any
// option without a real numeric code) but with distinct `value_string` --
// their real, stable codes. This is AWL-6843: resolving/submitting a
// dropdown answer by `value` alone cannot tell these two apart.
const collidingValueOptions: Option[] = [
  makeOption({
    id: 'opt-a',
    label: 'Option A',
    value: -1,
    value_string: 'OPTION_A',
  }),
  makeOption({
    id: 'opt-b',
    label: 'Option B',
    value: -1,
    value_string: 'OPTION_B',
  }),
]

describe('selectAdapters', () => {
  describe('optionsToSelectItems', () => {
    it('keys each SelectItem by the unique option id, not its value', () => {
      const items = optionsToSelectItems(duplicateValueOptions)
      expect(items.map((i) => i.value)).toEqual(['id-1', 'id-2'])
      expect(items.map((i) => i.label)).toEqual(['Label 1', 'Label 2'])
      // The real option (with its value) is preserved in metadata.
      expect(items[0].metadata).toBe(duplicateValueOptions[0])
      expect(items[1].metadata).toBe(duplicateValueOptions[1])
    })

    it('falls back to the value when an option has no id', () => {
      const [item] = optionsToSelectItems([
        makeOption({ id: undefined as unknown as string, value: 42 }),
      ])
      expect(item.value).toBe('42')
    })
  })

  describe('multiValueToSelectItems', () => {
    it('keys each SelectItem by the unique option id', () => {
      const items = multiValueToSelectItems(duplicateValueOptions)
      expect(items.map((i) => i.value)).toEqual(['id-1', 'id-2'])
    })

    it('returns an empty array for nullish / non-array input', () => {
      expect(multiValueToSelectItems(undefined)).toEqual([])
    })
  })

  describe('singleValueToSelectItem', () => {
    it('resolves the correct option by its stable value_string, even when options share the deprecated numeric value', () => {
      const item = singleValueToSelectItem('OPTION_B', collidingValueOptions)
      expect(item?.value).toBe('opt-b')
      expect(item?.label).toBe('Option B')
    })

    it('still resolves a resumed answer stored as the legacy numeric value, for a properly-coded option', () => {
      const numericallyCodedOptions: Option[] = [
        makeOption({
          id: 'opt-266',
          label: 'Addiction Medicine',
          value: 266,
          value_string: '266',
        }),
        makeOption({
          id: 'opt-269',
          label: 'Allergy and Immunology',
          value: 269,
          value_string: '269',
        }),
      ]
      const item = singleValueToSelectItem(269, numericallyCodedOptions)
      expect(item?.value).toBe('opt-269')
      expect(item?.label).toBe('Allergy and Immunology')
    })

    it('returns undefined for empty / missing values', () => {
      expect(
        singleValueToSelectItem(undefined, collidingValueOptions)
      ).toBeUndefined()
      expect(singleValueToSelectItem('', collidingValueOptions)).toBeUndefined()
      expect(
        singleValueToSelectItem(
          'missing' as unknown as number,
          collidingValueOptions
        )
      ).toBeUndefined()
    })

    it('falls back to matching by value when an option has no value_string at all', () => {
      const optionsMissingValueString: Option[] = [
        {
          ...makeOption({ id: 'opt-x', label: 'Option X', value: 42 }),
          value_string: undefined as unknown as string,
        },
      ]
      const item = singleValueToSelectItem(42, optionsMissingValueString)
      expect(item?.value).toBe('opt-x')
      expect(item?.label).toBe('Option X')
    })
  })

  describe('selectValueToSingleValue', () => {
    it('returns the option value_string from metadata, not the deprecated numeric value', () => {
      const item: SelectItem<Option> = {
        value: 'opt-b',
        label: 'Option B',
        metadata: collidingValueOptions[1],
      }
      expect(selectValueToSingleValue(item)).toBe('OPTION_B')
    })

    it('returns an empty string for arrays / nullish input', () => {
      expect(selectValueToSingleValue(null)).toBe('')
      expect(selectValueToSingleValue([])).toBe('')
    })

    it('falls back to the value when the metadata option has no value_string at all', () => {
      const optionMissingValueString = {
        ...makeOption({ id: 'opt-x', label: 'Option X', value: 42 }),
        value_string: undefined as unknown as string,
      }
      const item: SelectItem<Option> = {
        value: 'opt-x',
        label: 'Option X',
        metadata: optionMissingValueString,
      }
      expect(selectValueToSingleValue(item)).toBe('42')
    })
  })

  describe('selectValueToOptions', () => {
    it('recovers the full options from metadata', () => {
      const items = optionsToSelectItems(duplicateValueOptions)
      expect(selectValueToOptions(items)).toEqual(duplicateValueOptions)
    })
  })
})
