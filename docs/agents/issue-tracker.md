# GitHub Issues

Track issues and specifications in `forbish/dynamic-backgrounds` using `gh`.
Before creating an issue, verify the target with `gh repo view --json nameWithOwner`.

**PRs as a request surface: no.**

## Working with issues

- Publish a ticket with `gh issue create --title "..." --body "..."`.
- Find open tickets with `gh issue list --state open`. Filter with `--label` as needed.
- Fetch the ticket and discussion with `gh issue view <number> --json number,title,body,labels,comments`.
- Update labels with `gh issue edit <number> --add-label <label>` or `--remove-label <label>`. Use [the triage labels](triage-labels.md).
- Link child issues with `gh issue create --parent <parent>` and record blockers with `gh issue edit <child> --add-blocked-by <blocker>`. A ticket is ready to start when all blockers are closed.
- Explain the resolution with `gh issue comment <number> --body "..."` before running `gh issue close <number>`.
