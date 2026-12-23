# Harbor | Enterprise AI Governance Platform

**An internal summarizer was approved for employee use. Can the same model start drafting customer emails?**

Harbor treats that as a new decision. The proposed workflow changes who sees the output, what data the system processes and which provider handles it. The platform preserves the original approval, opens a new assessment and shows the reviewer which evidence is missing.

[**Open the live demo**](https://justinrlew.github.io/enterprise-ai-governance/) · [Watch the 36-second walkthrough](https://justinrlew.github.io/enterprise-ai-governance/walkthrough.mp4) · [Architecture and framework crosswalk](DESIGN.md)

[![AI inventory showing six fictional uses and the approved internal case summarizer](https://justinrlew.github.io/enterprise-ai-governance/overview.png)](https://justinrlew.github.io/enterprise-ai-governance/)

## The decision in one minute

1. Open **Case summarizer** and choose **Preview customer use**. Review the proposed changes before saving.
2. Choose **Submit for reassessment**. Version 2 now has a High inherent risk tier. The existing model name has not changed.
3. Select **Controls**. Six references are missing, including privacy, human oversight and vendor assessments. Approval stays blocked.
4. Open **History** to see which version the earlier decision covered and who recorded it.

| Review factor | Approved version 1 | Proposed version 2 |
| --- | --- | --- |
| Model | Harbor Text 2 | Harbor Text 2 |
| Purpose | Internal handoff summary | Customer email draft |
| Data | Internal | Customer |
| Provider | Internal | Fieldstone |
| Inherent score | Low, 2/13 | High, 8/13 |
| Evidence requirements | Three | Six |
| Review interval after approval | 180 days | 60 days |
| Decision | Approved | In review |

![Revised scope showing changes to purpose, data and provider alongside the updated risk assessment](https://justinrlew.github.io/enterprise-ai-governance/change.png)

## Try three other scenarios

- **Exception expiry.** Select **Service reply drafts** and choose **Advance 14 days**. The continuity exception expires and the use moves from Conditional to Reassess.
- **Incident management.** Open **Dispute triage → Monitoring**. Resolve the incident with an independent reviewer ID and a fictional rationale. A fresh approval is still required.
- **Monitoring breach.** Open **Public FAQ writer → Monitoring**. The example has a 6% unsupported-output rate against a 5% trigger. Record a lower measurement and check who must authorize resumption.

Choose **Committee report** to download the current portfolio summary. **Export history** saves the events for later replay. **Load history** restores a compatible export. Refreshing or resetting the demo clears the session.

## What I built

I separated the decision rules from the interface so the browser and an offline reviewer can reproduce the same assessment. The policy engine calculates risk tiers, determines applicable controls and checks each proposed action against the current record. It rejects stale versions, invalid transitions and self-approval by the recorded owner.

The six examples use fictional records and an illustrative policy. The software governs AI use cases without calling a model. A paused status is a governance decision in the demo. It does not switch off a live service.

## Run and verify

Use Node.js 24 or 26. The policy engine and tests require no npm installation.

```bash
git clone https://github.com/JustinRLew/enterprise-ai-governance.git
cd enterprise-ai-governance
node --test policy.test.mjs
node verify.mjs
```

To check an exported session, put the downloaded file in the project folder and run the first command below. The second command uses a later date to inspect the effect of expiring reviews. Use a date on or after your export.

```bash
node verify.mjs governance.json
node verify.mjs governance.json 2027-01-01
```

To serve the dashboard locally, run `python -m http.server 8000 --bind 127.0.0.1` and visit [localhost](http://127.0.0.1:8000/).

## Engineering guide

- [Policy engine](policy.mjs) and [fictional register](sample.mjs)
- [Scoring rules, lifecycle diagrams and external references](DESIGN.md)
- [Automated policy tests](policy.test.mjs) and [browser checks](demo.py)
- [GitHub Actions deployment history](https://github.com/JustinRLew/enterprise-ai-governance/actions)

The browser test replays a downloaded history and compares the result with the committee report. It also covers version changes, blocked self-approval, incident response, intake and import.

**Limits.** Actor IDs and evidence references are self-reported. The demo does not verify identity, inspect underlying evidence, collect live telemetry or guarantee compliance. Use synthetic information only.
