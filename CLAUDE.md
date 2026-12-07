# api/ – S@H backend

Node.js (current LTS) · Express 5 · TypeScript (strict) · Prisma ORM + PostgreSQL · Zod · Socket.io · bcryptjs · jsonwebtoken · helmet · cors · express-rate-limit · date-fns + date-fns-tz · node-cron · razorpay · Vitest + Supertest · tsx (dev runner).

## Structure

```
api/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts                 # re-runnable; refuses to run unless DATABASE_URL is localhost/127.0.0.1
├── src/
│   ├── server.ts               # HTTP server + Socket.io; listens on 0.0.0.0:PORT (phones on the same Wi-Fi must reach it)
│   ├── app.ts                  # Express app: middleware + all routes under /api
│   ├── config/
│   │   ├── env.ts              # Zod-validated environment; exits with a clear message if something is missing
│   │   ├── pricing.ts          # PLACEHOLDER rates (paise), overnight multiplier, technician share
│   │   ├── checklist.ts        # checklist template (same items for PRE and POST)
│   │   └── labels.ts           # human labels for enums and cancel reasons
│   ├── lib/                    # prisma.ts · errors.ts · password.ts · jwt.ts · tokens.ts · time.ts · audit.ts · notify.ts
│   ├── middleware/             # auth.ts · requireRole.ts · validate.ts · rateLimit.ts · idempotency.ts · errorHandler.ts
│   ├── rules/                  # PURE business rules – no Prisma, no Express, no Date.now() (pass `now` in)
│   │   ├── bookingRules.ts
│   │   ├── statusFlow.ts
│   │   ├── assignment.ts
│   │   ├── promotion.ts
│   │   ├── locationWindow.ts
│   │   ├── pricing.ts
│   │   └── __tests__/
│   ├── modules/                # one folder per area: <area>.routes.ts · .controller.ts · .service.ts · .schemas.ts
│   │   ├── auth/  meta/  users/  regions/  services/  checklists/  requests/  reviews/
│   │   └── training/  payments/  chat/  location/  notifications/  reports/  audit/
│   ├── realtime/socket.ts      # socket auth, rooms, events
│   └── jobs/reminders.ts       # node-cron reminder job
├── tests/                      # Supertest API tests (phase W5) – TEST_DATABASE_URL only
├── requests.http               # ready-made requests for the VS Code REST Client extension
├── .env.example
├── package.json
└── tsconfig.json
```

## Patterns
- routes → controller (HTTP only) → service (logic + Prisma transaction) → rules (pure checks).
- `auth` middleware sets `req.user = { id, role }`. `requireRole(...roles)`: ADMIN always passes.
- Ownership is checked in services, per docs/SPEC.md §2: client → own services; technician → services where PRIMARY or CO_TECH; trainee → sample services where PRIMARY and services where CO_TECH; staff → all. Return 404 for records the user may not see.
- Every state change writes an AuditLog row in the same transaction (`lib/audit.ts`).
- Notifications only through `lib/notify.ts` (Notification row + socket `notification:new`).
- Endpoints the mobile outbox may retry accept an optional `clientActionId` (uuid). `middleware/idempotency.ts` stores the result in ProcessedAction and returns it for a repeated id instead of acting twice.
- Lists return `{ items, nextCursor }` with cursor pagination (default 20, max 100).
- Errors: throw `AppError(code, status, message, fields?)`; `errorHandler` turns everything into the shape in the root CLAUDE.md. Never leak stack traces.
- Route order: define `/users/me/...` before `/users/:id`.

## Environment (names only – see .env.example; never read or edit .env)
DATABASE_URL · TEST_DATABASE_URL · PORT · APP_TIMEZONE · JWT_ACCESS_SECRET · ACCESS_TOKEN_MINUTES · SESSION_IDLE_HOURS · SESSION_MAX_DAYS · CORS_ORIGINS · RAZORPAY_KEY_ID · RAZORPAY_KEY_SECRET

## Commands
npm run dev · npm run typecheck · npm test · npm run db:migrate (prisma migrate dev) · npm run seed · npm run studio

## Database safety
Only `prisma migrate dev` against the local DATABASE_URL. Never `migrate deploy`, `migrate reset` or `db push`. Tests never use DATABASE_URL. If the database needs a reset, stop and give me the command.
