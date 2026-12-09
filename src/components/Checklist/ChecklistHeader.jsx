// components/Checklist/ChecklistHeader.jsx
import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Button from '../common/Button';

const ChecklistHeader = ({ jobTitle, checklistName, checklistDescription }) => {
  const { jobId } = useParams();
  return (
    <header className="space-y-2">
      <Button asChild variant="ghost" className="-ml-3 h-12">
        <Link to={`/dashboard/jobs/${jobId}`}>
          <ArrowLeft className="size-5" aria-hidden="true" />
          Back to job
        </Link>
      </Button>
      <h1 className="text-2xl font-semibold text-foreground">{checklistName}</h1>
      {jobTitle ? <p className="text-base text-muted-foreground">{jobTitle}</p> : null}
      {checklistDescription && <p className="text-base text-muted-foreground">{checklistDescription}</p>}
    </header>
  );
};

export default ChecklistHeader;
