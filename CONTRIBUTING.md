# Contributing

Issues and pull requests are welcome, in English or Indonesian.

- **Do not add real exam questions**, textbook extracts, or patient data to this repository. Sample questions must be original.
- **Never commit secrets.** Only a Supabase publishable key may appear in `public/js/config.js`, and this repository keeps it empty.
- Keep the front end free of a build step and of new runtime dependencies unless there is a strong reason.
- Database changes go in a new file in `supabase/migrations/`, with row-level security and grants for any new table.
- Interface text is Indonesian and addresses the user as "Anda".
- Run `npm test`, and check the page at 390 px and 1440 px in light and dark themes.
