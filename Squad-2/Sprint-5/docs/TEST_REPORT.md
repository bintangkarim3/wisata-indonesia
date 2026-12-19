# Issue #22 — Test Report (execution 2026-12-15)

## Environment
- Node.js v22.16.0; npm 10.9.2.
- No PostgreSQL client/server (`psql`, `postgres`) and no Docker executable detected.
- Dependencies were absent from both production-api and DSS dashboard `node_modules`.
- `npm ci --ignore-scripts --no-audit --no-fund --prefer-offline` in production-api timed out at 120 seconds.

## Tests actually run

| Command/check | Result | Notes |
|---|---|---|
| `node --test` focused Issue #22 tests (3 API test files) | PASS 21/21 | Includes payout policy and static contract checks; not a PostgreSQL integration test. |
| `node --test` DSS dashboard test suite | PASS 2/2 | Recommendation helper only; not dashboard HTTP/database integration. |
| Backend full `npm test` | FAIL, 21 pass / 1 fail | Existing `reservations.service.test.js` cannot load because `@nestjs/common` is unavailable. |
| `npm run typecheck` | BLOCKED | `TS2688: Cannot find type definition file for 'node'`; dependencies absent. |
| `npm run build` | BLOCKED | `nest: not found`; dependencies absent. |
| TypeScript transpile syntax check for 4 changed TS files | PASS | Uses installed TypeScript transpileModule; does not perform semantic type checking. |
| `node --check` DSS `server.js` and recommendations module | PASS | Syntax only. |
| `git apply --check` against clean extracted target branch ZIP | PASS | Patch applies to supplied `cllacrcs-patch-1` snapshot. |
| PostgreSQL migration execution | NOT RUN | No PostgreSQL runtime/client. |
| Dashboard API integration | NOT RUN | No dependency install and no PostgreSQL. |
| Concurrency/rollback database tests | NOT RUN | Requires PostgreSQL transactions and concurrent sessions. |

## Interpretation

The 21 focused backend tests and 2 DSS helper tests pass. They do not prove database locking, FK/trigger behavior, transaction rollback, live dashboard queries, or scanner/payment integrations. The full backend test command exits non-zero because an existing test imports a missing Nest dependency. Build and typecheck have not passed.
