import {Select} from '@sanity/ui'
import {type StringInputProps, set, unset, useFormValue} from 'sanity'

interface Option {
  title?: string
  value?: string
}

/**
 * A Framer enum prop: a menu of the options the component itself lists,
 * which the site builder stores beside the value (framerProp.options).
 */
export function EnumInput(props: StringInputProps) {
  const {onChange, path, value, readOnly, elementProps} = props
  const options = (useFormValue([...path.slice(0, -1), 'options']) ?? []) as Option[]
  return (
    <Select
      {...elementProps}
      disabled={readOnly}
      onChange={(event) => {
        const next = event.currentTarget.value
        onChange(next ? set(next) : unset())
      }}
      value={value ?? ''}
    >
      <option value="">Component default</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.title ?? option.value}
        </option>
      ))}
    </Select>
  )
}
