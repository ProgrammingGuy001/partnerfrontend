import React from 'react';
import { useSearchParams } from 'react-router-dom';
import DailyAttendance from '@components/dashboard/DailyAttendance';

const AttendancePage = () => {
  // Arriving from the Today card, the slot is already known — don't ask again.
  const [params] = useSearchParams();

  return (
    <DailyAttendance key={params.toString()} initialRosterEntryId={params.get('entry') || ''} initialJobId={params.get('job') || ''} />
  );
};

export default AttendancePage;
