import "dotenv/config"
import type { SignatureAlgorithm } from "hono/utils/jwt/jwa"
import z4 from "zod/v4"

const envSchema = z4.object({
  NODE_ENV: z4.enum(['DEVELOPMENT', 'PRODUCTION']).default('DEVELOPMENT'),
  PORT: z4.coerce.number().default(3000),

  DATABASE_URL: z4.string(),

  BCRYPT_SALT_ROUNDS: z4.coerce.number().default(12),
  JWT_SECRET: z4.string().min(10),
  JWT_ALGORITHM: z4.enum(['HS256', 'HS384', 'ES256', 'ES384', 'ES512'] as SignatureAlgorithm[]).default('HS256'),
  TOKEN_TTL_DAYS: z4.coerce.number().int().positive().default(30),
  ACCESS_TOKEN_TTL_MINUTES: z4.coerce.number().int().positive().default(15),
  REFRESH_TOKEN_TTL_DAYS: z4.coerce.number().int().positive().default(30),

  SUPERADMIN_NAME: z4.string().trim().min(1).optional(),
  SUPERADMIN_EMAIL: z4.string().trim().toLowerCase().pipe(z4.email()).optional(),
  SUPERADMIN_PASSWORD: z4.string().min(8, 'SUPERADMIN_PASSWORD minimal 8 karakter').optional()
})

const result = envSchema.safeParse(process.env)

if (!result.success) {
  console.error('❌ ENV CONFIG ERROR\n')

  for (const issue of result.error.issues) {
    console.error(
      `- ${issue.path.join('.')}: ${issue.message}`
    )
  }

  console.error('\n👉 Perbaiki file .env sebelum menjalankan aplikasi.\n')
  process.exit(1)
}

export const env = result.data
