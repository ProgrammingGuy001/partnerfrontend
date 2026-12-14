// One wording for "you cannot check in", wherever the installer meets it.
// The supervisor starts every job each day (midnight pauses it), so this is common.
const MESSAGES = {
  not_started_today: 'Your supervisor has not started this job today. Call them. You can check in after they start it.',
  paused: 'Your supervisor paused this job today. Call them if you are on site.',
  paused_today: 'Your supervisor paused this job today. Call them if you are on site.',
  closed: 'This job is closed.',
};

// Blocked from checking in. Someone already on site, or done for the day, is not blocked from anything.
export const isBlockedToday = (entry) => Boolean(entry?.blocked_reason) && ['blocked', 'scheduled', 'check_in_open'].includes(entry.status);

export const blockedMessage = (entry) => MESSAGES[entry?.blocked_reason] || null;

export const blockedBadge = (entry) => !isBlockedToday(entry) ? null : ({
  not_started_today: 'Not started today',
  paused: 'Paused today',
  paused_today: 'Paused today',
  closed: 'Closed',
}[entry?.blocked_reason] || null);

