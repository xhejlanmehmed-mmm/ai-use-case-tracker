import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { fake } from '../../test/fake-supabase'
import { logIn, renderApp } from '../../test/render-app'

function setUp() {
  const ann = fake.addUser('ann@x.test', 'correct-horse-1', { full_name: 'Ann Lee', department_id: 'd-it' })
  const maya = fake.addUser('maya@x.test', 'correct-horse-3', { full_name: 'Maya Mgr', role: 'manager', department_id: 'd-hr' })
  fake.addUseCase({ user_id: ann, title: 'Meeting notes', department_id: 'd-it', hours_saved_per_week: 2 })
  fake.addUseCase({ user_id: ann, title: 'Code review bot', status: 'Testing', department_id: 'd-it', hours_saved_per_week: 5, manager_comment: 'Try one repo' })
  fake.addUseCase({ user_id: maya, title: 'Policy drafting', department_id: null, hours_saved_per_week: 3 })
}

async function logInAsManager() {
  const user = renderApp()
  await logIn(user, 'maya@x.test', 'correct-horse-3')
  await screen.findByRole('heading', { name: 'Review use cases' })
  return user
}

const cardFor = (title: string) => screen.getByText(title).closest('li') as HTMLElement

describe('manager review', () => {
  it('shows every use case with its submitter, plus a summary', async () => {
    setUp()
    await logInAsManager()
    expect(screen.getByText('Meeting notes')).toBeTruthy()
    expect(screen.getByText(/Maya Mgr \(you\)/)).toBeTruthy()
    expect(screen.getAllByText(/Ann Lee/).length).toBeGreaterThan(0)
    expect(screen.getByText(/Showing 3 of 3 use cases/).textContent).toContain('10 hours saved per week')
  })

  it('filters by status, by "No department", and by search', async () => {
    setUp()
    const user = await logInAsManager()
    // The filter bar comes first; every card also has its own Status select.
    const statusFilter = screen.getAllByLabelText('Status')[0]
    await user.selectOptions(statusFilter, 'Testing')
    expect(screen.getByText(/Showing 1 of 3/)).toBeTruthy()

    await user.selectOptions(statusFilter, '')
    await user.selectOptions(screen.getByLabelText('Department'), 'No department')
    expect(screen.getByText('Policy drafting')).toBeTruthy()
    expect(screen.queryByText('Meeting notes')).toBeNull()

    await user.selectOptions(screen.getByLabelText('Department'), '')
    await user.type(screen.getByLabelText('Search'), 'zzz')
    expect(screen.getByText('No use cases match these filters.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(screen.getByText(/Showing 3 of 3/)).toBeTruthy()
  })

  it('saves a review sending only status and manager_comment, trimmed', async () => {
    setUp()
    const user = await logInAsManager()
    const card = within(cardFor('Meeting notes'))
    expect((card.getByRole('button', { name: 'Save review' }) as HTMLButtonElement).disabled).toBe(true)

    await user.selectOptions(card.getByLabelText('Status'), 'In use')
    await user.type(card.getByLabelText('Comment for the submitter'), '  Great work  ')
    await user.click(card.getByRole('button', { name: 'Save review' }))

    expect(await screen.findByText('Review saved.')).toBeTruthy()
    const [, payload] = fake.callsTo('updateUseCase')[0] as [string, Record<string, unknown>]
    expect(payload).toEqual({ status: 'In use', manager_comment: 'Great work' })
  })

  it('stores a cleared comment as NULL', async () => {
    setUp()
    const user = await logInAsManager()
    const card = within(cardFor('Code review bot'))
    await user.clear(card.getByLabelText('Comment for the submitter'))
    await user.click(card.getByRole('button', { name: 'Save review' }))
    await waitFor(() => expect(fake.callsTo('updateUseCase')).toHaveLength(1))
    expect((fake.callsTo('updateUseCase')[0][1] as Record<string, unknown>).manager_comment).toBeNull()
  })

  it('gives managers a "My use cases" tab showing only their own', async () => {
    setUp()
    const user = await logInAsManager()
    await user.click(screen.getByRole('button', { name: 'My use cases' }))
    expect(await screen.findByRole('heading', { name: 'My AI use cases' })).toBeTruthy()
    expect(screen.getByText('Policy drafting')).toBeTruthy()
    expect(screen.queryByText('Meeting notes')).toBeNull()
  })

  it('shows analytics totals and breakdowns', async () => {
    setUp()
    const user = await logInAsManager()
    await user.click(screen.getByRole('button', { name: 'Analytics' }))
    expect(await screen.findByText('By department')).toBeTruthy()
    expect(screen.getByText('No department')).toBeTruthy()
    expect(screen.getByText('By AI tool').closest('section')?.textContent).toContain('Gemini0 h · 0 use cases')
    expect(screen.getByText('Hours saved per week').closest('div')?.textContent).toContain('10')
  })

  it('shows employees no review or analytics screens', async () => {
    setUp()
    const user = renderApp()
    await logIn(user, 'ann@x.test', 'correct-horse-1')
    await screen.findByRole('heading', { name: 'My AI use cases' })
    expect(screen.queryByRole('navigation', { name: 'Sections' })).toBeNull()
    expect(screen.queryByText('Review use cases')).toBeNull()
  })
})
