import React from 'react';
import { Phone } from 'lucide-react';
import Button from '@components/common/Button';

// Renders nothing when the supervisor's number is not known.
const CallSupervisorButton = ({ phone, className = 'h-12 w-full sm:w-auto' }) =>
  phone ? (
    <Button asChild variant="outline" className={className}>
      <a href={`tel:${phone}`}><Phone className="size-5" aria-hidden="true" />Call your supervisor</a>
    </Button>
  ) : null;

export default CallSupervisorButton;
