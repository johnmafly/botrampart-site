---
title: Verify and roll back
nav: Verify and roll back
group: The Warden
order: 15
description: How BotRampart judges a change after it applies: the success test, the harm test, the four verdicts, and the three things that roll a change back.
lede: Know whether a change worked without watching a graph. Every change states its success test and its harm test before it applies. The same code checks both afterwards and reverts what hurt people.
---

Verify and roll back are done by code. After a change applies, Core waits a set number of five-minute windows, evaluates the two tests the change declared, and writes a verdict to the case. The comparison is arithmetic over your decision log. The Warden only writes the sentence that reports it.

<!-- @loop: verify roll-back -->

## Two tests, stated first {#tests}

| Test | Asks | Reads |
| --- | --- | --- |
| Success | Did the cohort come back toward its baseline? | The cohort's spend against its baseline, in the windows after the change. |
| Harm | Did people get hurt? | The human-check pass rate, challenges shown to signed-in sessions, complaints by reference, and completions on priced paths. |

Both are written into the change before anyone approves it, so nobody picks the measure after seeing the result. In CASE-0214 the success test was "cohort spend back under x2" and the harm test was "human-check pass rate −2 pt". The envelope's `verify` block sets how long to wait and what counts as harm:

```yaml title="botrampart.policy.yaml: when to judge, and what reverts"
verify:
  after_windows: 3
  revert_if:
    - "human_check.pass_rate < baseline - 2pt"
    - "signed_in.challenged_share > 0.5%"
```

![The timeline of CASE-0214 after its change applied: approved and published as policy v13 at 10:12 with a 60-minute expiry; three five-minute windows later, at 10:27, both tests are evaluated, cohort spend is at 1.2 times baseline and the human-check pass rate is unchanged, so the verdict is worked; at 11:12 the expiry is reached and the change is reverted as policy v14; spend stays at baseline for three more windows and the case closes.](/assets/docs/warden-verify.svg "CASE-0214 from apply to close (sample data). Each mark is a five-minute window; the verdict is computed from the decision log in your bucket.")

## The verdict {#verdict}

<!-- table: wide -->
| Verdict | Means | What happens next |
| --- | --- | --- |
| Worked | The success test is met and the harm test is clear. | The change runs to its expiry, or stays if a person kept it. |
| Partly | The cohort moved at least halfway toward the success test, without meeting it. | The change stays until its expiry, and the case goes back to the evidence for another draft. |
| No effect | The cohort did not move. | The case goes back to the evidence for another draft. The change runs out at its expiry. |
| Harmful | A harm test is true. | The change is reverted at once, and unattended changes pause for that cohort. |

## What rolls a change back {#rollback}

Three things, and none of them is a model's decision:

1. **A failed harm test.** Core reverts as soon as a `revert_if` line is true.
2. **Expiry.** A temporary change reverts when its time is up, unless a person kept it.
3. **One word from a person.** Reply in Slack, or run `br changes revert`.

Rolling back is publishing the previous policy version again, as a new version. In the sample case v13 held the change and v14 is the same policy as v12:

<!-- @case-file: apply verify roll-back -->

## After a harmful verdict {#harmful}

A harmful verdict pauses unattended changes for that cohort until a person looks. The Warden keeps investigating and drafting, and every draft for that cohort waits for approval, as at L1. A person lifts the pause from the case.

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
