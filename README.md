# Offshore days

A hand-painted 3D surfing game for phone and desktop. It runs in the browser, with no build step.

- `docs/` is the whole game, and what GitHub Pages serves.
- `tools/` has the release script and the scripts that made the surfers.
- `test/` has checks and picture scripts. Those ending in `.cjs` need [Playwright](https://playwright.dev).

## Play it locally

```bash
npm start
```

Then open http://localhost:8080. Add `?home` to try the Home Screen version.

## Put it online

In the repository: Settings, Pages, "Deploy from a branch", branch `main`, folder `/docs`.

Before every push that changes `docs/`:

```bash
npm run release
```

This gives the game a new version number. Without it, phones that already have the game keep the old one.

## Add it to a phone

- iPhone: open the address in Safari, Share, Add to Home Screen.
- Android: open it in Chrome, menu, Add to Home screen.

## Send feedback

Press the speech bubble, tap what you mean, write a note and send it. The game adds the note, a picture of the moment and the
last twenty seconds of the ride to one secret gist on your own GitHub account. The newest 20 reports are kept.

The first time, it asks for a GitHub key: a fine-grained token with only the account permission "Gists: Read and write".
The key stays on the phone. A secret gist is not listed anywhere, but anyone with its link can read it.

To fetch the reports into `feedback/`:

```bash
npm run feedback                   # where the gh command is logged in to your GitHub
npm run feedback -- <gist link>    # anywhere
```

## Made with

- [Three.js](https://threejs.org), MIT licence
- Surfers' bodies, hair and skin based on [MakeHuman](http://www.makehumancommunity.org) assets, CC0
- Fonts Kaisei and Zen Maru Gothic, SIL Open Font License

Board and wave names belong to their owners. This game is not connected with them.
