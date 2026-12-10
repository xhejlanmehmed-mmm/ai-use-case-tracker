// In-memory stand-in for the Supabase client, used by tests (see setup.ts).
// It mimics only what the app calls. It does NOT enforce Row Level Security: the real
// permission rules are tested by supabase/tests/security_tests.sql.
import type { Session } from '@supabase/supabase-js'

type Row = Record<string, unknown>
type Listener = (event: string, session: Session | null) => void
type Query = {
  table: string
  op: 'select' | 'insert' | 'update' | 'delete'
  filters: [string, unknown][]
  payload: Row | null
}
type Call = [string, ...unknown[]]

const listeners = new Set<Listener>()
const authError = (code: string, message: string) => ({ code, message, name: 'AuthApiError' })
const emit = (event: string, session: Session | null) => listeners.forEach((l) => l(event, session))

type FakeUser = { id: string; password: string }

class FakeState {
  session: Session | null = null
  users: Record<string, FakeUser> = {}
  profiles: Record<string, Row> = {}
  useCases: Row[] = []
  departments: { id: string; name: string }[] = []
  calls: Call[] = []
  seq = 0
  confirmationRequired = false
  departmentsError: string | null = null
  profileError: string | null = null
  insertError: string | null = null

  reset() {
    this.session = null
    this.users = {}
    this.profiles = {}
    this.useCases = []
    this.calls = []
    this.seq = 0
    this.confirmationRequired = false
    this.departmentsError = null
    this.profileError = null
    this.insertError = null
    this.departments = [
      { id: 'd-fin', name: 'Finance' },
      { id: 'd-hr', name: 'HR' },
      { id: 'd-it', name: 'IT' },
      { id: 'd-legal', name: 'Legal' },
    ]
  }

  addUser(email: string, password: string, profile: Row = {}): string {
    const id = `u${++this.seq}`
    this.users[email] = { id, password }
    this.profiles[id] = { id, full_name: null, role: 'employee', department_id: null, ...profile }
    return id
  }

  addUseCase(row: Row): void {
    this.useCases.push({
      id: `uc${++this.seq}`,
      problem: 'A problem',
      ai_tool: 'Claude',
      department_id: null,
      hours_saved_per_week: 1,
      status: 'Idea',
      manager_comment: null,
      created_at: new Date(1e12 + this.seq * 1000).toISOString(),
      ...row,
    })
  }

  callsTo(name: string): Call[] {
    return this.calls.filter((call) => call[0] === name)
  }
}

export const fake = new FakeState()
fake.reset()

function departmentOf(id: unknown) {
  return fake.departments.find((department) => department.id === id)
}

function runUseCases(query: Query) {
  const matches = (row: Row) => query.filters.every(([column, value]) => row[column] === value)
  if (query.op === 'insert') {
    fake.calls.push(['insertUseCase', query.payload])
    if (fake.insertError) return { data: null, error: { message: fake.insertError } }
    fake.addUseCase({ user_id: fake.session?.user.id, ...query.payload })
    return { data: null, error: null }
  }
  const mine = fake.useCases.filter(matches)
  if (query.op === 'update') {
    fake.calls.push(['updateUseCase', query.payload])
    mine.forEach((row) => Object.assign(row, query.payload))
    return { data: mine.map((row) => ({ id: row.id })), error: null }
  }
  if (query.op === 'delete') {
    fake.useCases = fake.useCases.filter((row) => !matches(row))
    return { data: mine.map((row) => ({ id: row.id })), error: null }
  }
  const rows = [...mine]
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .map((row) => {
      const department = departmentOf(row.department_id)
      const submitter = fake.profiles[String(row.user_id)]
      return {
        ...row,
        departments: department ? { name: department.name } : null,
        profiles: submitter ? { full_name: submitter.full_name } : null,
      }
    })
  return { data: rows, error: null }
}

function run(query: Query) {
  if (query.table === 'use_cases') return runUseCases(query)
  if (query.table === 'departments') {
    if (fake.departmentsError) return { data: null, error: { message: fake.departmentsError } }
    return { data: fake.departments, error: null }
  }
  const id = query.filters.find(([column]) => column === 'id')?.[1]
  const row = fake.profiles[String(id)]
  if (query.op === 'update') {
    if (!row) return { data: [], error: null }
    fake.calls.push(['updateProfile', id, query.payload])
    Object.assign(row, query.payload)
    return { data: [{ id }], error: null }
  }
  if (fake.profileError) return { data: null, error: { message: fake.profileError } }
  if (!row) return { data: null, error: null }
  const department = departmentOf(row.department_id)
  return { data: { ...row, departments: department ? { name: department.name } : null }, error: null }
}

const client = {
  auth: {
    onAuthStateChange(callback: Listener) {
      listeners.add(callback)
      queueMicrotask(() => callback('INITIAL_SESSION', fake.session))
      return { data: { subscription: { unsubscribe: () => listeners.delete(callback) } } }
    },
    async signInWithPassword({ email, password }: { email: string; password: string }) {
      fake.calls.push(['signIn', email])
      const user = fake.users[email]
      if (!user || user.password !== password) {
        return { data: {}, error: authError('invalid_credentials', 'Invalid login credentials') }
      }
      fake.session = { user: { id: user.id, email } } as Session
      emit('SIGNED_IN', fake.session)
      return { data: { session: fake.session }, error: null }
    },
    async signUp({
      email,
      password,
      options,
    }: {
      email: string
      password: string
      options?: { data?: { full_name?: string } }
    }) {
      fake.calls.push(['signUp', email, options])
      if (fake.users[email]) {
        return { data: {}, error: authError('user_already_exists', 'User already registered') }
      }
      const id = fake.addUser(email, password, { full_name: options?.data?.full_name ?? null })
      if (fake.confirmationRequired) return { data: { session: null, user: { id } }, error: null }
      fake.session = { user: { id, email } } as Session
      emit('SIGNED_IN', fake.session)
      return { data: { session: fake.session, user: fake.session.user }, error: null }
    },
    async signOut() {
      fake.calls.push(['signOut'])
      fake.session = null
      emit('SIGNED_OUT', null)
      return { error: null }
    },
  },
  from(table: string) {
    const query: Query = { table, op: 'select', filters: [], payload: null }
    const builder = {
      select: () => builder,
      order: () => builder,
      maybeSingle: () => builder,
      eq(column: string, value: unknown) {
        query.filters.push([column, value])
        return builder
      },
      insert(payload: Row) {
        query.op = 'insert'
        query.payload = payload
        return builder
      },
      update(payload: Row) {
        query.op = 'update'
        query.payload = payload
        return builder
      },
      delete() {
        query.op = 'delete'
        return builder
      },
      then(resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) {
        return Promise.resolve(run(query)).then(resolve, reject)
      },
    }
    return builder
  },
}

export const supabase = client
export const configProblems: string[] = []
export const requireSupabase = () => client
