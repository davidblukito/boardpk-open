# Board PK

An open-source exam practice platform for medical residency programmes. It started as a study tool for Clinical Pathology (*Patologi Klinik*) residents in Indonesia, and works with any multiple-choice question bank you bring.

The interface is in Indonesian. No question bank is included: the 29 bundled questions were written only as sample data.

![Home page](docs/beranda.jpg)

## Features

- **Practice and timed mock exams** with explanations, flagging, and unseen questions first.
- **Spaced review**: missed questions return after 1, 3, 7, and 21 days, alongside flashcards built from key points.
- **No sign-up for learners**: visitors get an anonymous Supabase session, protected by row-level security.
- **A contributor workflow**: contributors propose questions, reviewers approve them, and every change is kept in the history.
- **Import** from CSV, pasted text, photos, Word, and PDF. AI-assisted drafts stay unpublished until a person approves them.
- **Optional AI explanations** through Gemini or Claude, with per-user and global daily limits.
- **Offline use**, light and dark themes, and phone and desktop layouts.

## Try it in one minute

Demo mode needs no account and no database. Data stays in your browser.

```bash
npx serve public
```

## Run your own

You need a free Supabase project and a free Cloudflare account.

1. Run the SQL files in `supabase/migrations/` in order.
2. Put your project URL and publishable key in `public/js/config.js`.
3. Deploy with `npm install` and `npx wrangler deploy`.

The full guide, in Indonesian, is in [PANDUAN.md](PANDUAN.md). It covers admin accounts, AI keys, limits, and backups.

## How it is built

| Part | Technology |
|---|---|
| Front end | Plain HTML, CSS, and JavaScript modules, no build step |
| Database and auth | Supabase (Postgres with row-level security) |
| Server functions | Cloudflare Workers, in `worker/` |

All database access goes through `public/js/api.js`, so the backend can be replaced without touching the views.

## Development

```bash
npm test
```

Tests cover the scoring, spaced-review, CSV, and similarity logic. See [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

## Status

Early and maintained by a small team. Much of the code was written with AI assistance and reviewed by running it. Interface text is not yet translatable, and the topic list is set for Clinical Pathology in `public/js/sample-data.js` and `public/js/icons.js`.

## A note on content

This is a study aid, not medical advice. Only load questions you have the right to use, and have a qualified person check answers before publishing them.

## Licence

Code is under the [MIT licence](LICENSE). The Board PK name, logo, and mascot artwork are not covered by it; please replace them if you publish your own version. Third-party libraries keep their own licences, listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
