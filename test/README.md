# Tests for this app

These tests follow the Community Health Toolkit guide, so its steps work here as written:
https://docs.communityhealthtoolkit.org/building/tutorials/application-tests/

They use the tools from that guide: `cht-conf-test-harness`, `mocha` and `chai`.

## Set up once

Open the project in the CHT dev container (VS Code: **Reopen in Container**), then run this from the app folder:

```shell
npm install
```

The container image `medicmobile/cht-app-ide` already has Node.js, `xsltproc`, `cht` and the system files that Chromium needs.
`npm install` downloads the test tools and a private copy of Chromium.

If you work outside the container, first follow https://docs.communityhealthtoolkit.org/building/local-setup/

## Run

| Command | What it does |
|---|---|
| `npm test` | Converts the forms, compiles the app settings, then runs every test. Use this before each upload. About 4 minutes. |
| `npm run unittest` | Only runs the tests. If you changed a spreadsheet or `tasks.js`, use `npm test`, or you will test the old version. |
| `npm run compile-forms` | Converts the app and contact forms. |
| `npm run compile-app-settings` | Compiles tasks, targets, the contact summary and settings. |

These four are the scripts from the CHT guide. We added one:

| Command | What it does |
|---|---|
| `npm run known-issues` | Tests for open problems. They **fail on purpose** until the problem is fixed, and `npm test` leaves them out. |

To run one file: `npx mocha test/forms/triage.spec.js --timeout 20000`

For a quick check that needs no browser: `npx mocha test/config/*.spec.js test/targets/*.spec.js`

## What is where

| Folder | What it tests |
|---|---|
| `test/forms` | Fills in the real forms: triage, fever, hypertension, the rules in the condition forms, and the four summaries in English, French and Creole. |
| `test/tasks` | Which tasks appear, for whom and when, and whole visits from triage to summary. |
| `test/targets` | The counts on the Targets page, including the supervisor's. |
| `test/contact-summary` | The patient's profile. |
| `test/config` | Settings: permissions, form titles, icons, trainings, translations, and that medicine amounts match in all three languages. |
| `test/known-issues` | Open problems (see above). |
| `test/helpers` | Shared code for the tests. |
| `harness.defaults.json` (app folder) | The made-up patients and staff that the tests use. |

## Good to know

- The clock is fixed at 1 June 2026 in the tests, so ages never change.
- `[CONFIRM]` in a test name means that the test records how the app works today, but a clinician should confirm the rule.
- When you change a rule on purpose, change its test too. When you fix a bug, add a test that would have caught it.
- When a known issue passes, move it to the matching folder and rename it to end in `.spec.js`.
- Keep test files one folder deep (`test/<folder>/<name>.spec.js`). The guide's `unittest` script only looks there.
- The test harness imitates CHT 4.11, its newest supported version, so check important changes on your test site too.
- `npm test` rewrites the converted `.xml` forms and `app_settings.json`. With another version of `cht` they can differ slightly:
  from 6.5.0 to 6.6.1 the only forms that differ are the three "new place" forms.
- `chai` stays on version 4 and `mocha` on version 10, which these tests were written for.
- The `cht upload-...` commands do not upload anything in `test`.
