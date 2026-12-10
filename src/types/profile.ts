export type Role = 'employee' | 'manager'

export type Department = {
  id: string
  name: string
}

export type Profile = {
  id: string
  fullName: string | null
  role: Role
  departmentId: string | null
  departmentName: string | null
}
