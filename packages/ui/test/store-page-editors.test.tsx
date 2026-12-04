import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MantineProvider } from '@mantine/core'
import { describe, expect, it } from 'vitest'
import {
  hasIncompleteFaqEntries,
  StoreFaqEditor,
  StoreInfoPageEditor,
  StorePageLanguagePicker,
  type StoreFaqEditorLabels,
  type StoreInfoPageEditorLabels,
} from '../src/editors/store-pages.js'

const pageLabels: StoreInfoPageEditorLabels = {
  statusPublished: 'Published',
  statusBuiltIn: 'Built-in text',
  builtInNotice: 'Buyers see the built-in text.',
  startFromBuiltIn: 'Start from built-in text',
  resetToBuiltIn: 'Use built-in text',
  preview: 'Preview',
  titleLabel: 'Title',
  introLabel: 'Intro',
  bodyLabel: 'Body',
  blankHint: 'Leave blank to use the built-in text.',
  replaceTitle: 'Replace?',
  replaceBody: 'Replace text?',
  replaceConfirm: 'Replace',
  resetTitle: 'Reset?',
  resetBody: 'Reset text?',
  resetConfirm: 'Reset',
  cancel: 'Cancel',
}

const faqLabels: StoreFaqEditorLabels = {
  statusBuiltIn: 'Built-in FAQ',
  statusHidden: 'Hidden',
  statusPublished: (groups, questions) => `${groups} groups, ${questions} questions`,
  builtInNotice: 'Buyers see the built-in FAQ.',
  hiddenNotice: 'The FAQ is hidden.',
  startFromBuiltIn: 'Start from built-in FAQ',
  addGroup: 'Add Group',
  hideFaq: 'Hide FAQ',
  resetToBuiltIn: 'Use built-in FAQ',
  preview: 'Preview',
  groupTitle: 'Group Title',
  question: position => `Question ${position}`,
  answer: 'Answer',
  addQuestion: 'Add Question',
  questionRequired: 'Enter a question',
  answerRequired: 'Enter an answer',
  groupTitleRequired: 'Enter a group title',
  moveGroupUp: 'Move group up',
  moveGroupDown: 'Move group down',
  removeGroup: 'Remove group',
  moveQuestionUp: 'Move question up',
  moveQuestionDown: 'Move question down',
  removeQuestion: 'Remove question',
  replaceTitle: 'Replace?',
  replaceBody: 'Replace FAQ?',
  replaceConfirm: 'Replace',
  hideTitle: 'Hide?',
  hideBody: 'Hide FAQ?',
  hideConfirm: 'Hide',
  resetTitle: 'Reset?',
  resetBody: 'Reset FAQ?',
  resetConfirm: 'Reset',
  removeGroupTitle: 'Remove?',
  removeGroupBody: 'Remove group?',
  removeGroupConfirm: 'Remove',
  cancel: 'Cancel',
}

const render = (node: ReturnType<typeof createElement>) => renderToStaticMarkup(createElement(MantineProvider, null, node))
const noop = () => {}

describe('store page editors', () => {
  it('shows built-in text as placeholders and hands the body to the host editor', () => {
    const bodies: string[] = []
    const html = render(createElement(StoreInfoPageEditor, {
      heading: 'About',
      language: 'en-US',
      value: {},
      onChange: noop,
      defaults: { title: 'About Us', intro: 'Default intro', sections: [] },
      labels: pageLabels,
      previewHref: '/about',
      renderBodyEditor: ({ resetKey, label }) => { bodies.push(resetKey); return createElement('div', null, label) },
    }))
    expect(html).toContain('Built-in text')
    expect(html).toContain('placeholder="About Us"')
    expect(html).toContain('placeholder="Default intro"')
    expect(html).toContain('Buyers see the built-in text.')
    expect(html).not.toContain('Use built-in text')
    expect(bodies).toEqual(['en-US:0:0'])
  })

  it('marks a page with its own text as published and offers a reset', () => {
    const html = render(createElement(StoreInfoPageEditor, {
      heading: 'Privacy',
      language: 'zh-CN',
      value: { title: '隐私' },
      onChange: noop,
      defaults: { title: 'Privacy Policy', intro: '', sections: [] },
      labels: pageLabels,
      renderBodyEditor: () => null,
    }))
    expect(html).toContain('Published')
    expect(html).toContain('Use built-in text')
    expect(html).toContain('2/160')
    expect(html).toContain('Leave blank to use the built-in text.')
  })

  it('shows the three FAQ states', () => {
    const base = { heading: 'FAQ', onChange: noop, defaults: [], labels: faqLabels }
    expect(render(createElement(StoreFaqEditor, { ...base, value: undefined }))).toContain('Buyers see the built-in FAQ.')
    expect(render(createElement(StoreFaqEditor, { ...base, value: [] }))).toContain('The FAQ is hidden.')
    const custom = render(createElement(StoreFaqEditor, {
      ...base,
      showErrors: true,
      value: [{ title: 'Orders', items: [{ question: 'Where?', answer: '' }] }],
    }))
    expect(custom).toContain('1 groups, 1 questions')
    expect(custom).toContain('Enter an answer')
  })

  it('flags half-filled FAQ entries', () => {
    expect(hasIncompleteFaqEntries(undefined)).toBe(false)
    expect(hasIncompleteFaqEntries([{ title: 'A', items: [{ question: 'q', answer: 'a' }, { question: '', answer: '' }] }])).toBe(false)
    expect(hasIncompleteFaqEntries([{ title: 'A', items: [{ question: 'q', answer: ' ' }] }])).toBe(true)
    expect(hasIncompleteFaqEntries([{ title: ' ', items: [{ question: 'q', answer: 'a' }] }])).toBe(true)
  })

  it('marks customized languages in the picker', () => {
    const html = render(createElement(StorePageLanguagePicker, {
      label: 'Language',
      customizedLabel: 'has custom text',
      value: 'en-US',
      onChange: noop,
      options: [{ value: 'en-US', label: 'English', customized: true }, { value: 'zh-CN', label: '简体中文' }],
    }))
    expect(html.match(/has custom text/g)).toHaveLength(1)
  })
})
