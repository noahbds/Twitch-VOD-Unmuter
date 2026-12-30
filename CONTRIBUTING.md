# Contributing

Thanks for wanting to help! You can write in any language.

## Problems, ideas and questions

[Open an issue](https://github.com/noahbds/Twitch-VOD-Unmuter/issues/new/choose).
For a problem, the quickest way is the extension's menu: *Help*, then *Report a
problem* (version 3.3.2 or later). It fills in the technical details for you.

What may come next is in [docs/IDEAS.md](docs/IDEAS.md).

Found a security problem? Don't open an issue: see [SECURITY.md](SECURITY.md).

## Changing the code

For anything bigger than a small fix, open an issue first, so we can agree on
it before you spend time on it.

1. Fork the repository and make a branch from `main` (not from
   `dev-debugging`, which has extra developer tools).
2. You need [Node.js](https://nodejs.org) 22 or newer. Then:

   ```bash
   npm ci
   npm run dev          # Firefox, reloaded on every change (dev:chrome for Chrome)
   ```

3. Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the parts fit
   together, and the rules for the code.
4. Before you open the pull request:

   ```bash
   npm run format
   npm run lint
   npm run lint:comments
   ```

5. Try it on a real VOD, in Chrome and Firefox if you can, and say in the pull
   request what you tried.

The automated tests aren't on `main`, so `npm test` and `npm run check` won't
work in your copy. That's expected: the maintainer runs them on your change.

Please don't change the version number: that's done at release time.

## Translations

The extension is in English, Spanish, French and Russian. The texts are in the
`-texts.js` files under `src/`, by English text. Corrections are welcome, as a
pull request or in an issue. If you add or change a text, the build stops until
it's translated in every language: do your best, and say which ones you aren't
sure of.

## License

By contributing, you agree that your work is published under the project's
[MIT license](LICENSE).
