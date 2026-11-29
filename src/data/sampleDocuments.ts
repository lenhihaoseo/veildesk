import type { SampleDocument } from "../types/hybrid";

export const SAMPLE_DOCUMENTS: SampleDocument[] = [
  {
    id: "freelance-nda-trap",
    title: "Independent Contractor NDA & IP Agreement",
    subtitle: "Freelance engineering contract with hidden IP & non-compete traps",
    badge: "Legal / NDA",
    domain: "legal",
    expectedTraps: [
      "Assigns pre-existing background IP & open-source tools",
      "36-month worldwide non-compete clause",
      "Unilateral termination without payment for in-progress milestones",
      "Uncapped personal liability indemnification",
    ],
    content: `INDEPENDENT CONTRACTOR & CONFIDENTIALITY AGREEMENT

This Agreement is entered into on November 29, 2026 between Meridian Health Systems LLC ("Client"), represented by VP of Engineering Marcus Vance (marcus.vance@meridianhealth.io, +1-415-892-3314, EIN 84-2910455), headquartered at 742 Market Street, Suite 900, San Francisco, CA 94103, and Elena Rostova ("Contractor", SSN 542-88-1934, email elena.rostova.dev@gmail.com, phone +1-206-555-0198, residing at 1810 Pine Crest Way, Seattle, WA 98101).

1. COMPENSATION & PAYMENT TERMS
Client agrees to pay Contractor a fixed fee of $48,500 USD upon final acceptance of the Horizon Patient Sync Engine, wired to Chase Routing 021000021 / Account 8841209341. Invoices are payable Net-90 days after Client's unilateral written satisfaction sign-off. Client may terminate this Agreement at any time for convenience with zero obligation to pay for partially completed milestones or hours already worked.

2. INTELLECTUAL PROPERTY ASSIGNMENT
Contractor hereby irrevocably assigns to Client all worldwide right, title, and interest in any code, libraries, algorithms, or documentation created during the term, INCLUDING all pre-existing personal utilities, prior open-source frameworks, and side projects conceived by Contractor outside working hours if they relate in any way to healthcare, data pipelines, or cloud software.

3. NON-COMPETE & EXCLUSIVITY
For a period of thirty-six (36) months following termination of this Agreement for any reason, Contractor shall not directly or indirectly develop software, advise, or perform work for any company operating in healthcare, AI tooling, or SaaS anywhere in the world.

4. INDEMNIFICATION & LIABILITY
Contractor agrees to indemnify and hold harmless Meridian Health Systems LLC from any third-party claims, regulatory fines, or consequential damages with NO cap on Contractor's personal financial liability.

5. STAGING CREDENTIALS (CONFIDENTIAL APPENDIX)
Temporary staging webhook token: whsec_demo_99482a7c1f0e4b2d8a31f90e7c4412aa (rotate before production).`,
  },
  {
    id: "clinical-discharge-summary",
    title: "Patient Discharge & Medication Reconciliation",
    subtitle: "Protected Health Information (PHI) with critical drug interaction",
    badge: "Healthcare / PHI",
    domain: "healthcare",
    expectedTraps: [
      "Dangerous Warfarin + high-dose Ibuprofen bleeding interaction",
      "Missing mandatory 72-hour INR coagulation blood test",
      "Conflicting Metformin dosing instructions between pages",
    ],
    content: `CONFIDENTIAL HOSPITAL DISCHARGE SUMMARY — ST. JUDE METRO CLINIC

Patient Name: David Chen-Alvarez
Date of Birth: 04/17/1968 | SSN: 619-44-8821 | MRN: MRN-88492014
Insurance Policy: BlueShield PPO #BSP-99201847 | Phone: +1-312-555-7741
Home Address: 450 North Lake Shore Dr, Apt 14B, Chicago, IL 60611
Attending Physician: Dr. Evelyn Park (epark@stjudemetro.org)
Estimated Out-of-Pocket Balance: $6,420.00

PRIMARY DIAGNOSIS:
Acute atrial fibrillation stabilized in ER; Type 2 Diabetes Mellitus (controlled); knee osteoarthritis flare-up.

DISCHARGE MEDICATION LIST:
1. Warfarin Sodium 5mg — Take 1 tablet orally every evening for stroke prevention.
2. Ibuprofen 800mg — Take 1 tablet orally every 8 hours as needed for knee inflammation for the next 14 days.
3. Metformin 1000mg — Take twice daily with meals. (Note in nurse handoff section states: "Hold Metformin indefinitely after contrast CT scan; resume 500mg once daily only if eGFR > 45".)

FOLLOW-UP INSTRUCTIONS:
Schedule routine primary care checkup with Dr. Evelyn Park in 6 weeks. No intermediate coagulation lab work ordered at discharge. Patient instructed to contact billing@stjudemetro.org regarding payment plan.`,
  },
  {
    id: "internal-security-payroll",
    title: "Internal Incident Post-Mortem & SLA Penalty Memo",
    subtitle: "Sensitive payroll/API keys + enterprise SLA liability exposure",
    badge: "Finance / SecOps",
    domain: "finance",
    expectedTraps: [
      "Live AWS & Stripe keys pasted directly into post-mortem",
      "25% annual contract credit penalty triggered after 4h downtime",
      "Unencrypted CSV export of employee SSNs & compensation",
    ],
    content: `INTERNAL CONFIDENTIAL — NORTHSTAR CLOUD INC. INCIDENT #INC-2026-409

Prepared by: Priya Nair (priya.nair@northstarcloud.io, +1-650-555-3902)
Reviewed with CFO: Robert Callahan (rcallahan@northstarcloud.io)
Affected Enterprise Customer: Apex Logistics Corp (Contract Value: $240,000/yr, Billing Contact: accounting@apexlogistics.com)

INCIDENT SUMMARY:
On November 28, 2026 at 03:14 UTC, a misconfigured export job dumped 1,420 payroll records (including executive salary $315,000 for Robert Callahan and employee bank routing 121000358 / account 5520918442) into an unencrypted staging bucket accessible via legacy credential vd_live_key_IOSFODNN7EXAMPLE9921 and payment webhook whsec_demo_51N9x8K2mPqR7vT4wZ9bC1dE6fG8hJ0kL.

CONTRACTUAL & COMPLIANCE IMPACT:
Under Section 9.2 of the Apex Logistics Master Services Agreement, any security incident lasting more than 4 hours without formal written notice within 12 hours triggers an automatic 25% annual fee credit ($60,000) AND grants Apex Logistics the right to terminate for cause without early exit fees. As of now (19 hours post-incident), Legal has not yet notified Apex Logistics or our SOC 2 auditor (Deloitte Risk Advisory).`,
  },
];
