import React from 'react';
import JobCard from './JobCard';
import { useDashboardStore } from '@store/dashboardStore';
import { FolderOpen } from 'lucide-react';
import { JOB_STATUS, JOB_STATUS_LABELS } from '@utils/constants';
import Button from '@components/common/Button';
import Card from '@components/common/Card';

const JobList = ({ searchTerm = '', onClearSearch }) => {
  const { getFilteredJobs, activeFilter, jobs, setActiveFilter } = useDashboardStore();
  const query = searchTerm.trim().toLowerCase();
  const filteredJobs = getFilteredJobs().filter((job) => {
    if (!query) return true;
    return [
      job.id,
      job.name,
      job.customer_name,
      job.type,
      job.city,
      job.state,
      job.pincode,
    ].some((value) => String(value ?? '').toLowerCase().includes(query));
  });
  const activeFilterLabel = JOB_STATUS_LABELS[activeFilter] || 'Selected';

  if (filteredJobs.length === 0) {
    return (
      <Card
        className="border-dashed shadow-none"
        padding="flex flex-col items-center gap-3 px-6 py-10 text-center"
      >
          <span className="flex size-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
            <FolderOpen className="size-5" aria-hidden="true" />
          </span>
          <h3 className="text-base font-semibold">No jobs here</h3>
          <p className="max-w-sm text-sm text-muted-foreground">
            {jobs.length === 0
              ? 'Your assigned jobs will appear here. Contact your supervisor if you are expecting work.'
              : query
              ? 'No jobs match your search in this status.'
              : `No jobs are currently marked as ${activeFilterLabel.toLowerCase()}.`}
          </p>
          {query && onClearSearch && <Button variant="outline" onClick={onClearSearch}>Clear search</Button>}
          {!query && jobs.some((job) => job.status === JOB_STATUS.CREATED) && activeFilter !== JOB_STATUS.CREATED && (
            <Button variant="outline" onClick={() => setActiveFilter(JOB_STATUS.CREATED)}>Show jobs ready to start</Button>
          )}
          {!query && activeFilter !== JOB_STATUS.IN_PROGRESS && (
            <Button
              variant="outline"
              onClick={() => setActiveFilter(JOB_STATUS.IN_PROGRESS)}
            >
              Show jobs in progress
            </Button>
        )}
      </Card>
    );
  }

  return (
    <div className="space-y-2">
      <p className="px-1 text-xs text-muted-foreground" aria-live="polite">
        Showing <span className="font-mono text-foreground tabular-nums">{filteredJobs.length}</span> of{' '}
        <span className="font-mono tabular-nums">{jobs.length}</span> · {activeFilterLabel}
      </p>
      <Card className="shadow-none" padding="p-0">
        <ul className="divide-y">
          {filteredJobs.map((job) => (
            <JobCard key={job.id} job={job} />
          ))}
        </ul>
      </Card>
    </div>
  );
};

export default JobList;
