export const EnumProjectRole = {
  owner: 'owner',
  member: 'member'
} as const

export type ProjectRole = (typeof EnumProjectRole)[keyof typeof EnumProjectRole]

export interface IProjectAccess {
  id: string
  ownerId: string
  myRole: ProjectRole
}
