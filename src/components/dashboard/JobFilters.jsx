import React from 'react';
import { JOB_STATUS, JOB_STATUS_LABELS } from '@utils/constants';
import { useDashboardStore } from '@store/dashboardStore';
import Button from '@components/common/Button';

const FILTERS = [JOB_STATUS.IN_PROGRESS, JOB_STATUS.CREATED, JOB_STATUS.PAUSED, JOB_STATUS.COMPLETED];

const JobFilters = () => {
  const { activeFilter, setActiveFilter, jobs } = useDashboardStore();

  return (
    // Scrolls sideways on phones instead of wrapping into a second row.
    <div role="group" aria-label="Filter jobs by status" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
      {FILTERS.map((status) => {
        const active = activeFilter === status;
        return (
          <Button
            key={status}
            variant={active ? 'primary' : 'outline'}
            aria-pressed={active}
            className="h-11 shrink-0 rounded-full px-4 sm:h-9"
            onClick={() => setActiveFilter(status)}
          >
            {JOB_STATUS_LABELS[status]}
            <span className={`font-mono text-xs tabular-nums ${active ? 'text-primary-foreground/80' : 'text-muted-foreground'}`}>
              {jobs.filter((job) => job.status === status).length}
            </span>
          </Button>
        );
      })}
    </div>
  );
};

export default JobFilters;
