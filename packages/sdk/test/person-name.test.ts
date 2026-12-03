import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  customDisplayName,
  displayNameProblem,
  displayNameSchema,
  emailLocalPart,
  normalizeDisplayName,
  personName,
  personNameText,
} from '../src/core/person-name.js'

describe('display name validation', () => {
  it('normalizes spacing and allows clearing the name', () => {
    expect(normalizeDisplayName('  Avery\u3000\u00A0 Chen  ')).toBe('Avery Chen')
    expect(displayNameSchema.parse('   ')).toBe('')
    expect(displayNameSchema.parse('陳 小明')).toBe('陳 小明')
    expect(displayNameSchema.parse('Kaede 👨\u200D👩\u200D👧')).toBe('Kaede 👨\u200D👩\u200D👧')
  })

  it('rejects names that hide or reorder characters', () => {
    expect(displayNameProblem('bad\nname')).toBe('hidden_characters')
    expect(displayNameProblem('evil\u202Egnp.exe')).toBe('hidden_characters')
    expect(displayNameProblem('a\u200Bb')).toBe('hidden_characters')
    expect(displayNameProblem('\u3164')).toBe('hidden_characters')
    expect(displayNameProblem('\u200D')).toBe('hidden_characters')
    expect(displayNameSchema.safeParse('a'.repeat(81)).error?.issues[0]?.message).toBe('invalid_name')
    expect(z.toJSONSchema(displayNameSchema)).toMatchObject({ type: 'string', maxLength: 80 })
  })

  it('allows any visible name, including emails and titles', () => {
    for (const name of ['ceo@company.com', 'Kaede (k@example.org)', 'Support', '官方客服', '@kaede']) {
      expect(displayNameProblem(name)).toBeNull()
    }
  })
})

describe('person name resolution', () => {
  it('treats a name equal to the own email as unset and keeps any other name', () => {
    expect(customDisplayName('a@x.io', 'A@X.io ')).toBeNull()
    expect(customDisplayName('a@x.io', 'other@x.io')).toBe('other@x.io')
    expect(customDisplayName('a@x.io', '  ')).toBeNull()
    expect(customDisplayName('a@x.io', ' Avery ')).toBe('Avery')
    expect(emailLocalPart('avery.chen@x.io')).toBe('avery.chen')
  })

  it('orders the lines by context', () => {
    const named = { email: 'avery@x.io', name: 'Avery' }
    const unnamed = { email: 'avery@x.io', name: 'avery@x.io' }
    expect(personName(named, 'self')).toEqual({ primary: 'Avery', secondary: 'avery@x.io' })
    expect(personName(unnamed, 'self')).toEqual({ primary: 'avery', secondary: 'avery@x.io' })
    expect(personName(named, 'peer')).toEqual({ primary: 'Avery', secondary: 'avery@x.io' })
    expect(personName(unnamed, 'peer')).toEqual({ primary: 'avery@x.io', secondary: null })
    expect(personName(named, 'operator')).toEqual({ primary: 'avery@x.io', secondary: 'Avery' })
    expect(personName(unnamed, 'operator')).toEqual({ primary: 'avery@x.io', secondary: null })
    expect(personName({ email: null, name: null }, 'operator', 'Guest')).toEqual({ primary: 'Guest', secondary: null })
    expect(personNameText({ primary: 'Avery', secondary: 'avery@x.io' })).toBe('\u2068Avery\u2069 (\u2068avery@x.io\u2069)')
    expect(personNameText({ primary: 'avery@x.io', secondary: null })).toBe('avery@x.io')
  })
})
