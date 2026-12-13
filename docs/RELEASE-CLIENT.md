# Client releases

`client-build` builds, tests, and packages the Windows client as a portable zip
and a per-user Inno Setup installer. A tag push creates a public GitHub Release
with both assets. A manual dispatch produces the same files as workflow
artifacts and never creates a release.

Workflow: `.github/workflows/client-build.yml`.

## What the workflow does

1. Resolves a SemVer version from the tag or the manual input.
2. Restores, tests, and formatting-checks the client.
3. Builds with warnings as errors.
4. Publishes a self-contained, single-file `win-x64` executable with the
   repository Variables forwarded as MSBuild properties.
5. Stages the font assets and verifies `client.exe`, `Assets/Icons`, and
   `Assets/Font` exist.
6. Compiles the per-user installer and verifies
   `Hermes-<version>-win-x64-setup.exe` exists.
7. Zips the publish output plus `LICENSE` as
   `Hermes-<version>-win-x64.zip`.
8. Uploads the zip and the installer as one workflow artifact for 14 days.
9. On tag pushes, creates the GitHub Release when it is missing and uploads
   both assets with `gh release upload --clobber`. On manual runs, this step is
   skipped.

The job runs on `windows-latest` with a 30-minute timeout under the
`Client Release` environment, so its status appears in the repository
Deployments section. It requests `contents: write` for release creation and
asset upload. The runner image includes Inno Setup 6; the workflow uses
`C:\Program Files (x86)\Inno Setup 6\ISCC.exe` and falls back to `iscc.exe` on
`PATH`.

## One-time repository setup

Set three repository Variables under Settings, Secrets and variables, Actions,
Variables:

| Variable                   | Value                                                        |
| -------------------------- | ------------------------------------------------------------ |
| `HERMES_API_URL`           | HTTPS base URL of the Hermes API, no trailing slash          |
| `HERMES_AUTH_MODE`         | `firebase` for every release build                           |
| `HERMES_FIREBASE_API_KEY`  | Firebase web API key for the project the client talks to     |

A tag build fails when any of the three is missing or when the auth mode is not
`firebase`, so a release cannot silently point at localhost or dev auth. A
manual dispatch may omit them and gets the local development defaults with a
workflow warning.

All three are Variables, not secrets. The Firebase web API key is a public client
identifier; access is controlled by Firebase security rules and App Check, not
by hiding the key. The API URL is not a credential either. A secret is for a
value that must not be readable, and a build property is not a safe place for
one. The workflow passes these values only to `dotnet publish`; nothing is
written into the repository.

No personal access token is needed. Release steps use the built-in
`GITHUB_TOKEN` through the `contents: write` permission declared in the
workflow.

Inno Setup 6 is only needed for local installer builds. The `windows-latest`
runner already has it.

The `Client Release` environment is created on first use. Add a required
reviewer there if a release must wait for a human approval.

## Cut a release

Start from a green `main` and a passing local gate. Then tag the exact commit
that should ship:

```powershell
git tag v1.0.0
git push origin v1.0.0
```

The tag pattern is `v<major>.<minor>.<patch>` with an optional prerelease
suffix, for example `v1.0.0` or `v1.2.0-rc.1`. Build metadata after `+` is not
accepted. The version is the tag without the leading `v`; `FileVersion` uses the
numeric core plus `.0` (for example `1.2.0.0`), and `InformationalVersion` uses
the full version.

Watch the `client-build` run in the Actions tab. On success:

- the run has an artifact named `Hermes-<version>-win-x64` containing
  `Hermes-<version>-win-x64.zip` and
  `Hermes-<version>-win-x64-setup.exe`;
- the release at `https://github.com/<owner>/<repository>/releases/tag/<tag>`
  exists with both assets attached.

Re-running the workflow for the same tag is safe. The release is reused when it
already exists, and the assets are replaced because the upload uses `--clobber`.
Do not move or reuse a published tag; publish a new version instead.

## Manual build

Use this to test the pipeline or produce a build without a tag:

1. Open Actions, select `client-build`, then Run workflow.
2. Optionally enter a SemVer such as `1.3.0-rc.1`. The leading `v` is optional.
3. Leave the input empty to build `0.0.0-dev.<run number>`.

The run uploads `Hermes-<version>-win-x64` as a workflow artifact, downloadable
from the run summary for 14 days. The artifact contains both the portable zip
and the installer. It does not create or modify a GitHub Release, even when the
run is started from a tag ref.

## Where users download

Users download from the repository Releases page. Each release has two assets:

- `Hermes-<version>-win-x64.zip`, the portable build. Unzip it and run
  `client.exe`. No installation and no administrator rights are needed.
- `Hermes-<version>-win-x64-setup.exe`, the per-user installer. It installs
  under `%LOCALAPPDATA%\Programs\Hermes` without administrator rights, creates
  a Start Menu shortcut, offers an optional desktop shortcut, and adds an
  uninstaller under Settings, Apps, Installed apps, Hermes. The
  run-after-install checkbox launches `client.exe`. The installer UI is
  English; the product UI stays Vietnamese.

The portable zip contains:

- `client.exe`, the self-contained single-file executable;
- `client.pdb`, when the publish output includes it;
- `Assets/Icons/*.svg`;
- `Assets/Font/*.ttf`;
- `LICENSE`.

The installer installs the same publish output and `LICENSE` under the per-user
program directory. The executable is about 120 MB before compression because it
carries the .NET runtime. The archive is about 50 MB. Windows 10 and Windows 11
on `x64` are the supported targets.

To uninstall, open Settings, Apps, Installed apps, select Hermes, and choose
Uninstall. The uninstaller is also at
`%LOCALAPPDATA%\Programs\Hermes\unins000.exe`.

## SmartScreen and signing

The portable executable and the installer are not code-signed. Windows
SmartScreen may show "Windows protected your PC" on first launch of either file.
Users can choose More info, then Run anyway. Never tell users to disable
SmartScreen or Defender globally, and never suggest running a binary from an
unofficial mirror.

Code signing is a separate change. Until a signing certificate and timestamping
service are configured, the release notes should say both binaries are unsigned.

## Configuration contract

The publish step passes the repository Variables to the client build:

```text
-p:HermesApiUrl=${{ vars.HERMES_API_URL }}
-p:HermesAuthMode=${{ vars.HERMES_AUTH_MODE }}
-p:HermesFirebaseApiKey=${{ vars.HERMES_FIREBASE_API_KEY }}
```

MSBuild global properties override values declared in the project, so a release
build always uses the repository Variables for these three names. Keeping them
in the workflow means a local build can pass its own values without editing the
project.

The property names are the contract between the workflow and the client
configuration layer in `apps/client/Infrastructure/Configuration`. The client
reads the values injected as assembly metadata; at runtime, an environment
variable with the same name (`HERMES_API_URL`, `HERMES_AUTH_MODE`, or
`HERMES_FIREBASE_API_KEY`) takes precedence over the build-time value. Renaming
one side without the other breaks the release configuration without failing the
build.

A tag build fails when a Variable is empty or the auth mode is not `firebase`.
A manual build warns and still produces the release files. A usable release
needs both values. Do not copy a production API URL or key into code, a commit,
or a workflow file.

## Reproduce the packaging locally

These are the workflow steps on a Windows machine with .NET 10:

```powershell
dotnet restore apps/client/client.csproj
dotnet test apps/client/client.slnx
dotnet format apps/client/client.csproj --verify-no-changes --no-restore
dotnet build apps/client/client.csproj --no-restore -warnaserror
dotnet publish apps/client/client.csproj -c Release -r win-x64 --self-contained true `
  -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true `
  -p:Version=9.9.9 -p:FileVersion=9.9.9.0 -p:InformationalVersion=9.9.9 `
  -p:HermesApiUrl=https://api.example.test -p:HermesFirebaseApiKey=test-key `
  -o "$env:TEMP\hermes-release-check\client"
New-Item -ItemType Directory -Path "$env:TEMP\hermes-release-check\client\Assets\Font" -Force
Copy-Item apps/client/Assets/Font/*.ttf "$env:TEMP\hermes-release-check\client\Assets\Font"
Compress-Archive -Path "$env:TEMP\hermes-release-check\client/*", LICENSE `
  -DestinationPath "$env:TEMP\hermes-release-check\Hermes-9.9.9-win-x64.zip"
& 'C:\Program Files (x86)\Inno Setup 6\ISCC.exe' `
  "/DAppVersion=9.9.9" `
  "/DPublishDir=$env:TEMP\hermes-release-check\client" `
  "/DOutputDir=$env:TEMP\hermes-release-check" `
  apps/client/installer/hermes.iss
Test-Path "$env:TEMP\hermes-release-check\Hermes-9.9.9-win-x64-setup.exe"
```

The installer compile requires Inno Setup 6. The `windows-latest` runner has
it; if `ISCC.exe` is not installed locally, the publish and zip checks still run
but the installer compile cannot be checked on that machine.

The font files are embedded resources in the client assembly, so `dotnet
publish` does not copy them to the output directory. The workflow stages them
explicitly to keep the archive layout stable for users and scripts that expect
`Assets/Font`.

## Troubleshooting

- The job stops at Resolve when a tag or input is not SemVer; fix the tag or the
  input and run again.
- A failed restore, test, format, or build step publishes nothing.
- `403` from `gh release create` or `gh release upload` means the token lacks
  `contents: write` or an organization policy blocks release creation.
- A missing `Assets/Font` or `Assets/Icons` directory fails the publish-output
  check before any upload.
- The compile step stops when Inno Setup 6 is missing. Install it locally, or
  run the workflow on `windows-latest`, where it is preinstalled.
- A missing installer usually means `AppVersion`, `PublishDir`, or `OutputDir`
  was wrong; the workflow verifies the output before uploading.
- An environment approval stops the run before the build; approve it or remove
  the protection rule.
- The workflow YAML can be checked locally with `actionlint` when it is
  installed.

## After a release

Record the tag, the run URL, and the hashes of both assets in the release notes
or the verification record when the release matters beyond one run. Do not
commit build artifacts.
