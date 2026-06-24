# GitView

GitView is a concise Git insight extension for VS Code. It focuses on three daily workflows: current file history, current branch history, and line-end last-editor annotations.

## Features

- Full current file commit history for the active editor.
- Click any file-history commit to show the change introduced by that commit for the current file.
- Full current branch commit history, across all authors.
- Click any branch-history commit to open that commit's full patch content.
- Line-end annotations showing the last editor for each line.
- Remote link generation for GitHub, GitLab, and Gitee.

## Commands

- `GitView: Toggle Annotate`
- `GitView: Show File History`
- `GitView: Compare File with Commit`
- `GitView: Refresh File History`
- `GitView: Refresh Current Branch History`
- `GitView: Show Commit Details`
- `GitView: Compare with Revision`
- `GitView: Open on Remote`

## Common Workflows

### Show the last editor for each line

Right-click inside an editor and choose `GitView: Show Last Editor Per Line`. GitView adds inline author, date, short hash, and summary metadata at the end of each line. Hover the annotation for the full commit hash and author details.

### Inspect the current file history

Open a file and use the GitView Activity Bar. The `Current File History` view shows all commits that touched the active file. Click a commit to open the diff for that commit's change to the file.

You can also right-click a file and choose `GitView: Show File History`, then pick a commit from the quick pick list.

### Review current branch history

Open the GitView Activity Bar item and use `Current Branch History`. It lists all commits reachable from the current branch, across all authors. Click a commit to open its full `git show` patch content. `Commit Details` also updates with metadata and changed files.

### Open remote links

Run `GitView: Open on Remote` from an editor or selected commit. GitView detects GitHub, GitLab, and Gitee remotes and opens the matching file or commit URL.

## Requirements

- VS Code 1.92 or newer.
- Git installed and available on `PATH`.
- An opened folder that contains a Git repository.

## Development

```bash
npm install
npm run compile
npm test
npm run package
```

## Known Limits

- Remote integrations are URL-based in this version. GitHub/GitLab/Gitee API token workflows are not implemented yet.
- Commit, push, pull request review, and issue workflows are out of scope for the first version.
- The UI uses VS Code native tree views and commands rather than custom webviews.
