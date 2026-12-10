import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { fake } from '../../test/fake-supabase'
import { logIn, renderApp } from '../../test/render-app'

function setUp() {
  const ann = fake.addUser('ann@x.test', 'correct-horse-1', { full_name: 'Ann Lee', department_id: 'd-it' })
  const bob = fake.addUser('bob@x.test', 'correct-horse-2', { full_name: 'Bob', department_id: 'd-hr' })
  return { ann, bob }
}

async function openForm() {
  const user = renderApp()
  await logIn(user, 'ann@x.test', 'correct-horse-1')
  await user.click(await screen.findByRole('button', { name: 'Submit a use case' }))
  return user
}

describe('employee use cases', () => {
  it("lists only the user's own use cases, with status, comment and a missing department", async () => {
    const { ann, bob } = setUp()
    fake.addUseCase({ user_id: ann, title: 'Meeting notes', status: 'Testing', manager_comment: 'Looks promising', hours_saved_per_week: '2.50' })
    fake.addUseCase({ user_id: bob, title: 'Bobs secret' })
    const user = renderApp()
    await logIn(user, 'ann@x.test', 'correct-horse-1')

    expect(await screen.findByText('Meeting notes')).toBeTruthy()
    expect(screen.getByText('Testing')).toBeTruthy()
    expect(screen.getByText('Looks promising')).toBeTruthy()
    expect(screen.getByText('Not set')).toBeTruthy()
    expect(screen.queryByText('Bobs secret')).toBeNull()
  })

  it('shows an empty state', async () => {
    setUp()
    const user = renderApp()
    await logIn(user, 'ann@x.test', 'correct-horse-1')
    expect(await screen.findByText(/have not submitted any use cases/i)).toBeTruthy()
  })

  it('preselects the department and validates an empty form without sending anything', async () => {
    setUp()
    const user = await openForm()
    expect((await screen.findByLabelText('Department') as HTMLSelectElement).value).toBe('d-it')
    await user.click(screen.getByRole('button', { name: 'Submit use case' }))
    expect(screen.getByText('Enter a title.')).toBeTruthy()
    expect(screen.getByText('Choose the AI tool.')).toBeTruthy()
    await user.type(screen.getByLabelText('Hours saved per week'), '-3')
    await user.click(screen.getByRole('button', { name: 'Submit use case' }))
    expect(screen.getByText('Hours cannot be negative.')).toBeTruthy()
    expect(fake.callsTo('insertUseCase')).toHaveLength(0)
  })

  it('creates a use case sending only the five editable fields, trimmed', async () => {
    setUp()
    const user = await openForm()
    await user.type(await screen.findByLabelText('Title'), '  Draft emails  ')
    await user.type(screen.getByLabelText('Problem it solves'), 'Slow replies')
    await user.selectOptions(screen.getByLabelText('AI tool'), 'Claude')
    await user.type(screen.getByLabelText('Hours saved per week'), '1.5')
    await user.click(screen.getByRole('button', { name: 'Submit use case' }))

    expect(await screen.findByText('Draft emails')).toBeTruthy()
    const [, payload] = fake.callsTo('insertUseCase')[0] as [string, Record<string, unknown>]
    expect(Object.keys(payload).sort()).toEqual(['ai_tool', 'department_id', 'hours_saved_per_week', 'problem', 'title'])
    expect(payload.title).toBe('Draft emails')
    expect(payload.hours_saved_per_week).toBe(1.5)
    expect(screen.getByText('Idea')).toBeTruthy()
  })

  it('keeps the form open and shows the server error when saving fails', async () => {
    setUp()
    fake.insertError = 'permission denied'
    const user = await openForm()
    await user.type(await screen.findByLabelText('Title'), 'Draft')
    await user.type(screen.getByLabelText('Problem it solves'), 'Slow')
    await user.selectOptions(screen.getByLabelText('AI tool'), 'Gemini')
    await user.type(screen.getByLabelText('Hours saved per week'), '1')
    await user.click(screen.getByRole('button', { name: 'Submit use case' }))
    expect(await screen.findByText(/permission denied/)).toBeTruthy()
    expect(screen.getByLabelText('Title')).toBeTruthy()
  })

  it('edits a use case without ever sending status or comment', async () => {
    const { ann } = setUp()
    fake.addUseCase({ user_id: ann, title: 'Draft emails', department_id: 'd-it' })
    const user = renderApp()
    await logIn(user, 'ann@x.test', 'correct-horse-1')
    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    const hours = await screen.findByLabelText('Hours saved per week')
    await user.clear(hours)
    await user.type(hours, '4')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() => expect(screen.queryByLabelText('Title')).toBeNull())
    const [, payload] = fake.callsTo('updateUseCase')[0] as [string, Record<string, unknown>]
    expect(Object.keys(payload).sort()).toEqual(['ai_tool', 'department_id', 'hours_saved_per_week', 'problem', 'title'])
    expect(payload.hours_saved_per_week).toBe(4)
  })

  it('asks before deleting, and deletes when confirmed', async () => {
    const { ann } = setUp()
    fake.addUseCase({ user_id: ann, title: 'Draft emails' })
    const user = renderApp()
    await logIn(user, 'ann@x.test', 'correct-horse-1')
    const card = (await screen.findByText('Draft emails')).closest('li') as HTMLElement

    await user.click(within(card).getByRole('button', { name: 'Delete' }))
    await user.click(within(card).getByRole('button', { name: 'Keep it' }))
    expect(screen.getByText('Draft emails')).toBeTruthy()

    await user.click(within(card).getByRole('button', { name: 'Delete' }))
    await user.click(within(card).getByRole('button', { name: 'Yes, delete' }))
    await waitFor(() => expect(screen.queryByText('Draft emails')).toBeNull())
  })

  it('shows an error when departments cannot load', async () => {
    setUp()
    fake.departmentsError = 'boom'
    const user = renderApp()
    await logIn(user, 'ann@x.test', 'correct-horse-1')
    await user.click(await screen.findByRole('button', { name: 'Submit a use case' }))
    expect(await screen.findByText(/Could not load departments: boom/)).toBeTruthy()
  })
})
