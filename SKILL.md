# SKILL.md

The managed skill set is installed in `.agents/skills/`, which is the shared
project path for OpenCode, Codex, and Antigravity. The CLI also supports Claude
Code and other runtimes; this repository does not install those mirrors.

`skills-lock.json` pins every managed package. Use `npx skills list` to inspect
the live set, `npx skills update` to update, and `npx skills add` to add a new
skill.

## Installed skills

| Skill                                 | Source                            | Use                                                    |
| ------------------------------------- | --------------------------------- | ------------------------------------------------------ |
| `find-skills`                         | `vercel-labs/skills`              | discover a skill before hand-rolling a capability      |
| `github-actions`                      | `callstackincubator/agent-skills` | workflow patterns, artifacts, and `gh` usage           |
| `improve-codebase-architecture`       | `mattpocock/skills`               | find deepening opportunities and refactor seams        |
| `codebase-design`                     | `mattpocock/skills`               | deep-module vocabulary and interface design            |
| `grill-me`                            | `mattpocock/skills`               | stress-test a plan or design before implementation     |
| `pragmatic-functional-programming`    | `whatiskadudoing/fp-ts-skills`    | 80/20 functional TypeScript                            |
| `functional-programming-fundamentals` | `whatiskadudoing/fp-ts-skills`    | pure functions, composition, pointfree style           |
| `ponytail`                            | `dietrichgebert/ponytail`         | smallest complete change, no over-engineering          |
| `caveman`                             | `juliusbrussee/caveman`           | terse communication when the user asks for it          |
| `context7`                            | `intellectronica/agent-skills`    | current library documentation via the Context7 API     |
| `typescript-best-practices`           | `backnotprop/pstack`              | strict, readable TypeScript                            |
| `typescript-advanced-types`           | `wshobson/agents`                 | generics, conditional and mapped types                 |
| `install-anti-slop`                   | `dmmulroy/anti-slop`              | install and update the vendored Oxlint plugin          |
| `untangle-codebase`                   | `caldoai/skills`                  | dependency and duplication audit                       |
| `thermo-nuclear-code-quality-review`  | `cursor/plugins`                  | high-bar independent code review                       |
| `nix-best-practices`                  | `alleneubank/claude-code`         | reproducible shells if the project adopts Nix          |
| `hono`                                | `honojs/skills`                   | Hono routing, middleware, validation, streaming, tests |
| `winforms-expert`                     | `dotnet/skills`                   | WinForms designer, layout, data binding, controls      |
| `modern-csharp`                       | `codewithmukesh/dotnet-agent-kit` | .NET 10 and C# 14 language features                    |
| `impeccable`                          | `pbakaus/impeccable`              | UI craft, audit, and polish                            |
| `design-taste-frontend`               | `leonxlnx/taste-skill`            | anti-slop visual direction and finish gate             |

Graphify is installed separately in each runtime:

- `.opencode/skills/graphify`
- `.codex/skills/graphify`
- `.agents/skills/graphify` is not duplicated; the shared rules live in
  `.agents/rules/graphify.md` and `.agents/workflows/graphify.md`.

## Skill routing

The role table in `AGENT_DIRECTORY.md` is authoritative. These rules are not
optional:

1. Run `graphify query "<question>"` before the first grep or source read for a
   codebase question when `graphify-out/graph.json` exists. Use
   `graphify path` for relationships and `graphify explain` for a concept.
   Re-index after code changes with `graphify update .`.
2. Use `context7` before changing a third-party API. Search for the library id,
   fetch the focused topic, and cite the retrieved library and version in the
   pull request.
3. Use `hono` before adding routes, middleware, validation, streaming, or
   request-level tests.
4. Use `winforms-expert` and `modern-csharp` before changing the Windows client.
5. Use `impeccable` and `design-taste-frontend` before UI polish. The product
   keeps its content and order; polish starts from the existing direction.
6. Use `thermo-nuclear-code-quality-review` and `untangle-codebase` from the
   reviewer role, never as a substitute for the author's own checks.
7. Use `ponytail` by default and `caveman` only when the user asks for terse
   communication.

## Anti-slop

The plugin is vendored from `dmmulroy/anti-slop` through the
`install-anti-slop` skill. The exact commit is in `skills-lock.json`. The entry
point is `tools/oxlint/anti-slop/index.ts`; provenance and local adaptations are
recorded in `tools/oxlint/anti-slop/UPSTREAM.md`.

All generic rules are enabled at error level in `.oxlintrc.json`. The
`require-readable-spacing` rule is autofixable; run `pnpm lint:fix` then
`pnpm format` before deciding a finding is real. Do not suppress a rule, weaken
its severity, or add an unsafe cast to make lint pass. A cast that is genuinely
safe gets a `SAFETY:` comment that states the checked invariant.

`@oxlint/plugins` is pinned to the installed `oxlint` version so the rule host
and the plugin move together. `oxfmt` is configured in `.oxfmtrc.json` and
ignores installed agent skills and the vendored plugin.

## Graphify

This repository uses the local Graphify CLI. The integration follows the
official guides:

- OpenCode: `.opencode/plugins/graphify.js`, `.opencode/skills/graphify`, and
  the graphify section in `AGENTS.md`.
- Codex: `.codex/hooks.json`, `.codex/skills/graphify`, and the same
  `AGENTS.md` section.
- Antigravity: `.agents/rules/graphify.md`, `.agents/workflows/graphify.md`,
  and `.agents/mcp_config.json` for the hosted MCP server.

Install the CLI once:

```bash
uv tool install graphifyy
```

Build or refresh the graph:

```bash
graphify update .
# or, from an agent session:
# OpenCode: /graphify .
# Codex: $graphify .
```

The optional hosted MCP server is `https://api.graphify.com/mcp`. The local CLI
setup does not require MCP. If the hosted server is used, complete the OAuth
prompt in the client and keep the local CLI and hosted MCP from being configured
twice in the same runtime.

## Adding or updating a skill

1. Open an issue or a dedicated chore branch for the skill change.
2. Run `npx skills add <source> --skill <name> -a opencode codex antigravity --copy`.
3. Review the installed `SKILL.md` and any scripts before committing.
4. Update this file and `AGENT_DIRECTORY.md` routing if the role mapping changes.
5. Commit `skills-lock.json` with the skill files.

Do not install, update, or vendor a skill inside an unrelated feature branch.
