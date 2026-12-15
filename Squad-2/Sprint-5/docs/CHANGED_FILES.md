# Changed files — Issue #22 only

The patch changes these 19 repository files. No Squad 5, Squad 3, Issue #27, or checkout multi-partner atomic implementation files are modified.

| Repository path | Purpose |
|---|---|
| `Squad-2/Sprint-4/production-api/.env.example` | Scanner service credential configuration. |
| `Squad-2/Sprint-4/production-api/src/app.module.ts` | Register payout controller/service/guard. |
| `Squad-2/Sprint-4/production-api/src/common/guards/scanner-service.guard.ts` | Fail-closed service authentication guard. |
| `Squad-2/Sprint-4/production-api/src/payouts/payout-policy.js` | Dependency-free payout eligibility and amount policy. |
| `Squad-2/Sprint-4/production-api/src/payouts/payout.controller.ts` | Internal payout endpoint. |
| `Squad-2/Sprint-4/production-api/src/payouts/payout.service.ts` | Transactional internal-wallet credit flow. |
| `Squad-2/Sprint-4/production-api/migrations/002_issue22_ticket_payout.sql` | Payment evidence, scan, allocation, manifest, wallet, payout schema and guards. |
| `Squad-2/Sprint-4/production-api/migrations/003_issue22_payout_attempt_events.sql` | Persistent payout attempt event log. |
| `Squad-2/Sprint-4/production-api/test/issue22.payout-contract.test.js` | Static regression/contract tests. |
| `Squad-2/Sprint-4/production-api/test/issue22.payout-policy.test.js` | Behavioral policy tests. |
| `Squad-2/Sprint-4/production-api/test/issue22.dss-recommendations.test.js` | DSS recommendation helper tests. |
| `Squad-2/Sprint-4/dss-payout-dashboard/.env.example` | Dashboard configuration example. |
| `Squad-2/Sprint-4/dss-payout-dashboard/README.md` | Dashboard run instructions. |
| `Squad-2/Sprint-4/dss-payout-dashboard/lib/recommendations.js` | Data-driven recommendation helper. |
| `Squad-2/Sprint-4/dss-payout-dashboard/package.json` | Dashboard package manifest. |
| `Squad-2/Sprint-4/dss-payout-dashboard/public/index.html` | Dashboard UI. |
| `Squad-2/Sprint-4/dss-payout-dashboard/server.js` | Read-only dashboard API and query layer. |
| `Squad-2/Sprint-4/dss-payout-dashboard/test/recommendations.test.js` | Dashboard recommendation tests. |

The `source/` folder contains the changed source/configuration files. The `migrations/` and `tests/` folders contain the corresponding deployable SQL and test files. The unified patch is the authoritative application mechanism.
