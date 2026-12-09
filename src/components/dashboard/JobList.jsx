import React from 'react';
import JobCard from './JobCard';
import { useDashboardStore } from '@store/dashboardStore';
import { FolderOpen } from 'lucide-react';
import { JOB_STATUS } from '@utils/constants';
import Button from '@components/common/Button';
import Card from '@components/common/Card';

const JobList = ({ searchTerm = '', onClearSearch }) => {
  const jobs = useDashboardStore((state) => state.jobs);
  const query = searchTerm.trim().toLowerCase();
  const matches = jobs.filter((job) => !query || [
    job.id, job.name, job.customer_name, job.type, job.city, job.state, job.pincode,
  ].some((value) => String(value ?? '').toLowerCase().includes(query)));
  const open = matches.filter((job) => job.status !== JOB_STATUS.COMPLETED);
  const done = matches.filter((job) => job.status === JOB_STATUS.COMPLETED);

  if (matches.length === 0) {
    return (
      <Card className="border-dashed shadow-none" padding="flex flex-col items-center gap-3 px-6 py-10 text-center">
        <FolderOpen className="size-6 text-muted-foreground" aria-hidden="true" />
        <p className="text-lg font-semibold">No jobs found</p>
        <p className="max-w-sm text-base text-muted-foreground">
          {query ? 'No job matches your search.' : 'Your jobs will show here. Ask your supervisor if you expect work.'}
        </p>
        {query && onClearSearch && <Button variant="outline" className="h-12" onClick={onClearSearch}>Clear search</Button>}
      </Card>
    );
  }

  const list = (items) => (
    <Card className="shadow-none" padding="p-0">
      <ul className="divide-y">{items.map((job) => <JobCard key={job.id} job={job} />)}</ul>
    </Card>
  );

  return (
    <div className="space-y-4">
      {open.length > 0 ? list(open) : <p className="px-1 text-base text-muted-foreground">No open jobs right now.</p>}
      {done.length > 0 && (
        <details className="space-y-2">
          <summary className="flex min-h-12 cursor-pointer items-center px-1 text-base font-semibold">
            Done jobs ({done.length})
          </summary>
          {list(done)}
        </details>
      )}
    </div>
  );
};

export default JobList;
