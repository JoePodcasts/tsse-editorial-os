# R1 Stage 1 implementation review package

## A. Executive review summary

**Recommendation: Needs local corrections before preview.** The evidence-first presentation is coherent and the retained local results support its main behavior. However, the new deployment test class opens an ignored developer-local index that the normal clean Preview build does not create at that path. Its setup will fail in a clean deployment checkout. Correct the fixture dependency before attempting the existing Preview workflow; do not bypass the test.

Stage 1 separates original transcript words from AI interpretation, preserves source attribution uncertainty, and distinguishes rejected generation from retrieval failure. It does not establish semantic accuracy or exactness of model-written quotations. That limitation is honestly disclosed and is not itself a Stage 1 defect.

This review inspected the exact working-tree change and prior execution evidence. One new, isolated missing-index probe was necessary to resolve the release concern. No successful suite was rerun, no browser was launched, and no implementation files were changed.

## B. Repository baseline

- Current branch: `fix/ask-r1-evidence-first`.
- HEAD and comparison base: `67f063c7358d708d05a03a248317e8fa8b2269aa`. Use `git diff HEAD` for tracked Stage 1 changes, plus the three new Stage 1 files listed below. Comparing against main would incorrectly include earlier Ask work.
- The implementation is entirely **uncommitted**: four modified tracked files, 107 insertions/85 deletions. There are no staged changes. The status contained 33 entries before this review document, including unrelated untracked directories.
- Three relevant untracked additions: `test_evidence_presentation.py`, `guide-evidence-unit.mjs`, and the 24 November remediation report. Thus Stage 1 comprises **seven files**; this review package is an eighth documentation artifact, not part of the implementation count.
- Other untracked material predates Stage 1: Phase 1/Phase 2 reports, the R1 diagnostic, historical guide/claim tests and fixtures, earlier archive reports, episode-192 material and newsletter output directories. Their presence does not authorize staging them with this change.
- The prior verified feature-preview tree matched the base tree `242ceabd89e66546d410068775259d87a376de72`. The 24 November metadata read showed preview `7c25aa5` and production `1d9cef0`. Those are historical deployment observations, not a fresh 25 November deployment check. No remote lookup was necessary to review this local diff.

`git diff --check` passes. No tracked change appears under archive data, deployment workflows or `vercel.json`. The ignored index was not rebuilt or modified; absence of a Git diff alone cannot certify arbitrary ignored-file history, but this review performed no archive writes.

## C. Changed-function inventory

Line references below are to the current working files, repository-relative.

| File | Functions/components | Before → after and purpose | Risk |
|---|---|---|---|
| `archive_guide.py:132,136` | New `InvalidGeneration`; changed `complete()` | Previously merged parsing/transport errors; now distinguishes unusable provider JSON/shape from network failure, without new inference | Moderate |
| `archive_guide.py:420,431` | New `source_excerpt()`; changed `recommendations()` | Previously returned citation links; now returns reopened exact text, metadata and `content_kind=ai_interpretation` | Moderate |
| `archive_guide.py:467,511` | `discovery_cards()`, `grounded_answer()` | Adds source excerpts to related cards/direct answers; checks citation element types before `set()`; marks generated answer type | Moderate |
| `archive_guide.py:557,708` | `_answer()`, `handle()` | Adds outcome statuses, retains bounded related evidence after rejection, and extends error objects; successful discovery shows accepted recommendations only | Moderate |
| `web/guide.js:22,47,55,98` | New `guideEvidence()`, `guideInterpretation()`; changed `guideReply()`, `guideView()` | Evidence-first expandable cards, attribution descriptions, consistent AI labels and outcome-aware announcement | Moderate |
| `web/style.css:1418` | Six Ask selector rules | Adds restrained source-card background, wrapping/whitespace preservation and interpretation divider | Low |
| `tests/deployment/test_evidence_followups.py:255` | One renamed/changed regression | Replaces “display all candidates” with accepted-citation presentation/state assertions | Moderate: intentional behavior change |
| `tests/deployment/test_evidence_presentation.py:31` | New test class, 11 test methods and HTTP/data helpers | Exercises canonical data, source/interpretation separation and public handler outcomes; contains clean-checkout dependency defect | High for Preview gate |
| `tests/frontend/guide-evidence-unit.mjs:5–104` | Text-node adapter and eight checks | Runs actual render/form functions for ordering, labels, links, attribution and continuity | Low; not a real layout engine |
| `docs/audits/tsse-r1-stage1-remediation-2026-11-24.md` | Implementation report | Records contract, commands, observed local results and limitations | Low |

Count: **11 production functions added/changed** (seven Python, four JavaScript), one new exception class, and **12 test methods added/changed** (11 new, one updated). Test helpers/callbacks are excluded from the production-function count.

Representative changes:

```diff
- sources.append({'id': pid, 'url': allowed[pid]['url']})
+ sources.append(source_excerpt(fresh, c, allowed[pid]))
```

The helper packages already-reopened source data; it does not independently validate arbitrary input. Its call sites retain episode/source-type checks and invoke `app.passage()` first. That precondition is important for future callers.

```diff
- response.append(el('p', '', data.answer.text));
+ if (data.answer.sources?.length) response.append(guideEvidence(data.answer.sources));
+ response.append(guideInterpretation(data.answer.text));
```

The source card and generated section remain separate DOM nodes. Narrative speaker names cannot overwrite the metadata label.

## D. Response contract

Existing `mode`, `topic`, `message`, `answer`, `recommendations`, `suggestions`, `state` and `search` fields remain. Additive fields are:

- `status`: outcome established by the backend, distinct from inference mode.
- `answer.content_kind` and generated recommendation `content_kind`: `ai_interpretation`.
- `sources[].excerpt`: full reopened transcript text; `speaker` and `attribution`: source metadata, normalized to explicit/inherited/unknown.
- `sources[].episode`, `title`, `episode_url`: canonical metadata. Existing `id` and transcript `url` remain.

AI prose remains in `answer.text` and `recommendations[].description`. A valid citation authenticates the source, not the interpretation. The frontend labels these prose fields directly rather than trusting model-supplied labels or parsing status messages.

The following are **illustrative JSON projections** of implemented/tested shapes, not fresh captured complete HTTP bodies. Omitted fields remain in actual responses. The first excerpt is the exact 130-character source observed in the prior browser run; the interpretation is that run's canned output. Later examples omit nested source detail for brevity.

**1. HTTP 200 — accepted interpretation:**

```json
{
  "mode": "live",
  "status": "interpretation_available",
  "message": "",
  "answer": {
    "text": "This interpretation may contain unsupported claims. Compare it with the original transcript.",
    "content_kind": "ai_interpretation",
    "sources": [{
      "id": "98b16e934d663f5a4c4606dacecb05ba3bfddd43194b8306fce0d74473418e1a",
      "excerpt": "[00:08:10] Gopi Rangan: So you specifically look for founders from the BC community, and that's the only place you would invest?\n\n",
      "episode": 189,
      "title": "Winning Founders Build with Authenticity, Adaptability, and Resilience",
      "speaker": "Gopi Rangan",
      "attribution": "explicit",
      "url": "/episodes/00a24c04-5983-4c5e-9f8d-b862fc602213/transcript?passage=98b16e934d663f5a4c4606dacecb05ba3bfddd43194b8306fce0d74473418e1a",
      "episode_url": "https://podcast.sure.ventures/episodes/tsse189-build-with-authenticity-adaptability-and-resilience-christina-quinn"
    }]
  }
}
```

**2. HTTP 200 — retrieved evidence, rejected/unusable generation:**

```json
{"mode":"live","status":"explanation_rejected","message":"We found related transcript passages, but couldn't provide a usable AI interpretation for this request.","answer":null,"recommendations":[{"description":"","sources":[{"id":"f46c0ffd65ddaba66f4d98d79545f085a85c4c45be6b3393d56529843d3c2b46"}]}],"suggestions":[]}
```

**3. HTTP 200 — retrieved evidence, provider unavailable:**

```json
{"mode":"archive","status":"service_unavailable","message":"AI explanations are temporarily unavailable. You can still explore the related archive passages below.","answer":null,"recommendations":[{"description":"","sources":[{"id":"f46c0ffd65ddaba66f4d98d79545f085a85c4c45be6b3393d56529843d3c2b46"}]}],"suggestions":[]}
```

**4. HTTP 200 — no candidates in live mode; provider not called:**

```json
{"mode":"live","status":"no_matches","message":"We couldn't find a matching passage in the current archive. Try a different question or broader wording.","answer":null,"recommendations":[],"suggestions":[]}
```

**5. HTTP 400 — question exceeds 600 characters:**

```json
{"error":"Please enter a question of up to 600 characters.","status":"input_error"}
```

`_answer():623–640` chooses these outcomes. Invalid/empty selection is not necessarily a semantic rejection; the identifier says only that no usable interpretation was returned. `archive_only` covers mock mode. Request-level 429 maps to `request_limited`; generic handler exceptions map to `source_unavailable` with HTTP 503. The latter is deliberately generic and does not prove that every underlying exception was an integrity defect.

Normal rejections/provider failures retain up to three related cards, each with one reopened passage. Errors do not append a new conversation turn or clear entered text (`guideView():138–154`). Successful HTTP fallbacks append a turn with usable source state; prior turns remain in memory, subject to the unchanged 20-turn bound.

Compatibility is additive at the field level, but not behaviorally identical: initial discovery and returned continuation state now contain selected recommendations, not every retrieved candidate. This is documented and explicitly tested. Version-skew compatibility is incomplete: old recommendation sources contained only `id/url`, so new `guideEvidence():28` can render `Ep. undefined · undefined` and no excerpt against an old backend. Deploy matching assets/runtime and test actual packaging; do not claim mixed-version compatibility.

## E. Evidence-first UI behavior

`guideEvidence()` renders exact `excerpt` using the existing safe `el()`/`textContent` path. It adds no quotation marks, rewrites or hidden truncation. The first passage in each group is open; subsequent passages can be expanded. Long text uses `pre-wrap` and `overflow-wrap:anywhere`. The helper displays canonical episode information, source speaker if present, and an explicit/inferred/unknown attribution explanation. Unknown data is not replaced with the guest name.

`guideReply():60–78` places these cards before both direct-answer and recommendation interpretations. All displayed explanation/description fields get “AI interpretation” and “Not independently verified against the source.” Suggestions remain navigation buttons, not verified answer text. Blank descriptions display “Related archive passages.” Official and source links retain `_blank` and `noopener noreferrer`.

Evidence exceeds static intent: retained Node output confirms eight checks passed, and prior browser tool snapshots/screenshots visibly show evidence before prose. Desktop dimensions were 1366×900; mobile 390×844. Observed document widths equalled viewport widths. A 687-character passage wrapped on mobile, five turns remained, and a source link opened a separate transcript tab. These observations are available in this conversation, **not as committed screenshot artifacts**; an external reader cannot independently inspect them from this Markdown alone. No repeat browser run was warranted.

## F. Test-results summary

Reused evidence is the actual earlier tool output in this chat, reconciled with current test definitions and the implementation report—not merely the prior final-answer claim.

| Group | Executed | Passed | Failed assertions | Evidence |
|---|---:|---:|---:|---|
| Evidence presentation | 11 | 11 | 0 | Initial detailed run and combined batch |
| Evidence follow-ups | 8 | 8 | 0 | Combined batch |
| Discovery | 10 | 10 | 0 | Combined batch |
| Speaker inheritance | 4 | 4 | 0 | Combined batch |
| Guest priority | 4 | 4 | 0 | Combined batch |
| Local guide + public records | 2 | 2 | 0 | Combined batch |
| Public HTTP runtime | 4 | 4 | 0 | Separate verbose run after listener permission |
| Frontend Node checks | 8 | 8 | 0 | Printed names and `passed: 8` |
| Desktop/mobile | Five turns, two viewports | Observed working | None observed | Prior screenshots, AX/DOM readings, server logs; no standalone retained files |
| Fresh review probe | 1 | Expected failure reproduced | Not a suite run | Missing-index setup raised `OperationalError: unable to open database file` |

**43 unique Python passes are substantiated.** The combined run reported 39 tests and one runtime-class setup error because the sandbox blocked socket binding. The four runtime tests then passed separately. Eleven initial tests and one final targeted parser repeat are duplicates, not additional unique passes. The parser repeat covered three malformed response subcases after the final exception-handling change.

Established commands:

```sh
python3 -B -m unittest discover -s tests/deployment -p test_evidence_presentation.py -v
node tests/frontend/guide-evidence-unit.mjs
PYTHONPATH=tests/deployment:tests/archive python3 -B -m unittest test_evidence_presentation test_evidence_followups test_discovery test_speaker_inheritance test_runtime test_guide_guest_priority test_guide_server_integration test_public_records_compatibility -q
PYTHONPATH=tests/deployment python3 -B -c 'import archive_guide, unittest; unittest.main(module=None, argv=["unittest", "test_runtime", "-v"])'
PYTHONPATH=tests/deployment python3 -B -m unittest test_evidence_presentation.EvidencePresentationTests.test_provider_parse_failure_classification -v
```

The new HTTP tests invoke current `PublicHandler` with byte-stream sockets but patch `public.application` to a local `ArchiveApp`, retrieval and provider output. They prove serialization/contracts, not packaged public initialization. Hash-failure handling is tested by injecting an exception; real selected excerpts are reopened, but no full corruption matrix runs. The frontend adapter is not a layout engine; browser observations supply the limited layout evidence. All inference was mocked. No live-provider, clean-build or deployed-runtime certification follows from these counts.

## G. Acceptance criteria

| Criterion | Assessment | Basis |
|---|---|---|
| Original evidence visually distinct and primary | Met | Rendering checks plus observed layouts |
| AI prose labelled without semantic-verification claim | Met | Shared interpretation component and response marker |
| Source text reopened; links/metadata match | Met | Actual source comparison and retained identity checks |
| Inferred/unknown attribution distinguished | Met | Backend normalization and frontend tests; not audio verification |
| Structurally invalid output omitted | Met | Invalid citation/quote-format tests; semantic errors remain deferred |
| Evidence retained after generation failure | Met, bounded | Three related cards, one passage each; not every retrieved passage |
| Provider failure differs from no matches/rejection | Met | Status contract, HTTP tests and browser fallback observations |
| Conversation/input/new-tab behavior preserved | Met for tested flows | Node continuity tests and five-turn browser exercise |
| No new paid provider or secondary model | Met | Diff leaves inference architecture unchanged |
| Existing integrity safeguards preserved | Met for reviewed paths | Reopening/checks retained; injected failure fails closed |
| Clean-checkout test reproducibility | Not met | New suite requires ignored canonical database |
| Mixed frontend/backend version compatibility | Partially met | Additive JSON; legacy source cards lack required display metadata |
| Actual deployed package behavior | Not verified | No Stage 1 build/deployment occurred |

## H. Remaining risks

**Blocking implementation defect — test portability.** `test_evidence_presentation.py:34–35` unconditionally opens `archive/search/archive.sqlite3` read-only. `git ls-files archive/search` returns no tracked index; `git check-ignore` identifies `archive/.gitignore:2`. `archive_deploy.py:76–87` rebuilds only inside its temporary input directory and copies the result to `vercel_runtime/archive/search` at line 117. The Preview workflow builds, checks packaging and discovers deployment tests; it does not supply the canonical database required by the new class. A fresh temporary ROOT passed to the existing `setUpClass()` reproduced the setup error without touching real data. This is a narrowly verified prerequisite failure, not a claimed full CI run. Fix the fixture to use an appropriate packaged or isolated source before preview.

**Compatibility caveat — old response shapes.** Missing source title/number renders undefined metadata, although interpretation labels and link destinations remain safe. Matching runtime/assets must be verified. This is a display defect under version skew, not evidence of fabricated transcript text in current same-version responses.

**Verification gap — packaging.** Current public handler tests use patched application instances and local data; no clean packaged Stage 1 process was exercised. In addition, both new test files and the report remain untracked and must be intentionally included in any later authorized commit.

Intentionally deferred: semantic entailment, fabricated single-quoted prose, audio attribution accuracy, cross-card source deduplication and broad performance evaluation. The historical R1 diagnostic retains acceptance-of-bad-prose assertions as characterization only. New release tests correctly emphasize truthful labels/source separation; future entailment remediation must replace—not enshrine—those historical assertions.

## I. Recommendation

**Needs local corrections before preview:** resolve the canonical-index dependency in the new test fixture, then verify that focused tests start from clean packaged inputs. The presentation itself is suitable for a bounded mock-inference preview once this gate is reproducible. No code correction, test modification or deployment was performed during review.

## J. Suggested preview verification checklist

1. Confirm intended branch revision includes both new tests and matching backend/frontend assets; avoid unrelated untracked files.
2. In a clean isolated checkout, confirm the corrected tests use available packaged/isolated data without relying on a developer-local index.
3. Exercise the packaged public entrypoint with mock inference and check exact excerpt text, passage URL and official episode link.
4. Check direct answers and recommendations show evidence before clearly labelled interpretations on desktop and mobile.
5. Check explicit, inherited and missing speaker metadata without inventing a guest label.
6. Force invalid output and provider failure separately; confirm related evidence and accurate messages remain, then test no-match/input-error paths.
7. Continue a conversation through a fallback and source-tab visit; retain prior turns, input on errors and safe new-tab behavior.
8. Verify current and legacy response-shape handling, long-passage wrapping and actual runtime imports before any production-release decision.

## 26 November 2026 — Pre-preview corrections verified

The earlier portability and legacy-metadata findings are resolved. The evidence suite now builds a disposable two-episode fixture from tracked preserved sources, verifies real passage identities/hashes, and tests the actual packaged public entrypoint with mocked inference. It never reads or rebuilds the developer-local index. `guideEvidence()` displays available metadata and valid source links; absent excerpts receive an explicit unavailable message, without substitute text or a verification claim.

Fresh pre-commit checks: 13 evidence tests, 28 related Ask regressions and nine frontend checks passed. A separate isolated source copy, without a canonical index or prepared runtime, passed all 13 evidence tests, including packaged-runtime initialization. Zero failures or skips. These results supersede the earlier unresolved portability, legacy-rendering and local packaged-initialization findings; hosted Preview verification remains separate. No live inference was used.
