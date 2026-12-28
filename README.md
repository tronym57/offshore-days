# Offshore days

A hand-painted 3D surfing game for phone and desktop. It runs in the browser, with no build step.

- `docs/` is the whole game, and what GitHub Pages serves.
- `tools/` has the release script, the surf footage app and the scripts that made the surfers.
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
last twenty seconds of the ride to a private repository called `offshore-days-feedback` on your own GitHub account.

The first time, it asks for a GitHub key: a fine-grained token for that one repository, with "Contents: Read and write".
The key stays on the phone. The game refuses to send anything if the repository is public.

To fetch the reports into `feedback/`:

```bash
npm run feedback
```

## Learn from real surfing

Turns a surf video into pictures of single maneuvers, in one folder for each kind. It needs [ffmpeg](https://ffmpeg.org) and, for YouTube links, [yt-dlp](https://github.com/yt-dlp/yt-dlp). On a Mac: `brew install ffmpeg yt-dlp`.

Open the app, on your own computer:

```bash
npm run footage -- app
```

Paste a link or drop a video file. Claude then finds the maneuvers, names them, sorts the pictures into folders and reads the
board's heading and height off each one; "Learned" shows them beside the same moves in the game. This uses your own Claude Code
and takes some minutes. You can correct anything by hand. The same in Claude Code: `/footage <link>`. Without either:

```bash
npm run footage -- add "<YouTube link or video file>"
```

Write the maneuvers you see to `footage/videos/<video>/moments.json` (the format is in `.claude/skills/footage/SKILL.md`), then:

```bash
npm run footage -- sort <video>
```

```bash
npm run footage -- learn
```

Everything stays in `footage/` on your computer and is never committed. The videos belong to their makers, and YouTube's terms
do not allow downloads without its or the maker's permission: use your own films, or ones you have permission for.

## Made with

- [Three.js](https://threejs.org), MIT licence
- Surfers' bodies, hair and skin based on [MakeHuman](http://www.makehumancommunity.org) assets, CC0
- Fonts Kaisei and Zen Maru Gothic, SIL Open Font License

Board and wave names belong to their owners. This game is not connected with them.
