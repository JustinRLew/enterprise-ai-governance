# Governance architecture and decision rules

Harbor is a fictional financial services organization. Its committee reviews a defined use of a model, including the purpose, information, provider and controls. Reusing an approved model for a different purpose can introduce new risks.

## Architecture

```mermaid
flowchart TD
  A["Intake or scope change"] --> E["Ordered event history"]
  B["Evidence and exceptions"] --> E
  C["Measurements and incidents"] --> E
  D["Independent decisions"] --> E
  E --> P["Replay with policy version and date"]
  P --> V["Validate actor, scope and transition"]
  V --> R["Calculate risk and evidence gaps"]
  R --> S["Inventory and model cards"]
  R --> T["Committee report"]
  E --> J["Download JSON"]
  J --> N["Node replay"]
  N --> P
```

The browser and local command line share [one policy module](policy.mjs). The UI tries a proposed event against the full sequence before saving it. Each event carries an inventory ID, version, reporting date, actor and note. An edit references the prior version and increments it. Unknown commands, stale versions, impossible dates and duplicate intake IDs fail replay.

An exported packet contains the policy version, reporting date and events. Derived statuses and scores are recomputed. A successful replay establishes that the sequence satisfies this code. The file is editable and unsigned, so replay cannot prove identity, source authenticity or completeness.

## Decision lifecycle

```mermaid
stateDiagram-v2
  [*] --> Review
  Review --> Ready: Required evidence covered
  Ready --> Approved: Independent approval
  Ready --> Conditional: Approved with exception
  Conditional --> Reassess: Exception expires
  Approved --> Reassess: Review due
  Approved --> Review: Scope changes
  Conditional --> Review: Scope changes
  Reassess --> Review: Start reassessment
  Approved --> Paused: Incident or threshold breach
  Conditional --> Paused: Incident or threshold breach
  Paused --> Ready: Blockers cleared and evidence complete
  Paused --> Review: Evidence outstanding
```

The diagram shows common paths. The code reevaluates all blockers on every event. An open incident or an unsupported-output rate at or above 5% takes priority over approval. Either removes the current authorization. A clean measurement cannot close an incident. Independent resolution cannot clear an adverse measurement. Neither restores a prior decision.

## Illustrative risk method

Start at one point. Add the values below, then assign the tier. The maximum is 13.

| Factor | Points |
| --- | --- |
| Purpose | Internal summary 0, customer communication 3, decision support 4, automated decision 7 |
| Data | Public 0, internal 1, customer 3, sensitive 4 |
| Provider | Internal 0, named external provider 1 |

| Score | Inherent tier | Review interval after approval |
| --- | --- | --- |
| 1–3 | Low | 180 days |
| 4–6 | Moderate | 90 days |
| 7–9 | High | 60 days |
| 10–13 | Critical | 30 days |

The schedule follows inherent risk so recording controls cannot lengthen it. An approval enters reassessment on the due date. Changing any model card field starts a new version. An unchanged record can be renewed when reassessment is due. Each new version drops the old evidence credits, exception and approval. Open incidents and adverse measurements survive the edit.

### Controls and evidence

| Control | Applies to | Example evidence | Credit |
| --- | --- | --- | ---: |
| Output evaluation | All | Independent validation results, error cases, acceptance criteria | 2 |
| Security review | All | Threat assessment and control tests | 1 |
| Continuity plan | All | Tested fallback and restoration record | 1 |
| Privacy assessment | Customer or sensitive data | Data flow, retention and minimization review | 2 |
| Human oversight | All except internal summary | Named reviewer, override and escalation tests | 2 |
| Vendor assessment | External provider | Contract scope, retention and incident notification terms | 1 |

Residual score equals inherent score minus recorded control credits, capped at half the inherent score rounded down. A reference earns credit in this simulation. In practice, an independent assessor needs to verify the artifact and control effectiveness. This is an ordinal prioritization heuristic, not a calibrated probability or expected loss.

The customer email example scores 1 + 3 + 3 + 1 = 8. Recording all six controls supplies nine possible credits but the cap allows four. The residual score becomes 4. Readiness still requires all applicable evidence or an eligible exception, no unresolved monitoring issue and an independent decision.

### Independence and exceptions

- Owners and evidence submitters cannot approve their own version. The actor who grants an exception cannot approve that version either. The application compares typed IDs after trimming and case folding. These IDs are self-reported.
- Only the continuity plan can receive an exception. Critical uses are ineligible. The exception needs a rationale and an expiry one to thirty days ahead. It grants no score reduction. It remains valid through the specified date.
- A reviewer other than the owner and incident reporter must resolve an incident. The model never determines whether it is safe to resume.
- Monitoring is event-driven. Reviewers enter measurements and incidents. The application has no background polling, production telemetry or ability to turn off a deployed system.

## Framework references and limits

The following references inform review questions. The weights, approval rules, thresholds and dates above are project choices. The table is a conceptual crosswalk. It does not certify compliance.

| Reference | How the prototype uses it | What remains outside the demo |
| --- | --- | --- |
| [NIST AI RMF Playbook](https://www.nist.gov/itl/ai-risk-management-framework/ai-rmf-playbook) | Govern through recorded ownership, map purpose and affected data, measure output quality, manage incidents and exceptions. | Full organizational risk assessment and independent testing |
| [ISO/IEC 42001](https://www.iso.org/standard/42001) | Link accountability, assigned controls, decisions and periodic review. | Management system audit or certification |
| [ISO/IEC 23894](https://www.iso.org/standard/77304.html) | Revisit the risk assessment as context and safeguards change. | Organization-specific risk criteria and validation |
| [OWASP GenAI Security Project](https://genai.owasp.org/llm-top-10/) | Ask for security evidence addressing untrusted inputs, output handling and disclosure. | Execution of adversarial tests |
| [MITRE ATLAS](https://atlas.mitre.org/) | Use relevant threat scenarios when reviewing security evidence. | Threat coverage analysis and detection testing |
| [Federal Reserve SR 26-2](https://www.federalreserve.gov/supervisionreg/srletters/SR2602.htm) | Keep a separate applicability review for banking model risk. The revised guidance excludes generative and agentic AI from its scope. | Legal interpretation and institution-specific supervision |

## Deployment boundary

The public site ships only HTML, CSS, shared JavaScript rules, fictional events and generated media. The browser reads exported files locally. Use fictional data only. A production design would need identity-backed roles, protected evidence storage, durable audit records, authenticated telemetry, policy change control, retention rules and a controlled connection to deployment systems.
