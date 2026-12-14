# Media assets

The media page runs inside the WinForms WebView2 control.

- `index.html` and `media.js` are first-party.
- `livekit-client.umd.js` is the browser bundle from
  `livekit-client@2.26.3`, vendored so the client has no runtime CDN
  dependency. It exposes `window.LivekitClient`.
- `livekit-client.LICENSE.txt` is the upstream Apache-2.0 license.

Update the bundle from the `livekit-client` npm package and refresh the license
file in the same change.
