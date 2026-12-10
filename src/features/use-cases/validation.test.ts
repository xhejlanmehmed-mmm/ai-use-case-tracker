import { describe, expect, it } from 'vitest'
import { parseHours, validateAiTool, validateProblem, validateTitle } from './validation'

describe('use case validation', () => {
  it('requires a title of at most 200 characters', () => {
    expect(validateTitle('   ')).not.toBeNull()
    expect(validateTitle('a'.repeat(201))).not.toBeNull()
    expect(validateTitle('Good title')).toBeNull()
  })

  it('requires a problem of at most 5000 characters', () => {
    expect(validateProblem('')).not.toBeNull()
    expect(validateProblem('a'.repeat(5001))).not.toBeNull()
    expect(validateProblem('It is slow')).toBeNull()
  })

  it('accepts only the five known AI tools', () => {
    for (const tool of ['ChatGPT', 'Claude', 'Copilot', 'Gemini', 'Other']) {
      expect(validateAiTool(tool)).toBeNull()
    }
    expect(validateAiTool('Bard')).not.toBeNull()
    expect(validateAiTool('')).not.toBeNull()
  })

  it('parses hours: zero and decimals are fine, negatives and junk are not', () => {
    expect(parseHours('0')).toEqual({ ok: true, hours: 0 })
    expect(parseHours(' 2.5 ')).toEqual({ ok: true, hours: 2.5 })
    expect(parseHours('').ok).toBe(false)
    expect(parseHours('-1').ok).toBe(false)
    expect(parseHours('abc').ok).toBe(false)
    expect(parseHours('Infinity').ok).toBe(false)
  })
})
