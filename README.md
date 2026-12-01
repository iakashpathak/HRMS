# WorkForce HRMS

WorkForce HRMS extends the existing TaskFlow application into an employee, attendance, leave, and workforce management system. It keeps TaskFlow projects and tasks, authentication, and MongoDB data, adding workforce management modules on the existing MERN stack.

## Features

- **Roles:** Admin, department Manager, and Employee (`user`) accounts with backend authorization.
- **Employees:** Linked employee profiles, searchable/paginated directory, generated employee IDs, contact details, department, and active status.
- **Departments:** Department records, manager assignment, and employee counts.
- **Attendance:** Employee check-in/out, daily/monthly history, manager team overview, and duplicate-check-in protection.
- **Leave:** Casual, Sick, and Earned leave requests, team-scoped approvals, history, and annual balances (10 days per category).
- **Tasks and projects:** Admins can assign projects to multiple active employees and tasks to individual active employees, who can update their own assigned task status.
- **Performance and reports:** Monthly task/attendance summaries, manager feedback, dashboard trends, and CSV exports.
- **Deployment:** Existing Express/Vercel serverless API and Vite frontend configuration.

## Technology

- **Frontend:** React 18, Vite, Tailwind CSS, React Router, Axios, Lucide React
- **Backend:** Node.js 18+, Express, Zod
- **Database:** MongoDB with Mongoose
- **Authentication:** JWT, bcryptjs, HTTP-only cookies
- **Testing:** Vitest, React Testing Library, Supertest
- **Deployment:** Vercel and MongoDB Atlas

## Run locally

### Install

From the folder containing this `README.md`:

```powershell
npm run install:all
```

### Configure

Copy `.env.example` to `.env` only if you do not already have a configured `.env`:

```powershell
Copy-Item .env.example .env
```

Set `MONGODB_URI`, `JWT_SECRET`, and `NODE_ENV=development` in `.env`. Use the existing `taskflow` database name in the MongoDB URI. The optional `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` values bootstrap an admin account on its first login; `.env` and `.env.*` are ignored by Git, so never commit or share them.

### Start

```powershell
npm run dev
```

Open `http://localhost:5173`; the API listens on `http://localhost:5000`.

### First admin and employee setup

1. Set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` in the ignored local `.env`, then sign in once with those credentials. If the email does not exist yet, the first login creates the admin account.
2. For an existing account, promote it with `npm run make-admin -- your-email@example.com`.
3. Sign in as an admin, then create employee profiles and link existing accounts by email. The admin's own employee profile is created automatically when opened.
4. Create departments, set a user’s role to Manager, and assign that employee as a department manager.

No login credentials are duplicated in the Employee collection.

## Tests and build

```powershell
npm run test:unit
npm run test:api       # requires an isolated MongoDB database whose name contains "test"
npm run test:client
npm run build
```

The backend integration test setup clears records in its test database. Never set `MONGODB_URI_TEST` to the production database. See [docs/TESTING.md](docs/TESTING.md).

## Deployment

The existing [`vercel.json`](vercel.json) builds `client/` and routes `/api/*` to `api/index.js`. Keep the current Vercel project and root directory; set `MONGODB_URI`, a strong production-only `JWT_SECRET`, and `NODE_ENV=production` in its environment settings. Same-origin deployment uses `/api`; leave `VITE_API_URL` unset. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) and [IMPLEMENTATION_GUIDE.md](IMPLEMENTATION_GUIDE.md) for exact steps.

## Project structure

```text
api/       Vercel serverless entry point
client/    React frontend, pages, services, and frontend tests
server/    Express routes, controllers, models, and middleware
tests/     Backend unit and integration tests
docs/      Setup, deployment, API, and troubleshooting guides
```
