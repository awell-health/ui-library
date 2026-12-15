import type { Option } from '../../../types'
import type { SelectItem, SelectValue } from '@awell-health/design-system'

/**
 * A SelectItem's `value` is used by the underlying react-select as the option's identity
 * (and React key). We key on the option's unique `id` — not its `value` — so that options
 * sharing the same `value` but different `label`s are still distinguishable. The real answer
 * value is preserved in `metadata` (see `selectValueToSingleValue` / `selectValueToOptions`).
 */
export const optionsToSelectItems = (
  options: Option[]
): SelectItem<Option>[] =>
  options.map((option) => ({
    value: String(option.id ?? option.value),
    label: option.label,
    metadata: option,
  }))

export const multiValueToSelectItems = (
  value: Option[] | undefined
): SelectItem<Option>[] => {
  if (!value || !Array.isArray(value)) return []
  return value.map((option) => ({
    value: String(option.id ?? option.value),
    label: option.label,
    metadata: option,
  }))
}

/**
 * The option's real, stable code. `value_string` is always this (server-side
 * it's just `String(value)`), but falls back to the deprecated numeric
 * `value` if a consumer's own GraphQL selection doesn't request
 * `value_string` -- better to behave like before this fix than to silently
 * submit/match nothing.
 */
const getOptionCode = (option: Option): string =>
  option.value_string ?? String(option.value ?? '')

export const singleValueToSelectItem = (
  value: number | string | undefined,
  options: Option[]
): SelectItem<Option> | undefined => {
  if (value === undefined || value === '') return undefined
  // Match on the option's code, not its deprecated `value`: `value` defaults
  // to -1 for any option without a real numeric code, so options sharing
  // that default are indistinguishable by `value` alone. Comparing as
  // strings also keeps a resumed answer stored under the old numeric
  // `value` working.
  const option = options.find((opt) => getOptionCode(opt) === String(value))
  if (!option) return undefined
  return {
    value: String(option.id ?? option.value),
    label: option.label,
    metadata: option,
  }
}

export const selectValueToOptions = (selected: SelectValue): Option[] => {
  if (!selected) return []
  const items = Array.isArray(selected)
    ? (selected as SelectItem<Option>[])
    : [selected as SelectItem<Option>]
  return items
    .map((item) => item.metadata)
    .filter((m): m is Option => m !== undefined)
}

export const selectValueToSingleValue = (selected: SelectValue): string => {
  if (!selected || Array.isArray(selected)) return ''
  const item = selected as SelectItem<Option>
  return item.metadata ? getOptionCode(item.metadata) : ''
}
