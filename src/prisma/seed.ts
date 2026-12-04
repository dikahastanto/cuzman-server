import { db } from "@/prisma/db"
import { superAdminSeed } from "@/prisma/seeds/superadmin"

const main = async () => {
  console.log('🌱 Mulai seeding...')

  try {
    await superAdminSeed()
    console.log('✅ Seeding selesai')
  } finally {
    await db.close()
  }
}

main().catch((error) => {
  console.error('❌ Seeding gagal:', error)
  process.exitCode = 1
})
