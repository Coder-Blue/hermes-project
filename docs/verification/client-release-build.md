# Windows client release pipeline verification

Date: 2026-12-13

Branch: `ci/client-release-build` (stacked on `feat/client-server-integration`)

## What changed

- `.github/workflows/client-build.yml` builds on `v*` tags and manual dispatch.
- It publishes a self-contained win-x64 single-file client, creates
  `Hermes-<version>-win-x64.zip`, and compiles
  `Hermes-<version>-win-x64-setup.exe` with Inno Setup 6.
- Both assets are workflow artifacts; tag builds create or update the GitHub
  Release and upload both assets.
- `apps/client/installer/hermes.iss` installs per user under
  `{localappdata}\Programs\Hermes` with Start Menu and optional desktop
  shortcuts, an uninstaller, and an optional launch task.
- Tag builds require `HERMES_API_URL`, `HERMES_AUTH_MODE=firebase`, and
  `HERMES_FIREBASE_API_KEY`; manual builds warn and use local defaults.

## Local publish and archive evidence

```text
dotnet publish apps/client/client.csproj -c Release -r win-x64 --self-contained true
  -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true
  -p:Version=9.9.9 -p:FileVersion=9.9.9.0 -p:InformationalVersion=9.9.9
  -p:HermesApiUrl=https://api.example.test
  -p:HermesAuthMode=firebase
  -p:HermesFirebaseApiKey=test-key
  -o artifacts/client

publish exit: 0
client.exe 124640890 bytes
client.pdb 73852 bytes
Assets/Icons present; Assets/Font staged from the embedded resources

Compress-Archive -Path artifacts/client/*, LICENSE -DestinationPath Hermes-9.9.9-win-x64.zip
Created Hermes-9.9.9-win-x64.zip
entries=59 icons=53 fonts=3
client.exe: present=True length=124640890
LICENSE: present=True length=1079
FileVersion: 9.9.9.0
ProductVersion: 9.9.9
```

## Workflow validation

```text
actionlint v1.7.12 client-build.yml
exit 0

YAML parse: 17 steps
Resolve the release version
Restore, test, format check, build
Check the client configuration
Publish, stage assets, verify output
Compile and verify the installer
Create and verify the archive
Upload artifact and publish release
```

## Installer validation

Inno Setup is not installed on this Windows host. The workflow's compile step
was run locally and stopped at the expected guard:

```text
Inno Setup 6 is not installed. Expected ISCC.exe under C:\Program Files (x86)\Inno Setup 6.
```

The `windows-latest` image lists Inno Setup 6.7.1. The `.iss` was checked for the
AppId, name, version parameter, per-user directory, lowest privileges,
`x64compatible`, output name, uninstall display icon, Start Menu/desktop icons,
run-after-install task, recursive publish source, LICENSE, and icon source: 26
of 26 checks passed.

## Unverified

The installer compile, installation, shortcut creation, launch checkbox, and
uninstall were not run locally. No GitHub-hosted release run was triggered from
this workstation; SmartScreen behavior for an unsigned installer is documented
but not exercised.
