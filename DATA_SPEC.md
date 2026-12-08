# Data specification

Each new session has a random UUID and a 32-bit layout seed. Changing the seed resets the current session. The layout seed and chapter-specific seeds permit reproduction without storing any personal data. Time is relative to the recording context and uses `performance.now()`. Events have a 1-based order, chapter, practice flag, 1-based trial number and attempt number where applicable. Replayed boards retain their trial number and receive a fresh attempt number.

| Event | Meaning and fields |
| --- | --- |
| `task_start` | Derived seed, stimulus count, planned trial count and number of already completed boards on resume. |
| `trial_start` | Ordered grid with target IDs and flags, cue, condition, rule, trial type, encoding duration and response deadline. |
| `encoding_onset` | Frame-based onset of marked positions. |
| `stimulus_onset` | Frame-based response-board onset, including the unmarked recall board in Echoes. |
| `click`, `keyboard_select`, `keyboard_navigation` | Cell IDs, input method, arrow key where applicable and live pointer geometry when measured. |
| `correct_select`, `incorrect_select`, `repeat_select` | Scored outcome. A repeated cell is a repeat regardless of its original outcome. |
| `trial_end` | Completion reason, validity, hits, targets, errors, repeats, omissions and first-response and first-success timing. |
| `task_complete` | Number of boards completed, including boards ending at deadline. |
| `focus_lost`, `focus_restored`, `layout_resize` | Browser focus/visibility transitions and layout changes during task interaction. Viewport size is logged per event; board size is recorded on stage onset and available resize events. |

Single-target trials end at first success or 7,500 ms. Echoes presents marked locations for 2,600 ms and then ends recall on the third hit or after 11,000 ms. An input handled at or after the deadline is logged without scoring. Attempts interrupted by focus loss or departure are invalid, and omissions are undefined for them.

## Metric definitions

- **First response / success** subtract response-board onset from the first eligible selection / first correct selection. The corresponding median excludes missing values. Error selections can establish first response.
- **Successful selection interval** is elapsed time between successive hits within the same valid trial. The first hit contributes no interval. It is distinct from stimulus reaction time and may include intervening errors.
- **Hits / targets** sums correct unique targets over planned targets in valid trials. **Errors** are first selections of wrong cells. **Repeats** are subsequent selections of already selected cells. **Omissions** are unmatched targets at a valid deadline; completing a board gives zero omissions.
- **Pointer offset** is `sqrt((2x − 1)^2 + (2y − 1)^2)`, where x and y are fractions of the target bounding width and height measured from its top-left corner. The center has offset 0; an edge midpoint has offset 1. Target dimensions use CSS pixels. The plot uses successful pointer selections; keyboard input creates no coordinates.
- **Condition comparisons** use eligible trial counts and separate medians. Differences subtract the reference median from the comparison median. The first Changing Rivers board is baseline and excluded from the stay/switch comparison. The histogram uses eight equal-width bins from zero to the observed maximum rounded up to a 500 ms boundary.
- **Eligibility**: formal charts and summaries exclude practice and invalid attempts. Event views retain both. Neither CSV contains dates, persistent participant identifiers or personal details. String fields are escaped and spreadsheet formula-like prefixes are neutralized.

Saving is opt-in and retains up to 20 session snapshots, subject to a serialized size limit. Damaged or inaccessible history is ignored with a notice. Clearing history preserves the live tab session.
