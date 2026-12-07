# Supabase email templates

Branded HTML for the auth emails. Supabase keeps templates in the dashboard, so these files are the source of truth: edit here, then paste into
**Authentication > Email Templates** (Message body, source view) and set the subject shown in each file's header comment.

| File | Dashboard template |
| --- | --- |
| `confirm-signup.html` | Confirm sign up |
| `invite.html` | Invite user |
| `magic-link.html` | Magic link or OTP |
| `change-email.html` | Change email address |
| `reset-password.html` | Reset password |
| `reauthentication.html` | Reauthentication (shows a 6-digit code, no link) |

The link templates point at `/auth/confirm` ([route](../../app/auth/confirm/route.ts)), which verifies the token on the server and continues to `next`.
`{{ .SiteURL }}` must be your real address (Authentication > URL Configuration).
