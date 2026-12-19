import { z } from 'zod'

export const signInSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
})

export const signUpSchema = z.object({
  fullName: z.string().trim().min(2, 'Please enter your full name.').max(120),
  email: z.string().trim().email('Please enter a valid email address.'),
  phone: z.string().trim().max(30).optional(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128),
  language: z.enum(['en', 'ha']).default('en'),
  consent: z.literal(true, {
    message: 'Caregiver consent is required to create an account.',
  }),
})

export const childSchema = z.object({
  firstName: z.string().trim().min(1, 'Child name or nickname is required.').max(80),
  lastName: z.string().trim().max(80).optional(),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date.')
    .refine((d) => new Date(d) <= new Date(), 'Date of birth cannot be in the future.')
    .refine((d) => new Date(d) >= new Date('2015-01-01'), 'Date of birth must be 2015 or later.'),
  sex: z.enum(['female', 'male', 'unspecified']),
  location: z.string().trim().max(120).optional(),
  consent: z.literal(true, {
    message: 'Caregiver consent is required before recording a child profile.',
  }),
})

export const measurementSchema = z.object({
  measurementDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date.')
    .refine((d) => new Date(d) <= new Date(), 'Measurement date cannot be in the future.'),
  weightKg: z.coerce
    .number()
    .gt(0.5, 'Weight must be greater than 0.5 kg.')
    .lte(60, 'Weight must be 60 kg or less.'),
  heightCm: z.coerce
    .number()
    .gte(30, 'Height/length must be at least 30 cm.')
    .lte(160, 'Height/length must be 160 cm or less.'),
  muacCm: z
    .union([z.literal(''), z.coerce.number().gte(6).lte(30)])
    .optional(),
  context: z.string().trim().max(60).optional(),
  notes: z.string().trim().max(500).optional(),
})

export function ageInMonths(dob: string): number {
  const birth = new Date(dob)
  const now = new Date()
  let months = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth())
  if (now.getDate() < birth.getDate()) months -= 1
  return Math.max(0, months)
}

export function formatAge(dob: string): string {
  const m = ageInMonths(dob)
  if (m < 24) return `${m} month${m === 1 ? '' : 's'}`
  const yrs = Math.floor(m / 12)
  const rem = m % 12
  return rem === 0 ? `${yrs} yr${yrs === 1 ? '' : 's'}` : `${yrs} yr ${rem} mo`
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
}
