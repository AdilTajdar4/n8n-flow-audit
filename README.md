# n8n Flow Audit

Review an n8n workflow before sharing it. Open **index.html** in a modern browser, even offline. No install, account, server, API key or build step is required.

## Quick start

1. Drop a single exported workflow onto the page, choose a JSON file, or paste JSON.
2. In **Sanitizer**, inspect the changed paths and expand the sanitized JSON preview. Download or copy the result.
3. In **LLM Cost Estimator**, enter your monthly runs and average input and output tokens per model call.
4. In **Mermaid & README**, copy the left-to-right flowchart source or the Markdown summary. GitHub renders the included Mermaid block. Use the introductory text and node list for LinkedIn.

The built-in Invoice PDF-to-Sheets AI Pipeline, Lead Enrichment + Slack Router, and Support Ticket Triage Agent are illustrative audit fixtures. They use fictional credentials and simplified node settings.

## Privacy and review

The page reads files in memory. It uses inline JavaScript, styles and SVGs, with no telemetry, remote dependencies or browser storage. The GitHub links open only when clicked. Downloads and clipboard copies persist outside the app.

The sanitizer recursively removes credential objects, ownership data, pinned data, notes and other metadata. It masks webhook paths, common secret fields, recognizable API tokens, Bearer values, URLs and email addresses. The change table lists JSON paths, rules and replacements. A removed object counts as one change. Sensitive originals are omitted.

**Review the result before publishing.** Detection is heuristic. Free text, arbitrary identifiers, custom code, encoded secrets and unusual credential formats may still contain private data. Masking can also change harmless values. Reconnect credentials, restore required parameters, check expressions referencing renamed nodes and test in isolation before using a sanitized copy.

## Cost assumptions

Monthly USD equals runs multiplied by the sum of each enabled model node's input and output token costs. Each token count is multiplied by its corresponding approximate USD rate per million text tokens and divided by one million. The offline rate table in index.html uses these references.

| Provider | Model | Input | Output |
| --- | --- | ---: | ---: |
| [OpenAI](https://developers.openai.com/api/docs/models/gpt-4.1-mini) | GPT-4.1 mini | 0.40 | 1.60 |
| [OpenAI](https://developers.openai.com/api/docs/models/gpt-4o-mini) | GPT-4o mini | 0.15 | 0.60 |
| [OpenAI](https://developers.openai.com/api/docs/models/gpt-4o) | GPT-4o | 2.50 | 10 |
| [Anthropic](https://platform.claude.com/docs/en/about-claude/pricing) | Claude Sonnet 4 | 3 | 15 |
| Anthropic | Claude Haiku 4.5 | 1 | 5 |
| [Google](https://ai.google.dev/gemini-api/docs/pricing) | Gemini 2.5 Flash | 0.30 | 2.50 |

Prices can change. Unknown models use a labeled proxy rate when a provider or compatible HTTP endpoint is recognized. The estimate assumes one call per detected node per run. Conditional branches, retries, multiple items, agent iterations, caching, non-text modalities and tools can change the bill. Cycle and retry warnings prompt manual review of termination conditions and limits.

## Verification

Run with Node.js 20 or newer from the project root.

~~~sh
node tests/verify.mjs
~~~

The dependency-free suite compiles both inline scripts and exercises the app's actual processing functions against synthetic workflows.

## GitHub Pages

The intended repository is [AdilTajdar4/n8n-flow-audit](https://github.com/AdilTajdar4/n8n-flow-audit). The site entry point is index.html at the repository root. For branch-based Pages hosting, use the root folder of the branch containing the files. Keep private workflow exports out of the repository.

MIT licensed. [Adil Tajdar](https://github.com/AdilTajdar4) builds production n8n and AI workflows.
