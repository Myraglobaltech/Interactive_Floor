# Mo-SEN Studio desktop client

This wrapper runs the existing dashboard, games, calibration UI, and FastAPI LiDAR service locally. The client does not open GitHub Pages, and the installed copy is usable without internet. It targets Windows x64.

## Build on Windows

Install Node.js LTS and Python 3.11 (the backend's pinned NumPy version may not yet support every newer Python release). From this directory:

```powershell
npm install
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r ..\Backend\requirements.txt pyinstaller
npm run build:win
```

The installer is written to `release/`. It bundles the local web frontend and backend service. Packaged runs open in kiosk mode. In the Admin tab, use **Launch at Windows sign-in** to control automatic startup for the current Windows user. To run a packaged build windowed for support, start it with `MOSEN_WINDOWED=1`.

The app selects a free localhost port for its local service, then opens the UI from that service. Its LiDAR COM port is selected in the Admin page. Install the USB serial adapter driver on the client computer if Windows does not enumerate it.

## Private source and updates

Keep the source repository private. Do not put a GitHub personal access token in the app. A customer app cannot safely authenticate to a private GitHub repository with a token embedded in its files.

For update delivery, use a separate distribution endpoint with public installer assets, or a small authenticated update service that keeps the repository credential server-side. The included workflow builds from this private source repository and publishes only the installer and `latest.yml` to a separate releases repository. Create a repository secret named `MOSEN_RELEASES_REPOSITORY` containing `owner/repository`, and `MOSEN_RELEASES_TOKEN` containing a fine-grained token that can publish releases to that repository. If that distribution repository is public, customers can download the packaged app but cannot browse the private source repo. If the distribution repository is private, an update proxy and per-device authorization are needed; do not embed a personal token in the app.

`main.cjs` checks after startup and every six hours when online; the app header shows check, download, and error status, and Admin includes a manual **Check updates** control. A check/download failure leaves the installed version running. The downloaded update is installed when the app closes. The builder embeds the generic update feed in `resources/app-update.yml` inside the installed app, and the build writes `latest.yml` with the installer hash and size beside the release asset. The workflow publishes the installer and `latest.yml` to the distribution release. The app uses the local Python serial bridge for COM access, so it does not depend on a browser Web Serial chooser.

If using GitHub Releases directly, place only customer installer/update artifacts in a separate public releases repository; the private source repository remains private, but the published app bundle can still be downloaded and inspected. Restricting downloads requires an authenticated service and per-client credentials, not a secret compiled into this app.

## Release checklist

1. Update the app version in `DesktopClient/package.json`.
2. Create a matching version tag such as `v1.0.1` in the private source repository.
3. The included workflow builds on Windows and publishes the installer and `latest.yml` to the configured distribution repository.
4. Test an offline launch and an update on a separate client machine before rollout.
5. For customer distribution, sign the Windows installer with your organization's code-signing certificate.

The administrator code and frontend source are still present in the installed application. This packaging removes normal browser access and discourages casual inspection; it does not make client-side software impossible to inspect.
