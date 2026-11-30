# Testing

## Latest verification

These are checks actually run during the current WorkForce HRMS implementation session:

| Check | Result |
|---|---|
| `npm run test:unit` | **38 passed** |
| `npm run test:client` | **50 passed** |
| `npm run build` | **Passed**, 1,682 modules transformed |
| `node --check` over JavaScript files under `server/` and `tests/` | **Passed** |
| Start `server/dev.js`, request `/api/health`, stop local process | **Passed** |
| `npm run test:api` | **Blocked**: MongoDB refused connection at `127.0.0.1:27017`. Six integration suites failed during DB setup; 77 tests were skipped. |

The local API health endpoint does not require MongoDB. Data-dependent routes and `/api/health/db` do. MongoDB Atlas access, deployment, full end-to-end flows, and real-browser visual QA were not verified.

The frontend install/build output reported 8 dependency audit findings (5 moderate, 1 high, 2 critical). Dependencies were not force-upgraded.

## Run locally

From the repository root:

```powershell
npm run install:all
npm run test:unit
npm run test:client
npm run build
```

### Backend integration tests

Integration tests connect using `MONGODB_URI_TEST` (default: `mongodb://127.0.0.1:27017/taskflow_test`) and delete records in their test database. Use only a disposable database whose name contains `test`. Never point this variable at production:

```powershell
$env:MONGODB_URI_TEST = "mongodb://127.0.0.1:27017/taskflow_test"
npm run test:api
Remove-Item Env:\MONGODB_URI_TEST
```

If MongoDB is not available locally, configure `MONGODB_URI_TEST` with a separate Atlas test database, not the live `taskflow` database.

## Manual HRMS verification

Use the full role, module, and deployment checklist in [../IMPLEMENTATION_GUIDE.md](../IMPLEMENTATION_GUIDE.md#e-verification-checklist). In particular, verify:

- Admin employee and department CRUD; manager directory and department scope; employee self-profile permissions.
- Duplicate check-in/check-out prevention and personal/team attendance visibility.
- Leave request, balance, approval/rejection, and manager authorization.
- Existing task CRUD, task assignment, department association, and employee status-only updates.
- Monthly performance and feedback access, scoped reports, and CSV export.
- Existing TaskFlow authentication, projects, and tasks remain functional.
