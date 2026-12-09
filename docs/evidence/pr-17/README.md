# PR 17 client UI evidence

These captures come from the running client with `PrintWindow`, not from
`DrawToBitmap`. `DrawToBitmap` skips the child `TextBox` hint painting in
MaterialSkin, so it would misrepresent empty fields.

| File                       | Screen                                    |
| -------------------------- | ----------------------------------------- |
| `01-login.png`             | Sign in, 1280x800                         |
| `02-register.png`          | Sign up with the 18+ date-of-birth gate   |
| `03-forgot-reset.png`      | Password recovery, reset step             |
| `04-main-rooms.png`        | Rooms, single match                       |
| `05-main-date-mode.png`    | Rooms, date mode with the rose palette    |
| `06-main-chats.png`        | Chats empty state                         |

The Visual Studio WinForms Designer was not opened for a save/reopen round
trip. Build, xUnit, and the layout assertions in `apps/client/Tests` are the
automated evidence.
