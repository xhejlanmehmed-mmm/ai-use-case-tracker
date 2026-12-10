import { describe, expect, it } from 'vitest'
import { validateEmail, validateFullName, validateNewPassword } from './validation'

describe('auth validation', () => {
  it('checks the name', () => {
    expect(validateFullName(' ')).not.toBeNull()
    expect(validateFullName('a'.repeat(201))).not.toBeNull()
    expect(validateFullName('Ann Lee')).toBeNull()
  })

  it('checks the email shape', () => {
    expect(validateEmail('')).not.toBeNull()
    expect(validateEmail('nope')).not.toBeNull()
    expect(validateEmail('ann@example.com')).toBeNull()
  })

  it('requires a password of 8 to 72 characters', () => {
    expect(validateNewPassword('short')).not.toBeNull()
    expect(validateNewPassword('x'.repeat(73))).not.toBeNull()
    expect(validateNewPassword('long-enough-1')).toBeNull()
  })
})
