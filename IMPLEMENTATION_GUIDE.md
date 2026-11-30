# WorkForce HRMS Implementation Guide

This upgrade extends the existing TaskFlow MERN application. It retains the existing login accounts, projects, tasks, database, and Vercel project. No dependency versions were intentionally changed. No `.env` file was manually inspected or modified; normal local startup uses `dotenv/config` and may load environment values from it.

## A. Changes made in the working tree

No files were intentionally deleted. The following files are modified or added:

### Existing files updated

| File | Purpose |
|---|---|
| `README.md` | Describes WorkForce HRMS, the preserved TaskFlow features, setup, testing, and deployment. |
| `client/index.html` | Updates the browser title and product metadata. |
| `client/src/App.jsx` | Adds HRMS pages and role-gated routes while retaining existing routes. |
| `client/src/components/ProtectedRoute.jsx` | Adds frontend role-based route guards. Backend authorization remains authoritative. |
| `client/src/components/FormField.jsx` | Supports normal React control children and render-prop fields, connecting labels and errors to controls. |
| `client/src/components/Modal.jsx` | Honors `isOpen` and avoids rendering/locking page scroll for closed dialogs. |
| `client/src/components/ConfirmDialog.jsx` | Forwards visibility/loading state to its dialog so confirmations only show when requested. |
| `client/src/components/TaskForm.jsx` | Adds employee assignment and department association to existing task forms. |
| `client/src/layouts/AppLayout.jsx` | Adds responsive HRMS navigation based on user roles. |
| `client/src/pages/Dashboard.jsx` | Displays HRMS statistics, trends, departments, and role-appropriate task views. |
| `client/src/pages/Login.jsx` | Updates product branding. |
| `client/src/pages/Register.jsx` | Shows Employee as the public sign-up role and explains that admin access is provisioned securely. |
| `client/src/pages/Employees.jsx` | Allows admins to generate and reveal a one-time password, and labels employee removal as account deactivation. |
| `client/src/pages/Tasks.jsx` | Integrates employee task assignment and progress with existing TaskFlow tasks. |
| `client/src/__tests__/Dashboard.test.jsx` | Tests the HRMS dashboard display and personal task view. |
| `client/src/__tests__/TaskForm.test.jsx` | Tests task assignment form behavior. |
| `client/src/__tests__/Modal.test.jsx` | Tests open/closed modal and confirmation-dialog behavior. |
| `client/src/__tests__/FormField.test.jsx` | Verifies native children and render-prop form controls render with accessible labels. |
| `client/src/__tests__/Leaves.test.jsx` | Exercises employee leave request form visibility and submission. |
| `client/src/__tests__/Register.test.jsx` | Verifies public registration cannot self-assign admin access. |
| `docs/API_DOCUMENTATION.md` | Documents the HRMS endpoints and their access rules. |
| `docs/ARCHITECTURE.md` | Describes HRMS modules, data relationships, and authorization. |
| `docs/DEPLOYMENT.md` | Documents the existing Vercel deployment configuration and required environment variables. |
| `docs/PROJECT_PROGRESS.md` | Records current implementation and verification status, including what remains unverified. |
| `docs/SETUP_GUIDE.md` | Adds local setup, admin promotion, and test database instructions. |
| `docs/TESTING.md` | Records current test results, the database test blocker, and manual HRMS checks. |
| `server/app.js` | Registers the HRMS routes in the existing Express application. |
| `server/controllers/dashboardController.js` | Extends the existing TaskFlow dashboard with HRMS-compatible task visibility. |
| `server/controllers/taskController.js` | Adds scoped task assignment, department association, and employee status-only updates. |
| `server/dev.js` | Uses the WorkForce HRMS name in the local API startup message. |
| `server/models/Task.js` | Adds optional assignee and department references to existing tasks. |
| `server/models/User.js` | Links existing login accounts to employee profiles, supports the manager role, and tracks active accounts. |
| `server/controllers/authController.js` | Rejects login attempts for deactivated accounts. |
| `server/middleware/auth.js` | Invalidates existing sessions for deactivated accounts. |
| `server/scripts/seed.js` | Prevents the optional TaskFlow demo seed from replacing data when its demo account already exists. |
| `server/validators/schemas.js` | Adds input and query validation for HRMS operations. |
| `tests/helpers.js` | Makes HRMS models available to integration tests and clears HRMS test records between tests. |
| `tests/unit/schemas.test.js` | Adds validation tests for HRMS inputs. |
| `tests/integration/hrms.test.js` | Adds API tests for HRMS access scopes, leave, attendance, task assignment, generated credentials, and account deactivation. |
| `IMPLEMENTATION_GUIDE.md` | Provides the requested file inventory, manual setup, commands, deployment steps, and verification checklist. |

### New frontend files

| File | Purpose |
|---|---|
| `client/src/pages/Attendance.jsx` | Employee check-in/out and scoped attendance overview. |
| `client/src/pages/Departments.jsx` | Admin department creation, editing, manager assignment, and statistics. |
| `client/src/pages/EmployeeProfile.jsx` | Employee profile, personal contact fields, monthly performance, and feedback. |
| `client/src/pages/Employees.jsx` | Searchable, filterable, paginated employee directory and admin employee/account management. |
| `client/src/pages/Leaves.jsx` | Leave request, balance, history, and authorized review interface. |
| `client/src/pages/Reports.jsx` | HR reports and CSV downloads. |
| `client/src/services/attendanceService.js` | Attendance API requests. |
| `client/src/services/departmentService.js` | Department API requests. |
| `client/src/services/employeeService.js` | Employee API requests. |
| `client/src/services/hrmService.js` | Dashboard, report, performance, and feedback API requests. |
| `client/src/services/leaveService.js` | Leave API requests. |
| `client/src/utils/csv.js` | CSV export helper. |

### New backend files

| File | Purpose |
|---|---|
| `server/controllers/attendanceController.js` | Attendance check-in/out, history, and authorized attendance administration. |
| `server/controllers/departmentController.js` | Department CRUD, manager validation, and manager-scoped reads. |
| `server/controllers/employeeController.js` | Employee profile CRUD, generated temporary login credentials, access scoping, and account deactivation. |
| `server/controllers/hrmController.js` | HR dashboard, reports, performance summaries, and feedback. |
| `server/controllers/leaveController.js` | Leave requests, balances, and authorized approval/rejection. |
| `server/models/Attendance.js` | Attendance records and duplicate-day protection. |
| `server/models/Department.js` | Department and manager references. |
| `server/models/Employee.js` | Employee profile linked to an existing User account. |
| `server/models/Leave.js` | Leave requests and status history. |
| `server/models/PerformanceFeedback.js` | Manager/admin performance feedback records. |
| `server/routes/attendanceRoutes.js` | Validated attendance endpoints. |
| `server/routes/departmentRoutes.js` | Role-protected department endpoints. |
| `server/routes/employeeRoutes.js` | Role- and ownership-protected employee endpoints. |
| `server/routes/hrmRoutes.js` | Dashboard, report, and performance endpoints. |
| `server/routes/leaveRoutes.js` | Leave application and review endpoints. |
| `server/utils/hrmAccess.js` | Shared employee and manager-team access rules. |

### Data and compatibility notes

- The existing MongoDB database name remains `taskflow`. There is no destructive migration or credential duplication.
- Employee documents reference existing User records. Existing users are **not** automatically converted into employee profiles; an admin must create/link profiles as needed.
- Public registration creates Employee accounts only. Admins are provisioned using the trusted admin script; public users cannot choose or assign themselves the Admin role.
- Admins can leave the initial password blank when creating an account; the server generates a temporary password and returns it once to the authenticated admin. Existing linked accounts keep their existing credentials.
- Employee deactivation disables login and preserves the profile and related history. Only another active admin can deactivate an admin profile, and the last active admin cannot be deactivated.
- Existing TaskFlow tasks and projects remain in place. New task fields are optional references.
- Mongoose creates the additional collections and indexes as the models are used. No manual collection creation is required.
- Leave entitlements currently use 10 calendar days per leave category (Casual, Sick, Earned) per year; pending requests reserve quota.
- The seed command is optional sample data, not an HRMS production setup or account migration.

## B. Manual changes required

### 1. MongoDB Atlas

**Required if the existing deployment does not already have a working Atlas connection.**

1. In MongoDB Atlas, select the existing project and cluster if TaskFlow already uses Atlas. Do not delete, rename, or recreate the `taskflow` database.
2. Under **Database Access**, confirm the application database user has the minimum read/write permissions it needs for `taskflow`.
3. Under **Network Access**, allow the environment where the API runs. For local development, add your current IP. Vercel functions do not generally have one fixed egress IP on standard plans; choose an Atlas/Vercel network option appropriate to your plan and security requirements.
4. Copy the Atlas driver URI and ensure its database path is `/taskflow`. Do not put the URI in source control or send it in chat.
5. In Vercel, set `MONGODB_URI` to that URI (see the next section). For local development, set `MONGODB_URI` in the project-root `.env` only if it is missing or incorrect. Preserve any existing `.env`; do not overwrite it.

**Database migration:** no SQL-style migration or manual collection creation is required. Existing TaskFlow records are preserved. Admins must add Employee profiles for existing user accounts before those accounts can use employee-specific HRMS features.

### 2. Vercel environment and deployment

**Required for production API functionality.** In the existing Vercel project, open **Settings → Environment Variables** and configure:

| Variable | Required | Value |
|---|---:|---|
| `MONGODB_URI` | Yes | Your Atlas connection URI, using the existing `taskflow` database. |
| `JWT_SECRET` | Yes | A newly generated, private production secret. Generate locally with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` and enter the result directly into Vercel. Do not reuse a development secret. |
| `NODE_ENV` | Recommended | `production` (ensure this matches the Vercel environment). |
| `JWT_EXPIRES_IN` | Optional | Defaults to `7d`. |
| `BCRYPT_ROUNDS` | Optional | Defaults to `10`. |
| `VITE_API_URL` | No for this deployment | Leave unset/empty; the app uses same-origin `/api` routing configured in `vercel.json`. |
| `CLIENT_URL` | No for same-origin | Leave unset unless deliberately hosting the frontend on a separate origin. |

Set secrets separately for Production and Preview if preview deployments need database access. Avoid connecting previews to production data; preferably use a separate non-production database. Redeploy after changing environment variables.

The existing [`vercel.json`](vercel.json) builds `client/`, serves `client/dist`, routes `/api/*` to `api/index.js`, and sends frontend routes to the React app. Keep the existing project and its root directory (the directory containing `vercel.json`). No separate backend project is needed for the current Vercel setup.

### 3. Frontend API URL

**Required for the normal same-origin setup:** no manual value is needed. The client defaults to `/api`, Vite proxies it locally, and Vercel rewrites it to the API. Keep `VITE_API_URL` empty in `client/.env` if that file exists, and leave the Vercel variable unset. Do not overwrite an existing client environment file.

Only if you intentionally host the API on a different origin, set `VITE_API_URL` in `client/.env` for local builds or in Vercel's environment variables for the frontend build to the actual API base URL (including `/api`). Then configure `CLIENT_URL` and cookie/CORS settings for the real origins. Those values depend on your deployment and are not supplied here.

### 4. Backend hosting outside Vercel

**Optional; only if you choose a separate Node/Express host.** Configure that host with `MONGODB_URI`, a private `JWT_SECRET`, and `NODE_ENV=production`; set `PORT` only if required by the host. Its start command is `npm start`. If the frontend and API use different origins, configure `CLIENT_URL` and `VITE_API_URL` for the actual origins and review cookie/CORS requirements. Do not invent or copy a URL from this guide.

### 5. Initial admin and database setup

**Required once for a new HRMS organization.**

1. Register the account that should be an admin, or select an existing trusted TaskFlow account. Public registration is always Employee; it cannot grant admin permissions.
2. Promote that account in the database with the project script. Run this from the project root, and make certain `MONGODB_URI` points to the intended database before running:

   ```powershell
   npm run make-admin -- hr-admin@your-company.example
   ```

   The command uses the `MONGODB_URI` in the current process or project `.env`. For a one-time production promotion, you can set the actual URI in the current PowerShell session instead of editing `.env`:

   ```powershell
   $env:MONGODB_URI = "<your actual Atlas URI ending in /taskflow>"
   npm run make-admin -- hr-admin@your-company.example
   Remove-Item Env:\MONGODB_URI
   ```

   Replace the example email and placeholder with values you control; never paste credentials into source code. Verify the output says the intended existing account was made admin. If it says no user was found, register the account first.
3. Sign out and sign back in to refresh the account role in its session.
4. In **Employees**, create an employee profile for the admin and link existing user accounts by their existing email addresses. For a new employee account, leave the initial password blank to generate a temporary password. Securely share the employee ID and password shown once after creation. Existing linked accounts keep their current login credentials.
5. Create departments. Set each manager account's role to Manager, create/link that employee profile, and assign it to the appropriate department.
6. Confirm each existing employee has the correct status, department, designation, and joining date. Do not run the optional TaskFlow demo seed against production.

The employee account role is represented by the existing `user` role in the database; the UI presents that role as Employee. Admin and Manager roles are stored as `admin` and `manager`.

### 6. Third-party configuration

No new third-party service or credential is required by these HRMS modules. Atlas and the existing Vercel/GitHub deployment are the only external services described here. CSV exports are generated in the browser.

## C. Commands

Run these commands from the directory containing the root `package.json`.

### Install dependencies

```powershell
npm run install:all
```

### Configure local environment

If `.env` already exists, preserve it and edit only missing or incorrect settings. If it does not exist:

```powershell
Copy-Item .env.example .env
```

Set `MONGODB_URI` to a development database and set a private `JWT_SECRET`. Do not use production for tests.

### Start the complete local application

```powershell
npm run dev
```

The Vite frontend is normally at `http://localhost:5173` and the API at `http://localhost:5000`. Separate terminals are also supported:

```powershell
npm run dev:server
npm run dev:client
```

### Build the frontend

```powershell
npm run build
```

### Run tests

```powershell
npm run test:unit
npm run test:client
npm run test:api
```

Backend integration tests require a **disposable isolated MongoDB database whose name contains `test`**; the test setup clears records from modeled collections. The default is `mongodb://127.0.0.1:27017/taskflow_test`. Never use the production URI:

```powershell
$env:MONGODB_URI_TEST = "mongodb://127.0.0.1:27017/taskflow_test"
npm run test:api
Remove-Item Env:\MONGODB_URI_TEST
```

The full test command is `npm run test:all`; it also requires the isolated test database because it runs backend integration tests.

## D. Updating GitHub and redeploying safely

1. Confirm you are in the existing repository root and inspect your current branch/remotes:

   ```powershell
   git status --short
   git branch --show-current
   git remote -v
   ```

2. Confirm `.env`, `client/.env`, and any credential files are not staged or tracked. Do not paste secrets into commits. Do **not** run `git init`, replace the remote, or change the Vercel root directory for this existing project.
3. Run at least `npm run test:unit`, `npm run test:client`, and `npm run build`. Run `npm run test:api` with an isolated test database before relying on its results.
4. Commit the intended changes on your normal feature branch and push it using the configured remote. For example:

   ```powershell
   git add -A
   git status --short
   git commit -m "Upgrade TaskFlow with WorkForce HRMS"
   git push
   ```

   Review the staged status before committing; `git add -A` stages all non-ignored changes in the repository. If your branch has no upstream, follow Git's suggested `git push --set-upstream` command after verifying the branch and remote.
5. Open a pull request and merge it using your existing repository process. If Vercel is already connected to the repository, it should create a Preview deployment for the branch and deploy Production according to the existing branch settings.
6. In Vercel, review the build/function logs and confirm that required environment variables are set for the target environment. Do not change the root directory or rewrite configuration unless the existing project settings demonstrably require it.
7. Verify `/api/health` and `/api/health/db` on the deployed domain, then exercise login and the verification checklist below. Use the previous successful Vercel deployment to roll back if needed; do not delete the existing project.

## E. Verification checklist

### Setup and existing functionality

- [ ] Existing login, logout, session restoration, projects, and task CRUD still work.
- [ ] Local `GET /api/health` responds; `GET /api/health/db` reports the expected database connection.
- [ ] The database URI names `taskflow`; the current User and Task records remain present.
- [ ] No `.env` or credentials are committed.

### Roles and employees

- [ ] Admin can create, edit, deactivate, and delete an employee profile where references permit.
- [ ] Existing user accounts can be linked without creating duplicate credentials.
- [ ] Employee IDs are generated and unique.
- [ ] Search, status/department filters, and pagination return the expected records.
- [ ] Employee can view their own profile and edit only permitted personal contact fields.
- [ ] Employee cannot read another employee profile or call admin-only endpoints directly.
- [ ] Manager directory/profile access is limited to their assigned team.

### Attendance and leave

- [ ] Employee can check in once per day, check out only after check-in, and see personal history.
- [ ] Admin can review attendance and set authorized attendance statuses; manager views stay team-scoped.
- [ ] Employee can submit Casual, Sick, and Earned leave requests and view balances/history.
- [ ] Pending requests reserve the configured quota; admins/managers can review only requests they are authorized to handle.
- [ ] Rejected or approved requests update the visible request status and balances correctly.

### Tasks, departments, performance, and reports

- [ ] Existing tasks remain available; authorized users can assign tasks and associate department/deadline/priority.
- [ ] An employee sees assigned tasks and can change status without editing or deleting the task.
- [ ] Admin can create/update departments and assign an active Manager profile.
- [ ] Managers can only view departments they manage, and their team data remains scoped.
- [ ] Performance summaries reflect the selected month; authorized manager/admin feedback is visible.
- [ ] Employee, attendance, leave, and task reports match scoped records; CSV files open with the expected columns.

### Build and deployment

- [ ] `npm run test:unit`, `npm run test:client`, and `npm run build` pass.
- [ ] `npm run test:api` passes against an isolated test database, never production.
- [ ] Vercel deployment uses the existing project, `/api` same-origin routing, and the intended Atlas database.
- [ ] Deployed `/api/health` and `/api/health/db` respond; login and one HRMS flow work over HTTPS.

## Verification completed in this session

- Backend unit tests: **38 passed**.
- Frontend tests: **50 passed**.
- Frontend production build: **passed** (1,682 modules transformed).
- Backend/test JavaScript syntax checks: **passed**.
- Local backend startup and `/api/health`: **passed**.
- Backend integration tests: **not verified**. The runner could not connect to `127.0.0.1:27017`; all 77 integration tests were skipped and the six suites failed during database setup. No production database was used.
- MongoDB Atlas connectivity, Vercel deployment, role workflows against a live database, and real-browser visual QA: **not verified**.
- The frontend install/build output reported 8 dependency audit findings (5 moderate, 1 high, 2 critical). Dependencies were not force-upgraded as part of this task.
