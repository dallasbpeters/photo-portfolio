import {defineArrayMember, defineField, defineType} from 'sanity'
import {EnumInput} from './EnumInput'

/**
 * A page from the site builder, kept in step by the builder
 * (config/sanityPage.ts in the app). The builder decides which sections and
 * Framer components a page has; here you change their words, pictures and
 * settings. Adding a section or pasting a Framer component in the builder
 * adds it here, with every prop the component has.
 *
 * Props are generic on purpose: each has a kind, and only that kind's value
 * field shows. That way any Framer component works without a schema change.
 */

type PropParent = {kind?: string} | undefined

const shownFor =
  (...kinds: string[]) =>
  ({parent}: {parent?: PropParent}) =>
    !kinds.includes(parent?.kind ?? '')

const fromBuilder = 'Set by the site builder.'

const KIND_LABEL: Record<string, string> = {
  array: 'List',
  boolean: 'On or off',
  color: 'Color',
  enum: 'Choice',
  image: 'Image',
  json: 'Old format',
  link: 'Link',
  longText: 'Text',
  number: 'Number',
  object: 'Group',
  text: 'Text',
}

export const framerProp = defineType({
  name: 'framerProp',
  title: 'Property',
  type: 'object',
  fields: [
    defineField({name: 'title', type: 'string', readOnly: true, description: fromBuilder}),
    defineField({name: 'key', type: 'string', readOnly: true, hidden: true}),
    defineField({name: 'kind', type: 'string', readOnly: true, hidden: true}),
    defineField({
      name: 'options',
      type: 'array',
      readOnly: true,
      hidden: true,
      of: [
        defineArrayMember({
          type: 'object',
          name: 'option',
          fields: [
            defineField({name: 'title', type: 'string'}),
            defineField({name: 'value', type: 'string'}),
          ],
        }),
      ],
    }),
    defineField({name: 'text', title: 'Text', type: 'string', hidden: shownFor('text')}),
    defineField({
      name: 'longText',
      title: 'Text',
      type: 'text',
      rows: 4,
      hidden: shownFor('longText'),
    }),
    defineField({name: 'number', title: 'Number', type: 'number', hidden: shownFor('number')}),
    defineField({name: 'boolean', title: 'On', type: 'boolean', hidden: shownFor('boolean')}),
    defineField({
      name: 'colorValue',
      title: 'Color',
      type: 'color',
      hidden: shownFor('color'),
    }),
    defineField({
      // The color as CSS text, for colors the picker can't hold (var(), names)
      // and for older builders; shown only when the picker is empty.
      name: 'color',
      title: 'Color (CSS)',
      type: 'string',
      description: "A CSS color the picker can't show, such as var(--brand).",
      hidden: ({parent}: {parent?: {kind?: string; colorValue?: unknown}}) =>
        parent?.kind !== 'color' || Boolean(parent?.colorValue),
    }),
    defineField({
      name: 'enumValue',
      title: 'Choice',
      type: 'string',
      components: {input: EnumInput},
      hidden: shownFor('enum'),
    }),
    defineField({
      name: 'image',
      title: 'Image',
      type: 'image',
      description: 'Upload an image here, or leave it empty to use the image URL.',
      hidden: shownFor('image'),
    }),
    defineField({
      name: 'imageUrl',
      title: 'Image URL',
      type: 'url',
      hidden: shownFor('image'),
    }),
    defineField({name: 'alt', title: 'Alt text', type: 'string', hidden: shownFor('image')}),
    defineField({
      name: 'link',
      title: 'Link',
      type: 'string',
      description: 'A web address, or a path on the site such as /about.',
      hidden: shownFor('link'),
    }),
    defineField({
      name: 'fields',
      title: 'Fields',
      type: 'array',
      of: [defineArrayMember({type: 'framerProp'})],
      options: {sortable: false},
      hidden: shownFor('object'),
    }),
    defineField({
      name: 'items',
      title: 'Items',
      type: 'array',
      description: 'To add an item, duplicate one from its menu (⋯), then edit it.',
      of: [defineArrayMember({type: 'framerItem'})],
      hidden: shownFor('array'),
    }),
    defineField({
      name: 'json',
      title: 'Value (set in the site builder)',
      type: 'text',
      rows: 8,
      readOnly: true,
      description: 'Nested too deep for Sanity to show as fields. Change it in the site builder.',
      hidden: shownFor('json'),
    }),
  ],
  preview: {
    select: {
      title: 'title',
      key: 'key',
      kind: 'kind',
      media: 'image',
      text: 'text',
      longText: 'longText',
      number: 'number',
      boolean: 'boolean',
      color: 'colorValue.hex',
      link: 'link',
      imageUrl: 'imageUrl',
    },
    prepare: ({title, key, kind, media, ...values}) => {
      const shown = Object.values(values).find((v) => v !== undefined && v !== null && v !== '')
      return {
        title: title || key,
        subtitle: shown === undefined ? (KIND_LABEL[kind] ?? kind) : String(shown),
        media,
      }
    },
  },
})

export const framerItem = defineType({
  name: 'framerItem',
  title: 'Item',
  type: 'object',
  fields: [
    defineField({
      name: 'fields',
      title: 'Fields',
      type: 'array',
      of: [defineArrayMember({type: 'framerProp'})],
      options: {sortable: false},
    }),
    defineField({name: 'scalar', type: 'boolean', readOnly: true, hidden: true}),
  ],
  preview: {
    select: {
      a: 'fields.0.text',
      b: 'fields.1.text',
      c: 'fields.0.number',
      d: 'fields.0.title',
      media: 'fields.0.image',
    },
    prepare: ({a, b, c, d, media}) => ({
      title: a || b || (c === undefined ? undefined : String(c)) || d || 'Item',
      media,
    }),
  },
})

export const framerComponent = defineType({
  name: 'framerComponent',
  title: 'Framer component',
  type: 'object',
  fields: [
    defineField({name: 'name', type: 'string', readOnly: true, description: fromBuilder}),
    defineField({name: 'url', type: 'url', readOnly: true, hidden: true}),
    defineField({
      name: 'props',
      title: 'Properties',
      type: 'array',
      of: [defineArrayMember({type: 'framerProp'})],
      options: {sortable: false},
    }),
  ],
  preview: {
    select: {title: 'name', props: 'props'},
    prepare: ({title, props}) => ({
      title,
      subtitle: `${Array.isArray(props) ? props.length : 0} properties`,
    }),
  },
})

export const pageSection = defineType({
  name: 'pageSection',
  title: 'Section',
  type: 'object',
  fields: [
    defineField({name: 'placement', type: 'string', readOnly: true, description: fromBuilder}),
    defineField({name: 'eyebrow', type: 'string'}),
    defineField({name: 'heading', type: 'string'}),
    defineField({name: 'body', type: 'text', rows: 6}),
    defineField({name: 'linkLabel', title: 'Link label', type: 'string'}),
    defineField({
      name: 'href',
      title: 'Link',
      type: 'string',
      description: 'A web address, mailto: or #anchor.',
    }),
  ],
  preview: {
    select: {title: 'heading', subtitle: 'placement'},
    prepare: ({title, subtitle}) => ({title: title || 'Untitled section', subtitle}),
  },
})

export const sitePage = defineType({
  name: 'sitePage',
  title: 'Site page',
  type: 'document',
  fields: [
    defineField({name: 'title', type: 'string', readOnly: true, description: fromBuilder}),
    defineField({name: 'slug', type: 'string', readOnly: true}),
    defineField({
      name: 'liveUrl',
      title: 'Live page',
      type: 'url',
      readOnly: true,
      description: 'Where the page is public. Switch it on with Live in the site builder.',
    }),
    defineField({name: 'home', type: 'boolean', readOnly: true, hidden: true}),
    defineField({name: 'boardId', type: 'string', readOnly: true, hidden: true}),
    defineField({name: 'frameId', type: 'string', readOnly: true, hidden: true}),
    defineField({
      name: 'sections',
      type: 'array',
      of: [defineArrayMember({type: 'pageSection'})],
      options: {sortable: false},
    }),
    defineField({
      name: 'components',
      title: 'Framer components',
      type: 'array',
      of: [defineArrayMember({type: 'framerComponent'})],
      options: {sortable: false},
    }),
  ],
  preview: {
    select: {title: 'title', slug: 'slug'},
    prepare: ({title, slug}) => ({title, subtitle: slug ? `/${slug}` : 'Home'}),
  },
})
