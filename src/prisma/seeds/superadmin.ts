import bcrypt from "bcrypt"
import { env } from "@/lib/env"
import { prismaORM } from "@/prisma/db"
import { EnumUserRole } from "@/types/Auth"

export const superAdminSeed = async () => {
  const { SUPERADMIN_NAME, SUPERADMIN_EMAIL, SUPERADMIN_PASSWORD } = env

  if (!SUPERADMIN_NAME || !SUPERADMIN_EMAIL || !SUPERADMIN_PASSWORD) {
    throw new Error('SUPERADMIN_NAME, SUPERADMIN_EMAIL, dan SUPERADMIN_PASSWORD wajib diisi di .env')
  }

  const existing = await prismaORM.User.where({ email: SUPERADMIN_EMAIL }).select('id').first()

  if (existing) {
    console.log(`⏭️  Superadmin ${SUPERADMIN_EMAIL} sudah ada, dilewati`)
    return
  }

  await prismaORM.User.create({
    name: SUPERADMIN_NAME,
    email: SUPERADMIN_EMAIL,
    password: await bcrypt.hash(SUPERADMIN_PASSWORD, env.BCRYPT_SALT_ROUNDS),
    role: EnumUserRole.SUPERADMIN
  })

  console.log(`✅ Superadmin ${SUPERADMIN_EMAIL} dibuat`)
}
