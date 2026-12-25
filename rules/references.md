## References

Outside material the project draws on (articles, papers, maps, films, places, data)
lives in `references/`, one markdown file per source, so people, agents and Shunji can
find it the same way in every repo.

- **One source, one file:** `references/<topic>/<source>.md`, in lowercase words
  joined by hyphens. A saved copy or picture of the source sits beside it under the
  same name: `kamo.md`, `kamo.png`.
- **Start with these fields:**

  ```yaml
  ---
  title: Kurashiki Bikan Historical Quarter
  kind: place
  url: https://example.org/kurashiki
  accessed: 2026-12-25
  ---
  ```

  - `title`, `kind` and `accessed` are required, and `url` when the source is online.
    Link the page a person would read, not its API or download.
  - `kind` is one of `article`, `paper`, `book`, `map`, `image`, `video`, `place`,
    `data`, `repo`.
  - `accessed` is the day someone last opened the source and checked the note
    against it. Editing the note's wording doesn't change it.
  - Optional: `creator`, `published`, `rights`, and `tags` as a list. Leave a field
    out when it is unknown; never guess it.
  - Put a value in double quotes when it contains a colon followed by a space, or a
    space followed by `#`: `title: "Kyoto: A Street Atlas"`. Unquoted, the colon makes
    all the fields unreadable, so Shunji's filters miss the file, and the `#` silently
    cuts the value short.
- **Then the note,** under the title as its `#` heading: `## Summary` (required) says
  what the source shows, in a few sentences; `## Takeaways` says what the project can
  use; `## Limits` says what the source doesn't establish, and which parts nobody has
  opened or watched.
- **Summarize, don't copy.** Quote only the short passage a point depends on. Commit a
  copy or picture only when its license allows it, and record that in `rights`.
  Anything else goes in `references/_local/`, which `.gitignore` lists.
- **Keep the source apart from the thinking.** Comparisons and conclusions stay in
  `docs/` and link to the reference. If the source belongs to another repo's
  references, link there instead of copying the note.
- **Don't keep an index or a "used in" list by hand;** both go stale. Search for the
  file's name to find its uses.
- **Convert old citations when you touch them,** not in one sweep.
