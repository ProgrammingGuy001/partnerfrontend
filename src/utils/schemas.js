import { z } from 'zod';

const phoneSchema = z
  .string()
  .min(1, 'Type your mobile number')
  .transform((value) => value.replace(/[\s()+-]/g, ''))
  .transform((value) => value.length === 12 && value.startsWith('91') ? value.slice(2) : value)
  .pipe(z.string().regex(/^[6-9]\d{9}$/, 'Type all 10 digits of your mobile number'));

// Any script's letters: a partner using the app in Hindi may type their name in Devanagari.
const nameSchema = (emptyMessage) => z
  .string()
  .trim()
  .min(1, emptyMessage)
  .min(2, 'Type at least 2 letters')
  .max(50, 'Use 50 letters or fewer')
  .regex(/^[\p{L}\p{M}\s'.-]+$/u, 'Use letters only');

const pincodeSchema = z
  .string()
  .min(1, 'Type your pincode')
  .regex(/^[1-9]\d{5}$/, 'Type all 6 digits of your pincode');

export const loginSchema = z.object({
  phoneNumber: phoneSchema,
});

export const registerSchema = z.object({
  phoneNumber: phoneSchema,
  firstName: nameSchema('Type your first name'),
  lastName: nameSchema('Type your surname'),
  city: z.string().min(1, 'Type your city').max(100, 'Use a shorter city name'),
  pincode: pincodeSchema,
  isInternal: z.boolean().optional().default(false),
});

export const otpSchema = z.object({
  otp: z
    .string()
    .length(6, 'Type all 6 digits')
    .regex(/^\d{6}$/, 'Use numbers only'),
});
