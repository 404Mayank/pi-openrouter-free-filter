# Publishing

People can install this from GitHub (`git:github.com/404Mayank/pi-openrouter-free-filter`) or npm (`npm:pi-openrouter-free-filter`). GitHub installs follow `main`, so anything pushed there reaches them on their next update. npm installs only change when a version is published.

## Release an update

1. Try the change in Pi:

   ```sh
   pi -ne -e ./extensions/openrouter-free-filter.ts
   ```

   Open `/model` and check the list. `-ne` keeps other installed extensions out of the way.

2. If it was tested on a newer Pi, update the version in the README's badge and requirements.

3. Add the new version at the top of `CHANGELOG.md`. Pi shows this entry to people after they update, and matches it to the version in `package.json`:

   ```md
   ## [0.1.1] - YYYY-MM-DD

   - What changed, in words a user would understand.
   ```

4. Commit, then raise the version. `npm version` updates `package.json`, commits and tags it:

   ```sh
   git commit -am "Describe the change"
   npm version patch   # 0.1.0 → 0.1.1; use minor for new features
   ```

5. Check what will be published, then publish and push:

   ```sh
   npm pack --dry-run
   npm publish
   git push --follow-tags
   ```

6. Check that it arrived:

   ```sh
   npm view pi-openrouter-free-filter version
   pi update npm:pi-openrouter-free-filter
   ```

For README-only changes, a push is enough for GitHub. The npm page keeps the old README until the next version is published.

## npm login

`npm publish` needs an npm account with two-factor authentication. Log in once per machine with `npm login`, and check with `npm whoami`.

## If a release is broken

Publish a fixed version. A published version number can't be reused, even after unpublishing. To warn people off the broken one:

```sh
npm deprecate pi-openrouter-free-filter@0.1.1 "Broken, use 0.1.2"
```

## Pi package gallery

[pi.dev/packages](https://pi.dev/packages) lists npm packages that have the `pi-package` keyword, which `package.json` already includes.
