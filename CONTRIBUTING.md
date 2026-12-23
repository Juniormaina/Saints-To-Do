# Contributing

Saints The Folio is developed collaboratively by the Saints team. Keep `main`
stable and use `develop` as the shared integration branch.

## Branch and pull request workflow

1. Make sure your local `develop` branch is up to date:

   ```bash
   git switch develop
   git pull origin develop
   ```

2. Create a focused branch from `develop`. Use descriptive names such as
   `feature/authentication`, `feature/task-management`, or `fix/list-count`.
3. Make small, focused commits with clear messages.
4. Push your branch and open a pull request targeting `develop`.
5. Summarize the change, link related work, and include test results in the pull
   request. Use the repository pull request template.
6. Request review from a teammate. Address feedback and make sure checks pass
   before merging.
7. Release-ready changes are promoted from `develop` to `main` through a
   reviewed pull request.

Do not commit directly to `main` or `develop`. Repository administrators should
enable branch protection and required review/check settings in GitHub; those
settings cannot be configured by files in this repository.

## Local development

See the root [README](./README.md) for the development setup and commands.

CI runs on pull requests to `main` and `develop`, and on pushes to both. Render
deploys `main` once those checks pass, so treat a merge to `main` as a release.

Before submitting, run:

```bash
npm run format:check
npm run lint
npm test
npm run build
```

Never commit `.env` files, passwords, API keys, or other credentials. Add
required variable names with safe local-development examples to `.env.example`.

## Commit message conventions

Use conventional, imperative commit messages scoped to the area of change:

```
<type>(<scope>): <short summary>
```

Types: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `ci`, `build`.

Examples:

```
feat(api): add health check endpoint
fix(ui): correct list item alignment on mobile
docs(contributing): document conflict resolution steps
chore(deps): update prisma client
```

Keep the subject line under 72 characters and do not end it with a period.
Reference related issues or pull requests in the body when useful.

## Conflict resolution

1. Pull the latest `develop` into your feature branch:
   ```bash
   git switch develop
   git pull origin develop
   git switch <feature-branch>
   git merge develop
   ```
2. Resolve conflicts in your working tree, then run the full check suite:
   ```bash
   npm run format:check
   npm run lint
   npm test
   npm run build
   ```
3. Commit the merge resolution on the feature branch and re-request review.
   Avoid force-pushing shared branches (`main`, `develop`) after others have
   pulled them.
