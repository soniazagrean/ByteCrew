# Authentication

Students register with their `@stud.ubbcluj.ro` email. Every new account is a `student`; see
"Admins" below for how someone becomes an admin.

## Endpoints

| Endpoint | Body | Success | Errors |
|---|---|---|---|
| `POST /auth/register` | `email`, `password` (8-72 chars), optional `studyYear`, `specialization` | 201 `AuthResponse` | 400 invalid fields, 409 email taken |
| `POST /auth/login` | `email`, `password` | 200 `AuthResponse` | 401 `Invalid email or password.` |
| `POST /auth/refresh` | `refreshToken` | 200 `AuthResponse` (new tokens) | 401 |
| `POST /auth/logout` | `refreshToken` | 204 | none |
| `GET /auth/me` | (access token) | 200 `User` | 401 |

`AuthResponse` = `{ user, accessToken, refreshToken, expiresIn }`. Types: `frontend/types/user.ts`.

- **Access token**: send as `Authorization: Bearer <accessToken>`. Valid 15 minutes.
- **Refresh token**: valid 7 days and **single use**: `/auth/refresh` returns a new pair and the old
  refresh token stops working. Replaying an already used refresh token logs that user out on every device.

## Protecting your endpoints (backend)

```ts
import { UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard)              // on one route, or on the whole controller
@Get('mine')
findMine(@CurrentUser() user: AuthUser) {
  return this.service.findForUser(user.id);   // user = { id, email, role }
}
```

No module import is needed: `AuthModule` is global. Without a valid access token the route answers 401.
In tests, override nothing: sign a token with `TokensService.issueTokens(...)` or mock `TokensService.verifyAccessToken`.

## Admins

Registration never accepts a `role`. Locally, make a user admin with `npx prisma studio` (in `backend/`):
open `User`, set `role` to `admin`, save, then log in again (the role is read from the token).
Later: an initial admin from the seed script (BYT-53) and role changes from the admin panel (BYT-124).
