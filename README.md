# Docker Certified Associate (DCA) Study Guide

A free, interactive study guide for the **Docker Certified Associate** exam. It assumes you know nothing about Docker and takes you from your first container to highly available clusters, across all six exam domains.

It is a plain HTML and JavaScript page with no build step and no server needed. Download it, open `index.html`, and start studying.

## What's inside

**Start here**: Docker from zero (containers vs VMs, images, registries, architecture, first commands), how the exam works and how to handle DOMC questions, a six-week study plan, lab setup options, and the old and new product names (UCP is now MKE, DTR is now MSR).

**Six domains**, each with the same seven parts:

| Part | What you get |
|---|---|
| Objectives | The official syllabus items, with tick boxes to track what you can do |
| Learn | Notes from basics to advanced, with commands and YAML |
| Scenarios | Real-world situations and what you would do |
| Labs | Step-by-step hands-on exercises |
| Exam traps | The details examiners like to twist |
| Practice questions | Exam-style questions, each with an explanation |
| Challenges | Practical tasks with a hidden solution |

| Domain | Exam weight | Questions | Labs | Challenges |
|---|---|---|---|---|
| 1. Orchestration | 25% | 29 | 5 | 6 |
| 2. Image creation, management and registry | 20% | 24 | 4 | 6 |
| 3. Installation and configuration | 15% | 20 | 4 | 5 |
| 4. Networking | 15% | 20 | 5 | 6 |
| 5. Security | 15% | 20 | 4 | 5 |
| 6. Storage and volumes | 10% | 17 | 4 | 5 |

**Mock exam**: questions drawn from every domain in proportion to the exam weights. Full (55 questions, 90 minutes) or quick (20 questions), in DOMC simulation or classic multiple-choice mode, with a score per domain and a review of your mistakes.

**Cheat sheet**: the commands, flags and ports that come up again and again.

## How to use it

1. Click **Code → Download ZIP** on this page (or `git clone` the repository) and unzip it.
2. Open `index.html` in any modern browser.

Your answers, ticks and mock exam scores are saved in your browser's local storage, on your own machine only. Clearing the site data resets them.

If you prefer to serve it locally:

```
python -m http.server 8000
```

then open http://localhost:8000.

## Suggested study path

1. Read **Start here**, then set up a lab (Docker Desktop, Play with Docker, or three Linux VMs).
2. Work through one domain at a time: read, run every lab command yourself, then answer the questions.
3. Re-do the questions you got wrong (use the **Wrong** filter).
4. Take the mock exam with the timer and DOMC simulation on. Book the real exam when you score 80% or more twice in a row.

## Repository layout

| File | Contents |
|---|---|
| `index.html` | Page structure and styles |
| `app.js` | Rendering, navigation, practice questions, mock exam, progress saving |
| `start.js` | "Start here" content and the cheat sheet |
| `d1.js` … `d6.js` | One file per exam domain: objectives, notes, scenarios, labs, traps, questions, challenges |

## Contributing

Corrections and new questions are welcome: open an issue or a pull request.

Each practice question in `d1.js` … `d6.js` looks like this:

```js
{q:'Question text', o:['Option one','Option two','Option three'], a:1, e:'Why option two is right.'}
```

- `a` is the zero-based index of the correct option. For "choose two" questions, use an array such as `a:[0,2]` and say "(Choose two.)" in the question text.
- Options are shuffled when shown, so the order you write them in does not matter.
- Notes are HTML inside JavaScript template literals: do not use backticks or a dollar sign followed by an opening brace inside them.

## Disclaimer

This is an independent study aid. It is not affiliated with or endorsed by Docker, Inc. or Mirantis, and it contains no real exam questions.

The exam format shown (55 questions, 90 minutes, about 13 multiple-choice and 42 DOMC questions, a price of about $195 to $199, no published passing score) comes from third-party prep sites, not from Mirantis. Confirm current details on the official certification page before you book. Some topics the exam still covers, such as UCP/DTR, devicemapper and Docker Content Trust, have since been renamed, deprecated or retired; the notes explain both the exam answer and what is used today.
