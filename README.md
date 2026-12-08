![MindStory project banner](assets/banner.svg)
[![Play MindStory](https://img.shields.io/badge/Play-MindStory-477E70?style=for-the-badge)](https://dingyuexi94-dev.github.io/mindstory/)
# MindStory 2.0

**A Journey Through the Garden of Mind** is a local-first browser research prototype for studying how people interact with short game tasks. It builds on the original garden design through independently implemented tasks, stimuli, visuals, and metrics.

## Research Motivation

A final result can hide incorrect selections, corrections, pauses between successful selections, and changes in strategy. MindStory records observable events so the process behind a result can be inspected alongside the outcome.

## The Five Garden Chapters

![Game flow from chapter selection to session review](assets/game-flow.svg)

| Chapter | Formal task |
| --- | --- |
| **Stillness** | Find one ring among plain stones on six boards. |
| **Hidden Blossoms** | Match shape and color with redundant texture cues on six boards, balanced across two distractor conditions. |
| **Changing Rivers** | Follow a shape or texture cue on one baseline, three stay, and three switch trials. |
| **Echoes of the Pond** | Study three marked locations, then select them after the markers disappear, across four boards. |
| **Garden Reunion** | Repeat the Stillness mechanic across six boards with matching counts and deadlines and shifted target placement. |

Formal chapters follow the garden path in order. Each chapter offers two optional practice boards. A user-set layout seed supports reproducible board configurations.

## Interactive Demo

**GitHub Pages deployment pending.** Add the verified live link here after deployment. The expected project URL for a repository named `mindstory` is `https://<owner>.github.io/mindstory/`.

The screenshots below show the actual application. Results shown in the analytics screenshot come from an automated development test session using original stimuli.

![MindStory garden map before a test session](assets/app-garden.png)

![Changing Rivers board showing its rule and cue in a development test session](assets/app-task.png)

![Behavioral analytics from the completed development test session](assets/app-analytics.png)

## Behavioral Data Collection

The event log captures stimulus onset, input modality, selections, focus and viewport changes, task conditions, board layouts, and outcomes. A monotonic clock records time relative to the session. First response and first success share a response-onset reference but can occur at different times. Successful selection intervals measure gaps between hits within a trial. Omissions are counted at valid deadlines. Keyboard selections have no pointer geometry.

## Analytics Dashboard

The dashboard shows chapter completion, errors and omissions, first-response distributions, successful-selection intervals, actual pointer positions and normalized offsets, rule stay and switch comparisons, and performance in the matched repeat task. Formal summaries exclude practice and invalid attempts. Event review retains both. Task-level and event-level CSVs are available for download. Missing measurements have an explicit empty state. See [metric definitions and denominators](DATA_SPEC.md).

## Technical Architecture

![Data flow from browser interactions to the event log, analytics, export, and optional history](assets/data-flow.svg)

HTML and CSS render the garden, and original SVG assets provide the scenery and diagrams. Native JavaScript modules handle seeded boards, trial state, the event clock, metrics, chart rendering, storage, and CSV. All calculations run in the browser. The loopback Node.js server is optional for hosting and required only for the documented local preview. GitHub Pages serves the source files directly.

## Accessibility and Privacy

The interface supports mouse, keyboard, and touch input, with large-text, high-contrast, and reduced-motion options. Current activity stays in tab memory by default. Local history is opt-in and can be cleared in Analytics. Exports contain a session-specific anonymous identifier, relative times, and task data. The application uses no accounts, third-party services, remote assets, or uploads. Browser storage on a Pages project site belongs to the site origin; a repository subpath does not establish a separate storage origin.

## Installation and Testing

Use Node.js 20 or newer. From the project directory:

~~~sh
npm start
npm test
~~~

The default preview is `http://127.0.0.1:4173/`. To preview the GitHub Pages project path, use:

~~~sh
node scripts/serve.mjs 4173 /mindstory/
~~~

Then open `http://127.0.0.1:4173/mindstory/`. To run the optional Chromium test against the mounted preview:

~~~sh
python -m pip install playwright
python -m playwright install chromium
python tests/browser.py --url http://127.0.0.1:4173/mindstory/
~~~

Set `MINDSTORY_CHROME` to an installed Chromium executable to reuse it. Browser tooling is needed only for testing. See the [GitHub Pages release checklist](#github-pages-release-checklist) for publishing.

Release verification passed 12 unit tests and a full Chromium run under /mindstory/. The browser run covered all five chapters and 29 formal trials, analytics, both CSV exports, opt-in history and clearing, and made no third-party requests.

### GitHub Pages release checklist

1. Place the release directory's **contents** at the root of the `mindstory` repository. Include the empty `.nojekyll` file and `index.html` at that level.
2. In **Settings > Pages**, choose **Deploy from a branch** and select the publishing branch, for example `main`, and **/(root)**. No build command or Node server is needed on Pages.
3. After GitHub reports a successful deployment, verify the published URL under **Settings > Pages**. Test a fresh load and an Analytics refresh, then replace the pending status in this README with the verified live link. [Official GitHub Pages setup](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Research Limitations

This is a non-clinically validated research prototype. It provides no diagnosis, clinical score, disease-risk estimate, or medical advice. Browser-frame onset is an approximation of stimulus presentation. Device differences, fixed chapter order, and small per-condition counts limit interpretation. Automated screenshots are development examples. See the [research methods and limitations](docs/methodology.md).
