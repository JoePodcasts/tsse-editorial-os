# R1 Stage 1 — Evidence-first Ask presentation

24 November 2026 · Implementation ready for review; not committed or deployed.

## Summary

Ask now displays reopened original transcript passages before AI prose. Generated direct answers and episode descriptions carry an **AI interpretation** heading and **Not independently verified against the source.** Source metadata is independent of generated narrative. Explicit, inherited and unknown attribution remain distinct.

Rejected output no longer turns successful retrieval into a “no relevant conversation” message. Related source passages survive invalid generation and provider failures. Retrieval ranking, pinned-evidence selection, provider choice, inference-call count and source-verification logic are unchanged.

**This is transparency and fallback remediation, not semantic verification. Unsupported interpretations may still pass structural checks. It does not prevent hallucinations or verify generated quotations.**

## Baseline and branch

Started from `fix/ask-preview-public-records`, HEAD `67f063c7358d708d05a03a248317e8fa8b2269aa`, with no tracked modifications and existing untracked work preserved. Created `fix/ask-r1-evidence-first` from that HEAD. Its base tree matches the established feature preview tree `242ceabd89e66546d410068775259d87a376de72`.

A fresh Vercel metadata read still showed preview `7c25aa5` and production `1d9cef0`; neither contains these new changes. No branch switch to main, commit, push, PR or deployment occurred.

## Minimal response contract

All existing top-level fields remain. New `status` identifies what the backend can establish:

| Status | Meaning / presentation |
|---|---|
| `interpretation_available` | Structurally accepted direct answer or description; original evidence first, interpretation labelled |
| `explanation_rejected` | Candidates exist but no usable generated prose, including empty selection or malformed provider JSON; related passages remain |
| `service_unavailable` | Provider, rate/budget dependency or inference configuration unavailable; related passages remain when retrieval succeeded |
| `no_matches` | No usable retrieval candidates; wording refers only to this search in the current archive |
| `archive_only` | Mock/search-only mode; related passages without AI prose |
| `input_error` | Existing request-validation HTTP error; includes malformed/oversized input and origin/content-type errors |
| `request_limited` | Request-level HTTP 429 before generation |
| `source_unavailable` | Generic failure to verify/serve evidence; HTTP 503, no substitute excerpt |

`mode` retains compatibility (`live`, `mock`, `archive`); consumers should use `status` for outcome distinctions. `explanation_rejected` means unusable under the structural contract, not a semantic judgment. It also covers a model returning no usable answer rather than a strictly malformed response.

Accepted `answer` objects and generated recommendation descriptions include `content_kind: "ai_interpretation"`. Their existing `sources` objects retain `id` and `url`, and now include:

```text
excerpt       full exact reopened passage text
episode       canonical episode number
title         canonical episode title
episode_url   canonical official listening URL
speaker       source label or null
attribution   explicit | inherited | unknown
```

Source text and attribution come from `app.passage()` after the existing identity/source-type/hash checks, never from model output or candidate text copies. Missing attribution is normalized to unknown; no speaker is inferred from a guest name. Canonical candidate metadata supplies episode information and URLs.

## Before and after

- Previously, prose appeared above “Supporting transcript evidence” links. Now an open source card precedes each interpretation, with exact words, episode and speaker metadata. Additional passages within a source group are expandable.
- Full passages are retained without clipping or ellipses; whitespace is preserved and long text wraps. Current passage construction already bounds ordinary passage sizes. Links lead to the complete original passage and official episode in new tabs with `noopener noreferrer`.
- Successful initial discovery now displays only structurally accepted recommendation items rather than all retrieved candidates. This is a presentation/source-selection change required to avoid implying that every topical match supports the answer; search ranking itself is unchanged. The corresponding previous “show all candidates” test was updated.
- When no prose is usable, up to three related candidate cards show one reopened passage each. They are labelled **Related archive passages**, not supporting evidence for a rejected answer. Retained passage IDs remain in the returned source state for follow-ups.
- Invalid citation output is omitted. Malformed nested citation elements are type-checked before deduplication, avoiding an exception that previously bypassed this fallback.
- Provider parsing failures are separated from transport failures through `InvalidGeneration`. There is no extra model call, retry policy or provider change.
- The existing in-memory conversation and new-tab behavior remain. Errors retain the entered question and previous successful turns. Status announcements no longer call every fallback “Answer ready.”

## Files changed

| File | Change |
|---|---|
| `archive_guide.py` | Reopened excerpt fields, interpretation marker, explicit outcome statuses, related-passage fallback and parse-error distinction |
| `web/guide.js` | Evidence-first cards, interpretation labels, attribution descriptions and outcome-aware announcement |
| `web/style.css` | Source-card hierarchy, full-text whitespace/wrapping, restrained interpretation divider |
| `tests/deployment/test_evidence_followups.py` | Replace superseded all-candidates presentation assertion with cited-source-only behavior |
| `tests/deployment/test_evidence_presentation.py` (new) | Current canonical-source and public-handler contract regressions |
| `tests/frontend/guide-evidence-unit.mjs` (new) | Actual rendering/form functions tested with existing lightweight text-node approach |
| This report (new) | Implementation and verification record |

The Phase 2 diagnostic remains unchanged as historical characterization. New acceptance tests assert source/interpretation separation instead of requiring unsupported prose to remain accepted. The old diagnostic was not rerun as a release gate.

## Tests executed

**43 unique Python tests passed**, plus **8 frontend checks passed**. No application assertion failures remained.

| Python module | Tests passed |
|---|---:|
| `test_evidence_presentation` | 11 |
| `test_evidence_followups` | 8 |
| `test_discovery` | 10 |
| `test_speaker_inheritance` | 4 |
| `test_runtime` | 4 |
| `test_guide_guest_priority` | 4 |
| `test_guide_server_integration` | 1 |
| `test_public_records_compatibility` | 1 |

Commands used:

```sh
python3 -B -m unittest discover -s tests/deployment -p test_evidence_presentation.py -v
node tests/frontend/guide-evidence-unit.mjs
PYTHONPATH=tests/deployment:tests/archive python3 -B -m unittest \
  test_evidence_presentation test_evidence_followups test_discovery \
  test_speaker_inheritance test_runtime test_guide_guest_priority \
  test_guide_server_integration test_public_records_compatibility -q
```

The combined run completed 39 tests successfully but had one infrastructure setup error: the sandbox denied the HTTP suite's loopback bind. The four HTTP tests were then run successfully with local-listener permission and current guide code preimported:

```sh
PYTHONPATH=tests/deployment python3 -B -c 'import archive_guide, unittest; unittest.main(module=None, argv=["unittest", "test_runtime", "-v"])'
```

After broadening malformed-provider parsing to include invalid usage-field shapes, only the affected `test_evidence_presentation.EvidencePresentationTests.test_provider_parse_failure_classification` was rerun; it passed three malformed-response subcases. The initial 11-test run and this focused repeat are not counted again in the 43 unique total. `git diff --check` also passed.

New tests exercise real current canonical passages through the public HTTP handler with mocked retrieval/provider boundaries. They verify source text cannot come from altered candidate text or generated prose; metadata/link identity; invalid and unoffered IDs; source-integrity failure; T1–T10-style trust boundaries; recommendations; no-match versus rejection versus service failure; input errors; and returned continuation state. Existing suites using the prepared public snapshot retain that narrower data-fixture scope; no prepared package was rebuilt.

The eight frontend checks cover ordering/exact text, interpretation labels, safe new-tab links, attribution levels, recommendation versus related-passage presentation, long-text preservation/wrapping rules, successful continuation state, and input/history retention across errors/fallback.

### Browser verification

Used the existing computer-use browser infrastructure and a disposable local server at `127.0.0.1:8768`, with real archive retrieval and canned inference. No credentials or live AI calls. Tested one **1366×900 desktop** viewport and one **390×844 mobile** viewport.

Five submitted turns covered initial discovery, suggested follow-up, rejected generation, a longer Mahesh Ram passage, and provider unavailability. Observed exact transcript text before interpretation; distinct related-passage fallback messages; all five turns retained; and a source click opening a separate transcript tab with the canonical passage parameter. Both viewports had document width equal to viewport width. A 687-character original passage wrapped on mobile without horizontal overflow. Source/official links retained new-tab safety attributes. The opened transcript and content API returned HTTP 200.

The local server was stopped, temporary browser tabs closed and viewport override reset. Browser screenshots were inspected during verification; no screenshot files were added. These are local mock-inference results, not Vercel or live-model certification.

## Limitations and remaining risks

- Free-form interpretation can still be unsupported, contradictory, wrongly attributed or contain fabricated single-quoted text. Labels make its status honest; they do not make it accurate. Exact generated-quote verification remains future work.
- Transcript speaker labels are not audio-verified; inferred/unknown status is exposed rather than repaired.
- Full passages increase response size and page height. Source lists are bounded and expandable, but this was not load-tested or benchmarked.
- A direct answer and a recommendation can cite the same passage, yielding repeated source cards. Deduplication across those independent interpretations is deferred to avoid hiding their association.
- No full archive/deployment suite, build, synchronization, live-model evaluation, production request or hosted preview deployment was run. Rendering on the two representative viewports is not comprehensive browser coverage.

## Safety and next action

Tracked diff is limited to the application/test files listed above. No canonical archive, source metadata, preserved transcript, search index, workflow, credential, production setting or permanent environment change was made. Existing untracked material was preserved. There was no dependency installation, paid service, second model, commit or push.

Review this local diff first. For another isolated UI check, run the current local server with `TSSE_CHAT_MODE=mock` and no GitHub-status option, then open `/ask`; this validates archive-only fallback without any inference. To review labelled AI states, use a test-only mocked provider as in the new public-handler tests and the five-turn browser exercise. Stop the server afterward.

A hosted Preview is a separate authorized step: package this branch in an isolated checkout, keep inference mocked/disabled, run the focused tests and confirm both source cards and fallback states before considering promotion. Do not reuse the old prepared runtime as proof of this implementation. No deployment is initiated by this report.

## 26 November 2026 — Pre-preview corrections verified

The earlier portability and legacy-metadata findings are resolved. The evidence suite now builds a disposable two-episode fixture from tracked preserved sources, verifies real passage identities/hashes, and tests the actual packaged public entrypoint with mocked inference. It never reads or rebuilds the developer-local index. `guideEvidence()` displays available metadata and valid source links; absent excerpts receive an explicit unavailable message, without substitute text or a verification claim.

Fresh pre-commit checks: 13 evidence tests, 28 related Ask regressions and nine frontend checks passed. A separate isolated source copy, without a canonical index or prepared runtime, passed all 13 evidence tests, including packaged-runtime initialization. Zero failures or skips. These results supersede the earlier unresolved portability, legacy-rendering and local packaged-initialization findings; hosted Preview verification remains separate. No live inference was used.
