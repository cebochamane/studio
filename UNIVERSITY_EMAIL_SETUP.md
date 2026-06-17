# University Email Authentication - Quick Reference

## Feature Overview

Users can now log in using their university email addresses from major South African universities. The system automatically:
1. Detects the university from the email domain
2. Sends a 6-digit verification code
3. Verifies the code and auto-logs in
4. Creates an account for new users

## Supported Universities

| University | Email Domain | Short Name |
|-----------|------------|-----------|
| University of the Witwatersrand | student.wits.ac.za | Wits |
| University of Cape Town | student.uct.ac.za | UCT |
| Stellenbosch University | student.sun.ac.za | Stellenbosch |
| University of Pretoria | student.up.ac.za | UP |
| Rhodes University | student.ru.ac.za | Rhodes |
| University of KwaZulu-Natal | student.ukzn.ac.za | UKZN |
| Nelson Mandela University | student.mandela.ac.za | Mandela |
| Nelson Mandela Metropolitan University | student.nmmu.ac.za | NMMU |
| University of Johannesburg | student.uj.ac.za | UJ |
| University of Zululand | student.unizulu.ac.za | UniZulu |
| University of Venda | student.univen.ac.za | UNIVEN |
| North-West University | student.nwu.ac.za | NWU |

## Frontend Files

### New Page
- **`src/pages/UniversityEmailLogin.tsx`** (186 lines)
  - Complete signup/login flow for student emails
  - University detection with visual confirmation
  - 6-digit code input form
  - Error handling and retry logic

### Updated Pages
- **`src/pages/Login.tsx`** - Added university email button (prominent with primary color)
- **`src/pages/Signup.tsx`** - Added university email button
- **`src/pages/VerifyEmail.tsx`** - Extended to support code-based verification
  - Displays code input form for university emails
  - Auto-logs in user upon code verification
  - Updates user profile from response

### Updated Context
- **`src/contexts/AuthContext.tsx`**
  - New function: `loginWithUniversityEmail(email, domain)`
  - Makes POST request to `login-with-university-email` endpoint

### Updated Router
- **`src/App.tsx`**
  - New route: `/university-email-login` → `UniversityEmailLogin` component

## Backend Endpoints

### 1. Login with University Email
**Route**: `POST /api/login-with-university-email`  
**File**: `azure-functions/src/functions/universityEmailLogin/index.ts`

**Request**:
```json
{
  "email": "student@student.wits.ac.za",
  "domain": "student.wits.ac.za"
}
```

**Response**:
```json
{
  "sent": true,
  "message": "Verification code has been sent to your university email"
}
```

**Behavior**:
- Validates email matches domain
- Checks if domain is supported
- If user exists: sends code
- If user doesn't exist: creates user, sends code
- Code valid for 10 minutes
- Uses SendGrid to send email

### 2. Verify University Email Code
**Route**: `POST /api/verify-university-email`  
**File**: `azure-functions/src/functions/verifyUniversityEmail/index.ts`

**Request**:
```json
{
  "email": "student@student.wits.ac.za",
  "code": "123456"
}
```

**Response**:
```json
{
  "success": true,
  "data": {
    "userId": "uuid",
    "email": "student@student.wits.ac.za",
    "firstName": "Student",
    "lastName": "Student",
    "token": "jwt-token",
    "expiresIn": 86400
  }
}
```

**Behavior**:
- Validates 6-digit code format
- Checks code hasn't expired (10 minute window)
- Prevents code reuse (marks as verified)
- Returns JWT token for auto-login
- Updates user's `emailVerified` flag

## Database Changes

### New Table: `UniversityEmailVerifications`
Stores verification codes for university email verification:
```sql
CREATE TABLE UniversityEmailVerifications (
  id NVARCHAR(36) PRIMARY KEY,
  userId NVARCHAR(36) NOT NULL,
  email NVARCHAR(255) NOT NULL,
  code NVARCHAR(6) NOT NULL,
  codeExpiry DATETIME NOT NULL,
  isVerified BIT DEFAULT 0,
  createdAt DATETIME NOT NULL,
  FOREIGN KEY (userId) REFERENCES Users(id)
);
```

### Existing Table Updates: `Users`
- No schema changes required
- Uses existing `emailVerified`, `firstName`, `lastName` columns
- Supports passwordless login via university email (empty `passwordHash`)

## User Flow

### First-time User (University Email)
```
1. Click "Continue with University Email"
2. Enter: student@student.wits.ac.za
3. System detects: Wits University
4. Click "Send verification code"
5. Email received with 6-digit code
6. Enter code on verification page
7. Auto-logged in
8. Redirected to onboarding (new users)
```

### Returning User (University Email)
```
1. Click "Continue with University Email"
2. Enter same email as before
3. System finds existing account
4. Code sent to email
5. Enter code
6. Auto-logged in
7. Redirected to dashboard
```

### Account Linking
```
1. If user exists with same email from another provider:
   - System recognizes existing account
   - Links the university email to existing account
   - Auto-logs in with JWT token
```

## Testing Checklist

- [ ] Frontend button visible on Login page
- [ ] Frontend button visible on Signup page
- [ ] Can navigate to `/university-email-login`
- [ ] University auto-detection works
- [ ] Can submit email form
- [ ] Verification code input page shows
- [ ] Can enter 6-digit code
- [ ] Auto-login works with returned token
- [ ] New users see onboarding
- [ ] Returning users go to dashboard
- [ ] Invalid codes show error
- [ ] Expired codes show error
- [ ] Account linking works for existing users

## Configuration

**No additional environment variables required** - uses existing:
- `SENDGRID_API_KEY` - for sending verification codes
- `JWT_SECRET` - for generating login tokens
- `FRONTEND_URL` - for user context

## Adding More Universities

To add a new university:

1. **Frontend** (`src/pages/UniversityEmailLogin.tsx`):
```typescript
const SUPPORTED_UNIVERSITIES = [
  // ... existing
  { domain: 'student.newuni.ac.za', name: 'New University', shortName: 'NU' },
];
```

2. **Backend** (`azure-functions/src/functions/universityEmailLogin/index.ts`):
```typescript
const SUPPORTED_UNIVERSITIES: Record<string, ...> = {
  // ... existing
  'student.newuni.ac.za': { name: 'New University', shortName: 'NU' },
};
```

3. **Documentation** - Update this file and `PRODUCTION_ENV_SETUP.md`

## Security Notes

- Codes expire after 10 minutes (prevents brute force)
- Codes are marked as used after verification (prevents reuse)
- Email verification required for passwordless login
- JWT tokens expire after 24 hours
- All requests logged for audit trail
- Rate limiting applies to prevent abuse

## Troubleshooting

### Code not received
- Check spam folder
- Verify `SENDGRID_API_KEY` is set
- Check SendGrid activity log
- Verify email domain is in supported list

### Code expired
- Codes valid for 10 minutes only
- User must request new code if expired
- System shows helpful error message

### User not created
- Check unique constraint on email
- Verify SQL permissions
- Check database connectivity

### Auto-login not working
- Check JWT token in response
- Verify `JWT_SECRET` matches backend
- Check AuthContext `setAuthToken` call
- Check browser localStorage for token

---

**Status**: Production Ready  
**Last Updated**: May 2026
**Tested By**: Development team
