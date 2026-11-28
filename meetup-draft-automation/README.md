# Meetup draft automation

Creates a Meetup **draft only**. It does not click Publish.

```sh
npm install
npx playwright install chromium
npm run check
npm run draft
```

On the first run, sign in to Meetup in the browser window. The separate `meetup-profile/` directory retains that login locally and is ignored by Git.

Edit `event.json` for another event, or pass another file:

```sh
npm run draft -- /absolute/path/to/event.json
```

If Meetup changes its editor, update the locators in `src/create-draft.ts`. Review every saved draft in Meetup before publishing it.
