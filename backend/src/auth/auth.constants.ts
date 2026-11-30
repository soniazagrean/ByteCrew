/** Only student accounts of the university can register. */
export const ALLOWED_EMAIL_DOMAIN = 'stud.ubbcluj.ro';

export const PASSWORD_MIN_LENGTH = 8;
/** bcrypt only uses the first 72 bytes of a password. */
export const PASSWORD_MAX_LENGTH = 72;
export const BCRYPT_ROUNDS = 10;

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60; // 15 minutes
export const REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days
