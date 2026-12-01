<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/d58db703-0833-45c5-9871-4459419dfb1a

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Windows desktop app

Install Node.js, then double-click `run_electron.bat`. The launcher installs the project dependencies, builds the app when the build is missing, and starts the local server and Electron window. After changing the app source, run `npm run build` to refresh the desktop build. Set `GEMINI_API_KEY` as described above to use Gemini features.

The desktop server prefers port `3000` for the Chrome integrations and picks a free port if `3000` is busy. To use a specific port, set `MYRA_ELECTRON_PORT` before launching and point any Chrome integrations you use at the same port. You can also run `npm run electron:dev` once dependencies are installed.
