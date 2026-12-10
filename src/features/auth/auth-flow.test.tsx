import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { fake } from '../../test/fake-supabase'
import { logIn, renderApp } from '../../test/render-app'

const home = () => screen.findByRole('heading', { name: 'My AI use cases' })

describe('authentication flow', () => {
  it('shows the log in page to a visitor and validates empty input', async () => {
    const user = renderApp()
    await user.click(await screen.findByRole('button', { name: 'Log in' }))
    expect(screen.getByText('Enter your email address.')).toBeTruthy()
    expect(screen.getByText('Enter your password.')).toBeTruthy()
    expect(fake.callsTo('signIn')).toHaveLength(0)
  })

  it('shows a friendly error for a wrong password', async () => {
    fake.addUser('ann@x.test', 'correct-horse-1', { full_name: 'Ann Lee', department_id: 'd-it' })
    const user = renderApp()
    await logIn(user, 'ann@x.test', 'wrong-password')
    expect(await screen.findByText(/incorrect email or password/i)).toBeTruthy()
  })

  it('logs in, shows the profile, and logs out', async () => {
    fake.addUser('ann@x.test', 'correct-horse-1', { full_name: 'Ann Lee', department_id: 'd-it' })
    const user = renderApp()
    await logIn(user, 'ann@x.test', 'correct-horse-1')
    expect(await home()).toBeTruthy()
    expect(screen.getAllByText('Employee').length).toBeGreaterThan(0)

    await user.click(screen.getByRole('button', { name: 'Log out' }))
    expect(await screen.findByRole('button', { name: 'Log in' })).toBeTruthy()
  })

  it('keeps Log out usable after logging out and back in', async () => {
    fake.addUser('ann@x.test', 'correct-horse-1', { full_name: 'Ann Lee', department_id: 'd-it' })
    const user = renderApp()
    await logIn(user, 'ann@x.test', 'correct-horse-1')
    await user.click(await screen.findByRole('button', { name: 'Log out' }))
    await logIn(user, 'ann@x.test', 'correct-horse-1')
    const logOut = await screen.findByRole('button', { name: 'Log out' })
    expect((logOut as HTMLButtonElement).disabled).toBe(false)
  })

  it('sign-up sends only full_name as metadata (never a role) and asks to check email', async () => {
    fake.confirmationRequired = true
    const user = renderApp()
    await user.click(await screen.findByRole('button', { name: 'Create an account' }))
    await user.type(screen.getByLabelText('Full name'), 'Cy Dee')
    await user.type(screen.getByLabelText('Email'), 'cy@x.test')
    await user.type(screen.getByLabelText('Password'), 'long-enough-1')
    await user.click(screen.getByRole('button', { name: /create account|sign up/i }))

    expect(await screen.findByText('Check your email')).toBeTruthy()
    const [, , options] = fake.callsTo('signUp')[0] as [string, string, { data: Record<string, unknown> }]
    expect(Object.keys(options.data)).toEqual(['full_name'])
    expect(fake.session).toBeNull()
  })

  it('shows a friendly error for a duplicate email', async () => {
    fake.addUser('cy@x.test', 'whatever-123')
    const user = renderApp()
    await user.click(await screen.findByRole('button', { name: 'Create an account' }))
    await user.type(screen.getByLabelText('Full name'), 'Cy Dee')
    await user.type(screen.getByLabelText('Email'), 'cy@x.test')
    await user.type(screen.getByLabelText('Password'), 'long-enough-1')
    await user.click(screen.getByRole('button', { name: /create account|sign up/i }))
    expect((await screen.findAllByText(/already exists/i)).length).toBeGreaterThan(0)
  })

  it('makes a user without a department pick one, then continues', async () => {
    fake.addUser('bob@x.test', 'correct-horse-2', { full_name: 'Bob Stone' })
    const user = renderApp()
    await logIn(user, 'bob@x.test', 'correct-horse-2')
    await user.selectOptions(await screen.findByLabelText('Department'), 'HR')
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await home()).toBeTruthy()
    const [, , payload] = fake.callsTo('updateProfile')[0] as [string, string, Record<string, unknown>]
    expect(Object.keys(payload)).toEqual(['department_id'])
  })

  it('shows an error with retry when the profile cannot load', async () => {
    fake.addUser('ann@x.test', 'correct-horse-1', { full_name: 'Ann Lee', department_id: 'd-it' })
    fake.profileError = 'boom'
    const user = renderApp()
    await logIn(user, 'ann@x.test', 'correct-horse-1')
    expect(await screen.findByText(/boom/)).toBeTruthy()

    fake.profileError = null
    await user.click(screen.getByRole('button', { name: /try again/i }))
    await waitFor(() => expect(screen.getByRole('heading', { name: 'My AI use cases' })).toBeTruthy())
  })
})
