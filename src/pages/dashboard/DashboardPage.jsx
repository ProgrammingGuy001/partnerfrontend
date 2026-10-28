import React, { useEffect, useState } from 'react';
import StatsCards from '@components/dashboard/StatsCards';
import TodayCard from '@components/dashboard/TodayCard';
import JobFilters from '@components/dashboard/JobFilters';
import JobList from '@components/dashboard/JobList';
import Loader from '@components/common/Loader';
import { useDashboardStore } from '@store/dashboardStore';
import { useJobs } from '@hooks/useQueryHooks';
import { useToast } from '@hooks/useToast';
import Card from '@components/common/Card';
import { Input } from '@components/ui/input';
import Button from '@components/common/Button';
import { useAuthStore } from '@/store/authStore';
import { Search } from 'lucide-react';
import { getApiErrorMessage } from '../../api/apiErrors';

const greetingFor = (hour) => (hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening');

const DashboardPage = () => {
  const user = useAuthStore((state) => state.user);
  const [searchTerm, setSearchTerm] = useState('');
  const toast = useToast();
  const { stats, setJobs, jobs: allJobs } = useDashboardStore();
  const { data: jobsData, isLoading, isFetching, error, refetch } = useJobs();

  useEffect(() => {
    if (jobsData) {
      setJobs(jobsData);
    }
  }, [jobsData, setJobs]);

  useEffect(() => {
    if (error) {
      toast.error(getApiErrorMessage(error));
    }
  }, [error, toast]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader size="lg" text="Loading dashboard..." />
      </div>
    );
  }

  if (error && allJobs.length === 0) {
    return (
      <Card className="mx-auto max-w-lg border-destructive/30 py-6" padding="space-y-4 p-8 text-center">
        <p className="text-sm text-destructive">{getApiErrorMessage(error)}</p>
        <Button variant="outline" disabled={isFetching} onClick={() => refetch()}>Try again</Button>
      </Card>
    );
  }

  const totalJobs = allJobs.length;
  const completionRate = totalJobs
    ? Math.round((stats.completedJobs / totalJobs) * 100)
    : 0;

  const greeting = greetingFor(new Date().getHours());
  const today = new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());
  return (
    <div className="mx-auto max-w-3xl space-y-5 lg:max-w-5xl">
      <div className="space-y-0.5">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {greeting}, {user?.first_name ? user.first_name.charAt(0).toUpperCase() + user.first_name.slice(1) : 'there'}
        </h1>
        <p className="text-sm text-muted-foreground">{today}</p>
      </div>

      <TodayCard />

      {error ? (
        <Card className="border-warning/30 bg-warning/10 shadow-none" padding="flex flex-wrap items-center justify-between gap-3 p-4 text-sm"><p role="alert">Showing saved jobs. {getApiErrorMessage(error)}</p><Button variant="outline" disabled={isFetching} onClick={() => refetch()}>Try again</Button></Card>
      ) : null}

      <StatsCards
        stats={stats}
        totalJobs={totalJobs}
        completionRate={completionRate}
        isInternal={user?.is_internal}
      />

      <section aria-labelledby="job-queue-title" className="space-y-3 pt-2">
        <div className="flex items-baseline justify-between gap-2">
          <h2 id="job-queue-title" className="text-lg font-semibold tracking-tight">Job queue</h2>
          <p className="text-sm text-muted-foreground"><span className="font-mono tabular-nums">{totalJobs}</span> jobs</p>
        </div>

        <JobFilters />

        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            aria-label="Search jobs"
            type="search"
            placeholder="Search by customer, area or job number"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            className="h-11 pl-10 text-base sm:h-9 sm:text-sm"
          />
        </div>

        <JobList searchTerm={searchTerm} onClearSearch={() => setSearchTerm('')} />
      </section>
    </div>
  );
};

export default DashboardPage;
