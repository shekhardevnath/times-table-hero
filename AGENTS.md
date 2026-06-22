# Repository Guidelines

## Project Structure & Module Organization

This is a small Node.js + Express app that serves a static single-page game.

- `server.js` starts the Express server and serves `public/`.
- `public/index.html` contains the app screens and markup.
- `public/style.css` contains all styling and responsive layout rules.
- `public/app.js` contains game configuration, state, DOM handling, timers, scoring, charts, and history stored in `localStorage`.
- `package.json` defines runtime and development scripts.

There is currently no dedicated `tests/` directory or build output directory.

## Build, Test, and Development Commands

- `npm install` installs Express and development tooling.
- `npm start` runs `node server.js` and serves the app at `http://localhost:3000` by default.
- `npm run dev` runs the server with `nodemon` so changes restart the server automatically.

No build step is required for the current plain HTML/CSS/JS frontend. There is no configured test command yet; add one to `package.json` before relying on automated checks.

## Coding Style & Naming Conventions

Use the existing plain JavaScript style in `public/app.js`: strict mode, `const`/`let`, semicolons, small helper functions, and clear section comments for major areas. Use two-space indentation in JavaScript, CSS, HTML, and JSON.

Name JavaScript variables and functions with `camelCase`, constants with `UPPER_SNAKE_CASE` only when they are truly global constants, and DOM IDs/classes with descriptive kebab-case or existing project patterns. Keep configuration in the `CONFIG` object near the top of `public/app.js`.

## Testing Guidelines

Manual verification is currently expected. After changes, run `npm start` or `npm run dev`, then test the main flow: enter a name, choose a table, answer correct and incorrect questions, allow a timeout, review results, and check history.

If automated tests are added, prefer focused unit tests for question generation, scoring, history retention, and formatting helpers. Name test files after the module or behavior they cover, for example `app.test.js`.

## Commit & Pull Request Guidelines

The existing Git history uses short, imperative commit subjects such as `Set up repo`. Keep commits concise and action-oriented, for example `Add history retention check`.

Pull requests should include a short description, testing notes, and screenshots or screen recordings for visible UI changes. Link related issues when available and call out any changes to app behavior, browser storage, or configurable values.

## Security & Configuration Tips

Do not commit secrets or local environment files. The only server configuration currently used is `PORT`, read from `process.env.PORT` with a default of `3000`.
