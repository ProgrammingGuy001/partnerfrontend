// node src/utils/jobDocuments.check.mjs
// The "Site Measurement" rate card stores that display name as the job type. It must file
// the measurement report at check-out, like the backend's normalize_job_type says.
import assert from 'node:assert/strict';
import { checkOutReportLabel, filesDailyInstallationReport, normalizeJobType } from './jobDocuments.js';

assert.equal(normalizeJobType('Site Measurement'), 'measurement');
assert.equal(normalizeJobType('site_measurement'), 'measurement');
assert.equal(normalizeJobType('Installation '), 'installation');
assert.equal(filesDailyInstallationReport('Site Measurement'), false);
assert.equal(checkOutReportLabel('Site Measurement'), 'Measurement Report');
assert.equal(filesDailyInstallationReport('Installation'), true);
console.log('jobDocuments: all checks passed');
