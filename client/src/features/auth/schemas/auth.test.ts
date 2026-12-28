import { expect, it } from 'vitest';
import { credentialsSchema, registrationSchema, passwordSchema } from './auth';
it('allows sign-in with an existing short password and enforces new password rules', () => {
  const login = { email: 'user@example.org', password: 'old123' };
  expect(credentialsSchema.parse(login)).toEqual(login);
  expect(
    registrationSchema.safeParse({ ...login, confirmation: login.password })
      .success,
  ).toBe(false);
  const mismatch = { password: 'new-password', confirmation: 'different' };
  expect(registrationSchema.safeParse({ ...login, ...mismatch }).success).toBe(
    false,
  );
  expect(passwordSchema.safeParse(mismatch).success).toBe(false);
});
