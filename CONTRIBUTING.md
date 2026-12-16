# Contributing to Relearn

Thank you for your interest in contributing to **Relearn**!

## Getting Started

1. Fork the repository and clone your fork locally.
2. Install dependencies:
   ```bash
   npm install
   ```
3. *(Optional)* Copy `.env.example` to `.env.local` and configure Supabase credentials, or use Guest Mode (`localStorage`) for local development.
4. Start the development server:
   ```bash
   npm run dev
   ```

## Development Workflow

1. Create a new branch from `main` using a descriptive name (e.g., `feat/export-notes`, `fix/calendar-timezone`, `refactor/shared-tag-styles`).
2. Keep pull requests focused on a single feature, bug fix, or refactor.
3. Run quality checks before opening a PR:
   ```bash
   npm run lint
   npx tsc --noEmit
   npm run build
   ```
4. Test both **Light/Dark** mode and **High Contrast** mode if your change touches UI styling.
5. Test both **Guest Mode** and **Supabase Mode** (if applicable) when changing data persistence in `src/utils/db.ts`.

## Commit Messages

Please use clear, conventional-style commit messages:

- `feat: ...` for new features
- `fix: ...` for bug fixes
- `refactor: ...` for code simplification without behavior changes
- `docs: ...` for documentation updates
- `chore: ...` for tooling or maintenance tasks
