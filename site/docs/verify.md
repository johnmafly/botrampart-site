---
title: Verify and roll back
nav: Verify and roll back
group: The Warden
order: 15
description: How BotRampart judges a change after it applies: the success test, the harm test, the four verdicts, and the three things that roll a change back.
lede: Know whether a change worked without watching a graph. Every change states its success test and its harm test before it applies. The same code checks both afterwards and reverts what hurt people.
---

Verify and roll back are done by code. Core counts five-minute windows from the moment a change goes live. It checks the harm tests on every window and reverts on the first one that trips. The success test waits for the set number of windows, and then Core writes a verdict to the case. The comparison is arithmetic over your decision log. The Warden only writes the sentence that reports it.

<!-- @loop: verify roll-back -->

## Two tests, stated first {#tests}

| Test | Asks | Reads |
| --- | --- | --- |
| Success | Did the cohort come back toward its baseline? | The cohort's spend against its baseline, in the windows after the change. |
| Harm | Did people get hurt? | The human-check pass rate, challenges shown to signed-in sessions, complaints by reference and completions on priced paths. |

Both are written into the change before anyone approves it, so nobody picks the measure after seeing the result. In CASE-0214 the success test was "cohort spend back under x2" and the harm test was "human-check pass rate −2 pt". The envelope's `verify` block sets how long the success test waits and which harm tests every unattended change carries:

```yaml title="botrampart.policy.yaml: when to judge, and what reverts"
verify:
  after_windows: 3
  revert_if:
    - "human_check.pass_rate < baseline - 2pt"
    - "signed_in.challenged_share > 0.5%"
```

![The timeline of CASE-0214 after its change applied: approved and published as policy v13 at 10:12 with a 60-minute expiry; three five-minute windows later, at 10:27, both tests are evaluated, cohort spend is at 1.2 times baseline and the human-check pass rate is unchanged, so the verdict is worked; at 11:12 the expiry is reached and the change is reverted as policy v14; spend stays at baseline for three more windows and the case closes.](/assets/docs/warden-verify.svg "CASE-0214 from apply to close (sample data). Each mark is a five-minute window; the verdict is computed from the decision log in your bucket.")

## How a test is written {#grammar}

A test is one line: a metric, a comparison and a value. Core refuses a line it cannot evaluate.

| Metric | Reads, in one five-minute window |
| --- | --- |
| `cohort.spend_vs_baseline` | The cohort's spend on the path class, over its baseline for that hour of the week. |
| `human_check.pass_rate` | Human checks passed out of those shown, among sessions that send input events. |
| `signed_in.challenged_share` | Signed-in sessions shown any challenge, out of all signed-in sessions. |
| `complaints.by_reference` | Decision references quoted back to support or in Slack. |
| `priced_paths.completion_rate` | Requests to priced paths that get your app's answer, out of those made, among sessions that send input events. |

The comparison is `<`, `<=`, `>` or `>=`. The value is a number (`2`), a percentage (`0.5%`), or the metric's own baseline with an offset in points (`baseline - 2pt`).

```text title="The tests of CASE-0214, as the change declares them (sample data)"
success  cohort.spend_vs_baseline < 2
harm     human_check.pass_rate < baseline - 2pt
```

## The verdict {#verdict}

<!-- table: wide -->
| Verdict | Means | What happens next |
| --- | --- | --- |
| Worked | The success test is met and the harm test is clear. | The change runs to its expiry, or stays if a person kept it. |
| Partly | The cohort moved at least halfway from where it stood at detection to the success test, without meeting it. | The change stays until its expiry, and the case goes back to the evidence for another draft. |
| No effect | The cohort did not move. | The case goes back to the evidence for another draft. The change runs out at its expiry. |
| Harmful | A harm test is true on any window. | The change is reverted at once, and unattended changes pause for that cohort. |

## What rolls a change back {#rollback}

Three things, and none of them is a model's decision:

1. **A failed harm test.** Core reverts on the first window where a harm test is true. Harm comes before the clock.
2. **Expiry.** A temporary change reverts when its time is up, unless a person kept it. The expiry is stamped on the policy version as a time, so the SDK stops applying the change then even if Core is unreachable.
3. **One word from a person.** Reply in Slack, or run `br changes revert`.

Rolling back takes exactly that change out and publishes the result as the next version, so edits published in between keep. In the sample case v13 held the change and v14 is the same policy as v12:

<!-- @case-file: apply verify roll-back -->

## After a harmful verdict {#harmful}

A harmful verdict pauses unattended changes for that cohort until a person looks. The Warden keeps investigating and drafting, and every draft for that cohort waits for approval, as at L1. A person lifts the pause from the case.

CASE-0031 is the recorded case of a change that caught people. The envelope applied it at 14:22. Two windows later the human-check pass rate was down 5 points, and Core reverted the change 10 minutes after it went live:

<!-- @case-file: case-0031 apply verify roll-back -->

```shell title="Replay that case"
npm run replay -- case-0031
```

## When a fix keeps coming back {#recurrence}

A temporary fix that is needed again and again should not stay temporary. When the same change has been applied and has expired three times for the same indicators, the Warden drafts a change to make it permanent, and a person approves it. The Warden cannot make anything permanent alone.

## Revert by hand {#revert}

```shell op=revertChange title="Undo an applied change"
br changes revert chg_0214_1
```

```shell op=revertChange title="The same over HTTP"
curl -X POST -H "Authorization: Bearer $BR_CONSOLE_TOKEN" \
  "https://core.internal:8787/v1/changes/chg_0214_1/revert"
```

## Next steps {#next}

<!-- next -->
- [Cases](/docs/cases/): Read a verdict in its case file
- [Autonomy and the envelope](/docs/autonomy/): Set the harm tests and the wait
- [Changes and the change list](/docs/changes/): See what a change declares up front
- [Policy and cohort reference](/docs/policy/#publishing): Read how versions and rollback work
