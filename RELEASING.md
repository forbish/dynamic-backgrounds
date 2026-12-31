# Releases

Each background has its own version and changelog. The [root changelog](CHANGELOG.md) covers only the gallery (`preview/`). A background-only change refreshes Pages without bumping the gallery version. Changes to `background.js` or `blur.css` require a version for every renderer and the gallery.

## In a pull request

For each component whose runtime files changed (including the gallery favicon), add **one** numbered section below the empty `## [Unreleased]` heading in its `CHANGELOG.md`. Keep previous entries intact.

```md
## [1.0.1] - YYYY-MM-DD

- Fix a flash when switching themes.
```

Use patch for fixes, minor for features and major for breaking changes. Docs, tests and dependency updates need no bump. A new numbered section alone requests a release.

## How CI selects releases

**verify** uses the base commit’s planner in `.github/scripts/` and `.github/release-components.json`. Register a new background and its packaging paths in a separate, reviewed migration without publishing. Once the gallery supports it, run **Verify and deliver** for that component on the tested `main` commit to publish its first version. After merge, CI publishes each selected tag (such as `shape-field/v1.0.1`), ZIP and checksum.

Pages hosts only the current gallery. Staging requires every release from this run to appear in the stable catalog. For each published background, the gallery, tagged files and jsDelivr responses must match byte for byte. Staging also checks MIME types. Unpublished backgrounds use relative paths.

If CDN propagation delays staging, the previous site stays live. Rerun the failed jobs once the assets are available.

After deployment, CI checks the public gallery, renderer frames, download sources and pinned jsDelivr URLs against the staged bytes and MIME types. It retries briefly while caches update. A failure here flags a site that may already be live. Check the reported URL before retrying. This check cannot roll back Pages or change a release.

**Retry** the original run at the same commit. In **Verify and deliver**, choose a component to retry it on current `main`, or **pages** to redeploy. Existing tags must match the tested commit.

<details>
<summary>First publication and repository settings</summary>

1. Push only after approval. Include both planner scripts and the ownership map. Leave `PAGES_ENABLED` and `AUTO_RELEASES_ENABLED` unset.
2. Observe **verify** on a PR. Require it from GitHub Actions with up-to-date branches. Block direct pushes, force pushes and deletion on `main`. Use GitHub-hosted runners for public PRs.
3. Install Dynamic Backgrounds Publisher only here with Contents write. Restrict the `release-tag` environment to `main`. Set variable `RELEASE_TAG_APP_CLIENT_ID` and secret `RELEASE_TAG_APP_PRIVATE_KEY`.
4. Protect `<component>/v*` for every key in `.github/release-components.json`. Allow only the Publisher to bypass creation. Allow no bypass for updates or deletion. Enable immutable releases, private vulnerability reporting, secret scanning and push protection where available.
5. Set Pages to GitHub Actions, restrict `github-pages` to `main` and set `PAGES_ENABLED=true`.
6. Run **Verify and deliver → bootstrap** once on protected `main`. Confirm each component has a 1.0.0 release and test the jsDelivr export for every background. Set the repository website to the [gallery](https://forbish.github.io/dynamic-backgrounds/), then set `AUTO_RELEASES_ENABLED=true`.

</details>

<details>
<summary>Dependency updates</summary>

[Renovate](https://github.com/forbish/dynamic-backgrounds/issues/3) opens dependency PRs. Only minor and patch updates to the `playwright-core` dev dependency qualify for automerge after required checks pass. Review runner, workflow and Trunk updates manually. Keep Dependabot security updates enabled until Renovate's advisory coverage is verified.

Preview `release/components` with `-Adopt -Language Generic`. Keep both planner scripts together in `.github/scripts/`. Review the library pin, source URLs and file digests together.

The read-only `contractor` check verifies both files. After it passes on a PR and protected `main`, require that check from GitHub Actions and enrol the protected commit for signed Contractor Drafter updates. Keep `trackUpdates: false` so Renovate leaves the library pin to Drafter. Verify the first draft before independent admission.

</details>
