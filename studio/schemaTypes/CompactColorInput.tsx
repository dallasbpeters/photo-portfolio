import {ChevronDownIcon} from '@sanity/icons/ChevronDown'
import {ChevronUpIcon} from '@sanity/icons/ChevronUp'
import {Box, Button, Card, Flex, Stack, Text} from '@sanity/ui'
import {useState} from 'react'
import {type InputProps, type ObjectInputProps, type SchemaType, unset} from 'sanity'

/*
 * Every `color` field (sanity-plugin-color-input) starts closed: one row with
 * the current swatch and hex. "Change" opens the full picker below it; "Clear"
 * empties the field, so the page falls back to its default color.
 * From austin-leads-platform (src/sanity/components/compact-color-input.jsx).
 */

interface ColorValue {
  alpha?: number
  css?: string
  hex?: string
  hex2?: string
  isGradient?: boolean
}

/** True for a `color` field, or a type built on `color`. */
export function isColorField(props: InputProps): props is ObjectInputProps {
  for (let type: SchemaType | undefined = props.schemaType; type; type = type.type) {
    if (type.name === 'color' && type.jsonType === 'object') {
      return true
    }
  }
  return false
}

const swatchBackground = (value?: ColorValue) =>
  value?.isGradient && value.css ? value.css : value?.hex || 'transparent'

const labelOf = (value?: ColorValue) => {
  if (!value?.hex) return 'No color'
  if (value.isGradient && value.hex2) {
    return `${value.hex.toUpperCase()} → ${value.hex2.toUpperCase()}`
  }
  const alpha =
    typeof value.alpha === 'number' && value.alpha < 1 ? ` · ${Math.round(value.alpha * 100)}%` : ''
  return `${value.hex.toUpperCase()}${alpha}`
}

export function CompactColorInput(props: ObjectInputProps) {
  const value = props.value as ColorValue | undefined
  const {onChange, readOnly} = props
  const [open, setOpen] = useState(false)
  return (
    <Stack gap={3}>
      <Card padding={2} radius={2} border>
        <Flex align="center" gap={3}>
          <span
            aria-hidden
            style={{
              flex: 'none',
              width: '2rem',
              height: '2rem',
              borderRadius: '0.375rem',
              background: swatchBackground(value),
              boxShadow: value?.hex
                ? 'inset 0 0 0 1px var(--card-border-color, rgb(128 128 128 / 40%))'
                : 'none',
              outline: value?.hex
                ? 'none'
                : '1px dashed var(--card-muted-fg-color, rgb(128 128 128 / 60%))',
              outlineOffset: '-1px',
            }}
          />
          <Box flex={1}>
            <Text size={1} muted={!value?.hex} style={{fontVariantNumeric: 'tabular-nums'}}>
              {labelOf(value)}
            </Text>
          </Box>
          {value?.hex && !readOnly ? (
            <Button
              mode="bleed"
              tone="critical"
              fontSize={1}
              padding={2}
              text="Clear"
              onClick={() => {
                onChange(unset())
                setOpen(false)
              }}
            />
          ) : null}
          <Button
            mode="ghost"
            fontSize={1}
            padding={2}
            text={open ? 'Done' : 'Change'}
            iconRight={open ? ChevronUpIcon : ChevronDownIcon}
            onClick={() => setOpen((current) => !current)}
            aria-expanded={open}
          />
        </Flex>
      </Card>
      {open ? props.renderDefault(props) : null}
    </Stack>
  )
}
