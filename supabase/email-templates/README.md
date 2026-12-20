# Auth email templates

Supabase Auth emails in the app's Marcador style (tokens from src/index.css,
layout from src/components/auth/AuthParts.jsx). These files are the
source of truth; Supabase does not read them. To apply, paste each one in the
Supabase dashboard: Authentication → Emails → Templates.

| File | Supabase template | Subject |
|---|---|---|
| confirm.html | Confirm signup | Confirm your email for Sandnet |
| invite.html | Invite user | You're invited to Sandnet |
| magic.html | Magic link | Your Sandnet log in link |
| email_change.html | Change email address | Confirm your new email for Sandnet |
| recovery.html | Reset password | Reset your Sandnet password |

Every button and fallback link uses `{{ .ConfirmationURL }}`, which already
carries `redirect_to` (the invite path from Signup / ForgotPassword), so the
league invite survives the email round trip. Don't build links from
`{{ .TokenHash }}` unless the app grows a `/auth/confirm` route.

The header ball is served from `public/email/ball-light.png` (light mode,
#D97706) and `public/email/ball-dark.png` (dark mode, #F5A623), at
https://sandnet.app/email/. `sandnet-logo.png` is the older brand-guide header,
kept so emails already sent keep their image.
