#!/usr/bin/env node
import { SCENARIOS, DISPUTE_CODES, RESPONSES, getScenario, grade } from '../src/index.js';

const args = process.argv.slice(2);
const json = args.includes('--json');
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const out = (data, text) => console.log(json ? JSON.stringify(data, null, 2) : text);

const usage = `Usage:
  eoscar-sandbox list
  eoscar-sandbox show <scenario-id>
  eoscar-sandbox answer <scenario-id> --response verify|update|delete|delete_fraud [--set field=value ...]
Fields for --set: status, balance, dofd, history.YYYY-MM. Add --json for JSON.
Practice tool. Not affiliated with e-OSCAR; codes are sandbox codes.`;

try {
  const [cmd, id] = args;
  if (cmd === 'list') {
    out(SCENARIOS.map(({ id, title, acdv }) => ({ id, title, code: acdv.code })),
      SCENARIOS.map((s) => `${s.id.padEnd(18)} ${s.acdv.code}  ${s.title}`).join('\n'));
  } else if (cmd === 'show' && id) {
    const { acdv, records, title } = getScenario(id);
    out({ id, title, acdv, records }, [
      `${title}  (ACDV ${acdv.control}, received ${acdv.received}, respond by ${acdv.responseDue})`,
      `Dispute code ${acdv.code}: ${DISPUTE_CODES[acdv.code]}`,
      `Consumer statement: "${acdv.statement}"`,
      `Consumer: ${acdv.consumer.name}, ${acdv.consumer.address}, SSN ${acdv.consumer.ssn}, DOB ${acdv.consumer.dob}`,
      `Reported: ${Object.entries(acdv.reported).map(([k, v]) => `${k}=${typeof v === 'object' ? JSON.stringify(v) : v}`).join(', ')}`,
      `Documents: ${acdv.documents.join('; ') || 'none'}`,
      'Your records:', ...records.map((r) => `  - ${r}`),
      `Responses: ${Object.entries(RESPONSES).map(([k, v]) => `${k} (${v})`).join(', ')}`,
    ].join('\n'));
  } else if (cmd === 'answer' && id) {
    const changes = {};
    args.forEach((a, i) => { if (a === '--set') { const [k, ...v] = String(args[i + 1]).split('='); changes[k] = v.join('='); } });
    const r = grade(id, { response: flag('--response'), changes });
    out(r, `Score ${r.score}/100\n${r.feedback.map((f) => `- ${f}`).join('\n')}`);
  } else {
    console.log(usage);
    process.exit(cmd === '--help' ? 0 : 1);
  }
} catch (e) {
  console.error(`error: ${e.message}\n\n${usage}`);
  process.exit(1);
}
