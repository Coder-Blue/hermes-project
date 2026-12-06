# Commit message convention

This project uses Conventional Commits. The header is mandatory; the scope is
optional; the subject is imperative and lower-case.

```text
<type>(<scope>): <subject>

<body>

<footer>
```

## Types

| Type       | Use                                      |
| ---------- | ---------------------------------------- |
| `feat`     | a user-visible capability                |
| `fix`      | a defect repair                          |
| `perf`     | a measurable speed or memory improvement |
| `refactor` | a change that preserves behavior         |
| `test`     | test-only work                           |
| `docs`     | documentation, including agent guidance  |
| `style`    | formatting with no behavior change       |
| `build`    | tooling, dependencies, or build output   |
| `ci`       | workflow or automation changes           |
| `chore`    | maintenance that fits no other type      |
| `revert`   | a revert of an earlier commit            |

## Scopes

Use the layer or area that owns the change:

`spark`, `chat`, `friends`, `auth`, `realtime`, `client`, `server`, `domain`,
`routes`, `docs`, `agents`, `ci`, `deps`, `tooling`, `github`.

## Examples

```text
feat(spark): require both users to reveal before media starts
fix(chat): keep delivery state after a reconnect
refactor(domain): model connect decisions as a closed union
docs(agents): route WinForms work through the desktop skill
ci(github): publish lint status through named environments
```

## Rules

- Use the imperative present tense: `add`, not `added` or `adds`.
- Do not capitalize the subject and do not end it with a period.
- Keep the header at 72 characters or fewer.
- Explain the motivation and the previous behavior in the body.
- Reference issues in the footer, for example `Closes #12`.
- Mark a breaking change with `BREAKING CHANGE:` in the footer and describe the
  migration.
- One atomic outcome per commit. Do not mix formatting with behavior.
- No emojis.

## Reverts

```text
revert: feat(spark): require both users to reveal before media starts

This reverts commit 1a2b3c4d.
```
