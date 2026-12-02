from django.contrib.auth.tokens import PasswordResetTokenGenerator


class EmailVerificationTokenGenerator(PasswordResetTokenGenerator):
    key_salt = "jyoti_engineering_email_verification_token_salt_v1"


email_verification_token_generator = EmailVerificationTokenGenerator()
