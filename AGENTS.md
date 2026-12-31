# Working on Dynamic Backgrounds

For initial setup, select `mattpocock-skills:setup-matt-pocock-skills` once. For ongoing work, follow the guides below.

## Agent skills

### Issue tracker

Track issues and specifications in [GitHub Issues](docs/agents/issue-tracker.md). Keep external PR intake off.

### Triage labels

Use one of the [five triage states](docs/agents/triage-labels.md).

### Domain docs

All backgrounds and the configurator share one domain. Follow the [domain guidance](docs/agents/domain.md).

## Delivery

Follow [Development](DEVELOPERS.md) and [Releases](RELEASING.md). Agree on observable outcomes, reproduce bugs first and test the affected renderer in both the gallery and an exported page.

Each background and the gallery have independent versions. Update only the affected component changelogs for runtime changes. The root changelog belongs to the gallery. Keep ownership migrations separate and leave Contractor-managed scripts to Contractor. Merging to main can publish releases and refresh Pages.

For handoffs, check existing branches, worktrees and PRs first. Agree on scope, owner and stopping point. Preserve unrelated changes, review the staged diff and report the exact commit, checks, remaining risks and next step. Respect holds. Labels and comments do not authorize publication or deployment.
