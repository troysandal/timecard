---
name: release-notes
description: Write the App Store / Google Play release notes for a new Enduro Score Cards build. Adds a dated section with the commit SHA and a bulleted "What's New" list, ranked most to least important, to docs/release_notes.md, built from git history since the previous release. Use whenever the user says they are releasing, shipping, submitting, or uploading a build to Apple or Google (TestFlight, App Store Connect, Play Console), or asks for release notes, a changelog, or "what's new" text, even if they don't name the file.
---

# Release notes

Each store release gets one section in `docs/release_notes.md`. The user will read the bullets back when filling in the store's "What's New" field, so they are written for app users, not developers.

## File format

Newest release first, directly under the `# Release Notes` title. Create the file with that title if it doesn't exist.

```markdown
## 2026-12-04 · 3af0b02

What's New
- Pinch to zoom in on your Score Card photo.
- Added a race date to Score Cards
- UI Nits
  - Sprints are now green
  - Button colors: orange for actions, red only for destructive buttons
```

Group the small visual tweaks (colors, fonts, spacing, wording) as sub-bullets under a single last "UI Nits" bullet. Real features and fixes stay as their own top-level bullets above it. Omit "UI Nits" if there are none.

- **Heading**: `## <build> · <short SHA>`. The build is today's date as `YYYY-MM-DD` until the user gives a real build number scheme. If the user supplies a build number, use it instead. If that build string is already in the file, append `-2`, `-3`, and so on.
- **SHA**: `git rev-parse --short HEAD`. This SHA is also the anchor for the next release, so it must be the commit that was actually built.

## Steps

1. **Check the tree.** Run `git status --short`. If there are uncommitted changes outside `docs/release_notes.md`, tell the user the SHA won't describe what they build, and ask whether to continue. Don't commit for them.
2. **Find the last release.** Take the SHA from the topmost heading in `docs/release_notes.md` and confirm it with `git cat-file -e <sha>^{commit}`. If the file is missing or empty (the first release), or the SHA no longer exists (rebase or squash), ask the user which commit to start from. Don't guess, because a wrong baseline either drops changes or repeats old ones.
3. **Read the history.** `git log --no-merges --format='%h %s%n%b' <last-sha>..HEAD`. When a subject is too terse to judge ("Grammar", "fix dirty tests"), look at `git show --stat <sha>` or the diff before deciding whether it matters to users.
4. **Turn commits into bullets.**
   - Merge related commits into one bullet. Five commits building photo support are one line, "Attach a photo to a score card".
   - Write from the user's point of view in plain language, with no commit prefixes like `[tk]` and no file or function names. Start with a verb or the feature name, and keep each bullet to one line.
   - Leave out what users can't see: dependency updates, test fixes, refactors, build config, docs. If nothing user-visible remains, say so rather than padding.
   - Say which race type a change affects only when it isn't obvious ("Delete a check on Time Keeper cards").
5. **Rank.** Most important first: new capabilities, then fixes for things that were broken or lost data, then polish and visual tweaks last (grouped under "UI Nits"). Within a tier, put what most users will notice first. A restyle of button colors belongs at the bottom, and a new feature at the top.
6. **Write it.** Insert the new section at the top of the file with the Edit tool, and show the user the final section in your reply. Leave committing to the user.

If `<last-sha>..HEAD` is empty (nothing new since the last release), don't add a section. Tell the user there is nothing to release.

## Keep in mind

- Never rewrite or reorder earlier sections. They are the record of what shipped.
- Bullets are paste-ready for the store listing, so don't include SHAs or issue numbers inside them.
