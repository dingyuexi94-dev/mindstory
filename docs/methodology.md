# Research methods and limitations

MindStory is a game-based interaction research prototype. It has no clinical validation, clinical or disease-risk scoring, diagnostic function or medical advice. It ships with no participant observations or clinical benchmarks.

## Task design

Hidden Blossoms varies whether one distractor shares the cue shape, while keeping option count, rule and deadline fixed. Changing Rivers balances stays and switches following an initial baseline. Participants see the rule cue and proceed at their own pace between boards. Differences can reflect cue reading, preparation, motor interaction and rule demands.

Echoes separates encoding and recall. Positions are stable within the board, markers disappear before response, and the three targets can be selected in any order. A replay after interrupted encoding or recall can increase familiarity with the positions.

Reunion matches Stillness in board count, target count, option count, cue and deadline. Its paired configurations shift target placement. Differences can reflect practice, fatigue, order, layout or other aspects of the session. Fixed chapter order does not isolate any causal effect.

The layout is a bounded CSS grid populated by a seeded shuffle with no rejection loop. Viewport and input-device differences affect target size and timing even though the discrete grid is stable.

## Measurement and interpretation

A double animation-frame callback provides a browser-frame onset proxy. It does not provide a calibrated physical display timestamp. Event handling, browser scheduling and timer delivery contribute error. Focus loss excludes the attempt, but an interruption can occur without changing focus.

Pointer offset identifies where recorded clicks land relative to a target rectangle. Decorative ripples, sand and paths are drawn elements. No motion trajectory or continuous pointer stream is measured. Time between correct selections may combine seeking, movement, errors and waiting.

Per-condition sample counts are small. Missing first responses and missing successes have no observed reaction time. Grouped medians and counts describe a single session and do not imply population norms, causal effects or clinical performance. Development screenshots show scripted browser actions and do not represent participant findings.

## Privacy and accessibility

Processing stays in the current browser. Optional saved sessions and downloaded CSVs remain on the user's device. A random session ID does not guarantee anonymity if an export is joined to outside information. The spatial memory task remains visually oriented even though the interface supports keyboard input, device touch, text size, contrast and reduced motion. Screen-reader equivalence and cross-device timing equivalence have not been established.
