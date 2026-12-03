---
title: Models and cost
nav: Models and cost
group: The Warden
order: 16
description: Which models the Warden uses, the cost rule in words, the five caps on its spend, exactly what a model call contains, and what happens when a model is down.
lede: Run the Warden on your own model key or a local model, and bound what it can spend before it starts. The billing unit stays the protected session, never the case.
---

The Warden is in every edition of BotRampart, Community included, with every level of autonomy. It runs on a model you choose and pay for directly, and the policy file caps what it may use.

## Two models, two jobs {#two-models}

<!-- table: wide -->
| Property | The decision model | The Warden's model |
| --- | --- | --- |
| Job | The watch: a cheap, constant look that opens cases. | The work: investigates a case and drafts the change. |
| When | Every five minutes, for the site and each cohort that drifts. | When a case opens. |
| Input | Named bands from one state. | Bands, hashes and class names from the case and the named queries. |
| Output | Four typed answers that become expiring `ai.*` fields. | Findings, a classification and one typed change. |
| Tools | None. | [Nine](/docs/playbooks/#tools), none of which publishes. |
| Set with | `BR_DECISION_PROVIDER`, see [Integrations](/docs/integrations/#models). | Your model key, or a local model. |

Neither model blocks or allows a client. Rules act on the decision model's fields, and Core's workflow applies the Warden's changes.

## Your key or a local model {#your-model}

The Warden talks to any tool-using model behind one interface. You give it your own key for a hosted model, or point it at a model you run yourself. With a local model, no part of an investigation leaves your network.

Because the key is yours, the model bill is on your provider's invoice, not ours. You can read it, cap it at the provider, and change models without asking us.

## The cost rule {#cost-rule}

1. **The unit stays the protected session.** BotRampart Cloud bills protected sessions, with or without the Warden, and the self-hosted [editions](/own/#editions) keep their prices.
2. **Never per case.** BotRampart does not charge per case, per fix or per attack contained. A vendor that detects, judges and bills its own unit has every reason to count high, and an agent that opens its own billable cases is the same problem.
3. **Your key or a local model.** The Warden's model calls go to your provider or your own hardware.
4. **One case per attack.** Core keeps one open case per cohort and intent, so an attack is one investigation, not one per alert.
5. **A two-step investigation.** A small model sorts every new case. The larger model works only the cases that need a change.
6. **Caps in the envelope.** `limits` in your policy file bounds cases a day and model dollars a month, and each playbook bounds a single case.

This page gives no dollar or token figure for an investigation. That number depends on your model and your traffic, and every case records the tool calls, tokens and seconds it used, so the figure you budget with is your own.

## The five caps {#caps}

| Cap | Bounds | Set in | When it is reached |
| --- | --- | --- | --- |
| Tool calls | One case | The playbook | The case stops and goes to a person as inconclusive, with the findings so far. |
| Tokens | One case | The playbook | The same. |
| Time | One case | The playbook | The same. |
| Cases per day | The site | `limits.cases_per_day` | New cases wait for a person. The loop's directives and your rules still act. |
| Model dollars per month | The site | `limits.model_usd_per_month` | The Warden drafts nothing more that month. It still explains, and new cases wait for a person. |

```yaml title="botrampart.policy.yaml: the limits in the envelope"
limits: { cases_per_day: 20, model_usd_per_month: 40 }
```

The two site caps are yours to set; 20 and 40 are the values in the example policy.

## What a model call contains {#call}

The Warden reads your decision log, and that log holds no text a visitor typed. Paths are stored as your path class names, user agents as a browser family, and networks as prefix, ASN and country. A call to the Warden's model contains exactly this:

| In the call | For example |
| --- | --- |
| The case header | `CASE-0214`, type `attack`, the window, the policy version |
| Cohort keys | `network_class: hosting`, `session_age: under_10m`, `path_class: search` |
| Bands from the state | `cost_vs_baseline: x6_plus`, `new_session_share: over_60pct`, `sessions_with_input_events: under_40pct` |
| The decision model's answer | The answer id and its four typed answers, such as `intent: content_scraping` |
| Results of named queries | Counts, rates and bands per path class, with each query's name, row count and window |
| Session samples | Counts for the cohort: sessions, requests apiece, sessions that sent pointer or key input, TLS families. One session is named by its hashed id |
| Class names | Your path class names, rule ids, browser families, network classes |
| Earlier cases | Case ids and the indicators they share |
| The playbook | Its fixed instructions and the tool definitions, the same for every site |
| Your question | In a question case, what the person asked in Slack or the console |

It never contains: a URL or a query string, a search term, a form field, a username or an email address, a raw user-agent string, an IP address, a cookie or a token, a request or response body, or a secret from your configuration.

## When a model is down {#down}

Neither model is in the request path. If the Warden's model is slow or unreachable, cases queue and nothing is applied unattended. If the decision model is unreachable, the loop publishes no new directives and the last ones expire within the hour. In both cases the foundations hold: signals and the risk score, the challenge ladder, budgets and path prices, and your policy file keep deciding every request.

## Next steps {#next}

<!-- next -->
- [Autonomy and the envelope](/docs/autonomy/#envelope): Set the limits in your policy file
- [Playbooks](/docs/playbooks/#caps): See the caps on one investigation
- [Agent threat model](/docs/agent-security/): Review what the model can and cannot reach
- [Integrations](/docs/integrations/#models): Choose the decision model's provider
