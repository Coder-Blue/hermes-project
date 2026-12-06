# GitHub Language Policy

Hermes is a two-language product: C# for the Windows client and TypeScript for
the Hono server. GitHub should report both as primary languages, not the
installed agent skills, documentation, or vendored lint plugin.

Third-party material is excluded from language statistics through the root
`.gitattributes`:

```text
.agents/** linguist-vendored linguist-detectable=false
.claude/** linguist-vendored linguist-detectable=false
.codex/** linguist-vendored linguist-detectable=false
.opencode/** linguist-vendored linguist-detectable=false
tools/oxlint/anti-slop/** linguist-vendored linguist-detectable=false
docs/** linguist-documentation linguist-detectable=false
*.md linguist-documentation linguist-detectable=false
```

The product code is:

- `apps/client/**/*.cs` for the Windows client;
- `apps/server/src/**/*.ts` for the server.

Configuration files, JSON, YAML, and shell scripts are small by design. Do not
mark the product source as vendored.

When adding a generated bundle or a vendored runtime, place it under an excluded
directory or add a narrow `linguist-detectable=false` rule. Do not hide product
source to make the percentages look better.
