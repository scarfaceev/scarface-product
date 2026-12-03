-- Remove customer authentication tables only.
-- Business, enquiry, product, installation, job, CMS, and notification data remain unchanged.
DROP TABLE IF EXISTS "EmailVerificationToken";
DROP TABLE IF EXISTS "PasswordResetToken";
DROP TABLE IF EXISTS "AuthSession";
DROP TABLE IF EXISTS "OAuthIdentity";
DROP TABLE IF EXISTS "User";
DROP TYPE IF EXISTS "AuthProvider";
