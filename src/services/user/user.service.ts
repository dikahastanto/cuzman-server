import bcrypt from "bcrypt"
import { or } from "@prisma/orm-postgres/orm-client"
import { HTTPException } from "hono/http-exception"
import { StatusCodes } from "http-status-codes"
import { env } from "@/lib/env"
import { db, prismaORM, type DbTransaction } from "@/prisma/db"
import { buildPaginationMeta, getPaginationOffset } from "@/schemas/pagination.schema"
import {
  EnumUserStatus,
  type UserCreateValue,
  type UserEditValue,
  type UserListQueryValue,
  type UserResetPasswordValue,
  type UserStatusValue
} from "@/schemas/user.schema"
import { EnumUserRole, type UserRole } from "@/types/Auth"

const USER_FIELDS = ['id', 'name', 'email', 'role', 'isActive', 'mustChangePassword', 'createdAt'] as const

interface IUserRow {
  id: string
  name: string
  email: string
  role: UserRole
  isActive: boolean
  mustChangePassword: boolean
  createdAt: string
}

const toUser = (user: IUserRow) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  isActive: user.isActive,
  mustChangePassword: user.mustChangePassword,
  createdAt: user.createdAt
})

const notFound = () => new HTTPException(StatusCodes.NOT_FOUND, {
  message: 'User tidak ditemukan'
})

const badRequest = (message: string) => new HTTPException(StatusCodes.BAD_REQUEST, { message })

const escapeLike = (value: string) => value.replace(/[\\%_]/g, '\\$&')

const assertEmailAvailable = async (tx: DbTransaction, email: string, exceptUserId?: string) => {
  const existing = await tx.orm.public.User.where({ email }).select('id').first()

  if (existing && existing.id !== exceptUserId) throw badRequest('Email sudah digunakan')
}

const assertOtherActiveSuperAdmin = async (tx: DbTransaction, userId: string, message: string) => {
  const superAdmins = await tx.orm.public.User
    .where({ role: EnumUserRole.SUPERADMIN, isActive: true })
    .select('id')
    .forUpdate()
    .all()

  if (!superAdmins.some((admin) => admin.id !== userId)) throw badRequest(message)
}

const findUserForUpdate = async (tx: DbTransaction, userId: string) => {
  const user = await tx.orm.public.User.where({ id: userId }).forUpdate().first()

  if (!user) throw notFound()

  return user
}

export const listUserService = async (query: UserListQueryValue) => {
  let users = prismaORM.User.where((u) => u.id.isNotNull())

  if (query.search) {
    const pattern = `%${escapeLike(query.search)}%`
    users = users.where((u) => or(u.name.ilike(pattern), u.email.ilike(pattern)))
  }

  if (query.role) users = users.where({ role: query.role })

  if (query.status) users = users.where({ isActive: query.status === EnumUserStatus.active })

  const [rows, { total }] = await Promise.all([
    users
      .select(...USER_FIELDS)
      .orderBy([(u) => u.createdAt.desc(), (u) => u.id.desc()])
      .limit(query.limit)
      .offset(getPaginationOffset(query))
      .all(),
    users.aggregate((a) => ({ total: a.count() }))
  ])

  return { data: rows.map(toUser), pagination: buildPaginationMeta(query, total) }
}

export const createUserService = async (data: UserCreateValue) => {
  const password = await bcrypt.hash(data.password, env.BCRYPT_SALT_ROUNDS)

  const user = await db.transaction(async (tx) => {
    await assertEmailAvailable(tx, data.email)

    return tx.orm.public.User.create({
      name: data.name,
      email: data.email,
      password,
      role: data.role,
      mustChangePassword: true
    })
  })

  return toUser(user)
}

export const editUserService = async (data: UserEditValue, userId: string, actorId: string) => {
  const user = await db.transaction(async (tx) => {
    const current = await findUserForUpdate(tx, userId)
    const isDemotion = current.role === EnumUserRole.SUPERADMIN && data.role !== EnumUserRole.SUPERADMIN

    if (isDemotion && userId === actorId) {
      throw badRequest('Anda tidak dapat menurunkan role akun Anda sendiri')
    }

    if (isDemotion && current.isActive) {
      await assertOtherActiveSuperAdmin(tx, userId, 'Minimal harus ada 1 superadmin aktif')
    }

    await assertEmailAvailable(tx, data.email, userId)

    return tx.orm.public.User
      .where({ id: userId })
      .update({ name: data.name, email: data.email, role: data.role })
  })

  if (!user) throw notFound()

  return toUser(user)
}

export const resetUserPasswordService = async (data: UserResetPasswordValue, userId: string) => {
  const password = await bcrypt.hash(data.password, env.BCRYPT_SALT_ROUNDS)

  const user = await db.transaction(async (tx) => {
    const current = await findUserForUpdate(tx, userId)

    return tx.orm.public.User
      .where({ id: userId })
      .update({ password, mustChangePassword: true, tokenVersion: current.tokenVersion + 1 })
  })

  if (!user) throw notFound()

  return toUser(user)
}

export const updateUserStatusService = async (data: UserStatusValue, userId: string, actorId: string) => {
  const user = await db.transaction(async (tx) => {
    const current = await findUserForUpdate(tx, userId)

    if (data.isActive === current.isActive) return current

    if (data.isActive) {
      return tx.orm.public.User.where({ id: userId }).update({ isActive: true })
    }

    if (userId === actorId) throw badRequest('Anda tidak dapat menonaktifkan akun Anda sendiri')

    if (current.role === EnumUserRole.SUPERADMIN) {
      await assertOtherActiveSuperAdmin(tx, userId, 'Minimal harus ada 1 superadmin aktif')
    }

    return tx.orm.public.User
      .where({ id: userId })
      .update({ isActive: false, tokenVersion: current.tokenVersion + 1 })
  })

  if (!user) throw notFound()

  return toUser(user)
}
