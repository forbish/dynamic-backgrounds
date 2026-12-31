# GitHub Issues

Track issues and specifications in `forbish/dynamic-backgrounds` using `gh`.
Before creating an issue, confirm the repository, published default branch and enabled tracker with `gh repo view --json nameWithOwner,defaultBranchRef,hasIssuesEnabled` and `git ls-remote --symref origin HEAD`. Search existing issues first.

**PRs as a request surface: no.**

## Working with issues

- Publish a ticket with `gh issue create --title "..." --body "..."`.
- Find open tickets with `gh issue list --state open`. Filter with `--label` as needed.
- Fetch the ticket and discussion with `gh issue view <number> --json number,title,body,labels,comments`.
- Update labels with `gh issue edit <number> --add-label <label>` or `--remove-label <label>`. Use [the triage labels](triage-labels.md).
- Link child issues with `gh issue create --parent <parent>` and record blockers with `gh issue edit <child> --add-blocked-by <blocker>`. A ticket is ready to start when all blockers are closed.
- Explain the resolution with `gh issue comment <number> --body "..."` before running `gh issue close <number>`.

## Local work

Keep private notes and one-off reports in `.scratch/<feature>/`. Use `spec.md` and numbered `issues/NN-slug.md` tickets with a Status line, acceptance examples, checks and blockers. Keep secrets out.

Before writing in each clone, locate the local exclusion file with `git rev-parse --path-format=absolute --git-path info/exclude`. Preserve its entries and add `/.scratch/` once. Linked worktrees share this file. Stop if `git ls-files -- ':(icase,literal).scratch'` lists anything or `git check-ignore -v .scratch/probe` fails to confirm the local rule. Keep personal paths out of shared `.gitignore`. Ignored notes need a separate backup.
