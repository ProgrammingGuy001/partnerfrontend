import React from 'react';
import CallSupervisorButton from './CallSupervisorButton';
import { blockedMessage, isBlockedToday } from '@utils/blockedCheckIn';

const BlockedCheckIn = ({ entry, phone, showText = true }) => {
  const message = isBlockedToday(entry) ? blockedMessage(entry) : null;
  if (!message) return null;
  return (
    <div role="status" className="space-y-3 rounded-lg border border-warning/30 bg-warning/10 p-3">
      {showText && <p className="text-base font-semibold text-foreground">{message}</p>}
      <CallSupervisorButton phone={phone || entry?.job?.supervisor_phone} />
    </div>
  );
};

export default BlockedCheckIn;
