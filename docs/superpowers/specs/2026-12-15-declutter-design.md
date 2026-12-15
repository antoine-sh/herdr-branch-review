# Declutter the branch-review pane

**Why:** at 368px the pane describes itself more than it shows files and the diff.

**Goals:** files and diff stand out; controls appear when useful.
**Non-goals:** changing git behavior or removing any action.

**Approaches:** restyle the existing pieces (picked: small, keeps every action);
tabs for Commits/Changes (rejected: hides state, more clicks);
moving actions to a right-click menu (rejected: hard to discover).

**Design**
- Header: branch name, dim `↓N` when behind (upstream), icon-only fetch.
- Sections: muted label and count; bulk buttons on hover. No strip, capitals or caption.
  Commits is hidden when empty, but loading and error messages still show.
- Commits: one line, subject and dim age; hash and author on the selected one.
- Files: name, then dim folder. `+N −N` at rest, buttons on hover. Discard keeps two clicks.
- Diff: `@@` lines become a thin gap, no edge bar, softer tints.
- Footer: message box on its own row; Commit / Merge / Pull / Push below, only when
  it can run, is running, or explains a block (e.g. Diverged).
