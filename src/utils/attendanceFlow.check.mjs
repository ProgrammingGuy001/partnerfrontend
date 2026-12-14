// node src/utils/attendanceFlow.check.mjs
import assert from 'node:assert/strict';
import { attendanceLink, collapseRosterVisits, pickVisit, visitCanRecord, visitKey } from './attendanceFlow.js';

const real = { id: 5, job_id: 1, work_date: 'd', slot_start: '09:00', slot_end: '13:00', status: 'check_in_open', source: 'roster' };
const synth = { id: null, job_id: 2, work_date: 'd', slot_start: null, slot_end: null, status: 'check_in_open', source: 'assigned', blocked_reason: null };
const blocked = { ...synth, job_id: 3, blocked_reason: 'not_started_today' };
const visits = collapseRosterVisits([real, synth, blocked]);
assert.equal(visits.length, 3);
const s = visits.find((v) => v.job_id === 2);
assert.deepEqual(s.entry_ids, []); assert.equal(s.span_end, null);
assert.equal(visitKey(s), 'job:2'); assert.equal(attendanceLink(s), '/attendance?job=2'); assert.equal(attendanceLink(visits[0]), '/attendance?entry=5');
assert.equal(pickVisit(visits, '', '2').job_id, 2);
assert.equal(visitCanRecord(s), true); assert.equal(visitCanRecord(visits.find((v) => v.job_id === 3)), false);
// a real entry wins over a synthetic one for the same job and day
assert.equal(collapseRosterVisits([{ ...synth, job_id: 1 }, real])[0].id, 5);
console.log('attendanceFlow ok');
