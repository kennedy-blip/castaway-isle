import { validateMysteryContent } from '../src/lib/engines/mystery.js';

const report = validateMysteryContent();
if (!report.valid) {
  console.error(`Mystery content validation failed (${report.errors.length} issue${report.errors.length === 1 ? '' : 's'}):`);
  for (const error of report.errors) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  console.log(`Mystery content validated: ${report.factCount} facts, ${report.clueCount} clues, ${report.nodeCount} typed nodes.`);
}
