import { z } from 'zod';

export const emailSchema = z.object({
  email: z.string().trim().pipe(z.email()),
});
export const credentialsSchema = emailSchema.extend({
  password: z.string().min(1, 'Enter your password.'),
});
export type Credentials = z.infer<typeof credentialsSchema>;
export const passwordMinimum = 8;
export const passwordSchema = z
  .object({
    password: z.string().min(passwordMinimum, 'Use at least 8 characters.'),
    confirmation: z.string(),
  })
  .refine(data => data.password === data.confirmation, {
    path: ['confirmation'],
    message: 'Passwords must match.',
  });
export const registrationSchema = passwordSchema.safeExtend(emailSchema.shape);
