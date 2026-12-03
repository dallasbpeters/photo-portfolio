import {defineArrayMember, defineField, defineType} from 'sanity'

/**
 * A starter content type. Every document type here shows up in the site
 * builder's CMS tab as a read-only collection (api/_lib/sanityCms.ts), and
 * its fields bind to kit components like any other CMS field.
 *
 * Field types the builder understands: string/text, number, boolean, date,
 * datetime, url, slug, image, reference and block content.
 */
export const post = defineType({
  fields: [
    defineField({
      name: 'title',
      type: 'string',
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'slug',
      options: {source: 'title'},
      type: 'slug',
      validation: (rule) => rule.required(),
    }),
    defineField({name: 'excerpt', rows: 3, type: 'text'}),
    defineField({
      fields: [defineField({name: 'alt', title: 'Alternative text', type: 'string'})],
      name: 'coverImage',
      options: {hotspot: true},
      type: 'image',
    }),
    defineField({name: 'publishedAt', type: 'datetime'}),
    defineField({initialValue: false, name: 'featured', type: 'boolean'}),
    defineField({name: 'link', type: 'url'}),
    defineField({
      name: 'body',
      of: [defineArrayMember({type: 'block'})],
      type: 'array',
    }),
  ],
  name: 'post',
  preview: {select: {media: 'coverImage', title: 'title'}},
  title: 'Post',
  type: 'document',
})
