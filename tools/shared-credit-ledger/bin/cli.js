#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { reportingPlan } from '../src/index.js';

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith('--'));

if (!file || args.includes('--help')) {
  console.log(`Usage: shared-credit-ledger <ledger.json> [--json]
ledger.json: one account or an array of accounts:
  { "id": "CARD-1", "type": "revolving", "balanceCents": 245000,
    "participants": [{ "id": "p1", "name": "...", "role": "primary|joint|cosigner|authorized_user",
                       "address": "...", "status": "active|terminated|deceased" }] }`);
  process.exit(args.includes('--help') ? 0 : 1);
}

const money = (c) => (c < 0 ? '-' : '') + '$' + (Math.abs(c) / 100).toFixed(2);

try {
  const data = JSON.parse(readFileSync(file, 'utf8'));
  const plans = (Array.isArray(data) ? data : [data]).map(reportingPlan);
  if (args.includes('--json')) { console.log(JSON.stringify(plans, null, 2)); process.exit(0); }
  for (const plan of plans) {
    console.log(`\nAccount ${plan.accountId}   balance ${money(plan.balanceCents)}`);
    for (const p of plan.people) {
      console.log(`  ${p.name.padEnd(22)} ${p.role.padEnd(16)} ECOA ${p.ecoa} (${p.ecoaMeaning})  ${p.segment.padEnd(4)}  owes ${money(p.liabilityCents)}`);
    }
    for (const w of plan.warnings) console.log(`  warning: ${w}`);
  }
} catch (e) {
  console.error(`error: ${e.message}`);
  process.exit(1);
}
