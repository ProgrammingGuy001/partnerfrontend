import React from 'react';
import Card from '@components/common/Card';
import Button from '@components/common/Button';
import { formatters } from '@utils/formatters';
import { useAuthStore } from '@/store/authStore';
import { MapPin, Phone } from 'lucide-react';

const addressOf = (job) =>
  [job.address_line_1, job.address_line_2, job.city, job.state, job.pincode].filter(Boolean).join(', ');

// Top of the job screen: who to see, where to go, who to call.
export const JobContact = ({ job }) => {
  const address = addressOf(job);
  const mapsUrl = job.google_map_link
    || (address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}` : null);

  return (
    <Card padding="p-4">
      <div className="space-y-4">
        <div>
          <p className="text-sm text-muted-foreground">Customer</p>
          <p className="text-xl font-semibold text-foreground">{job.customer_name || 'Name not added'}</p>
        </div>
        <div>
          <p className="text-sm text-muted-foreground">Address</p>
          <p className="text-lg text-foreground break-words">{address || 'Address not added'}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {mapsUrl && (
            <Button asChild variant="outline" className="h-12 text-base">
              <a href={mapsUrl} target="_blank" rel="noopener noreferrer">
                <MapPin className="size-5" aria-hidden="true" />
                Open in Maps
              </a>
            </Button>
          )}
          {job.customer_phone ? (
            <Button asChild variant="outline" className="h-12 text-base">
              <a href={`tel:${job.customer_phone}`} aria-label={`Call customer ${job.customer_phone}`}>
                <Phone className="size-5" aria-hidden="true" />
                Call {job.customer_phone}
              </a>
            </Button>
          ) : (
            <p className="text-base text-muted-foreground">No phone number added</p>
          )}
        </div>
      </div>
    </Card>
  );
};

// Secondary facts, shown inside "More details".
const JobDetails = ({ job }) => {
  const isInternal = useAuthStore((state) => state.user?.is_internal);
  const rows = [
    ['Job number', `#${job.id}`],
    ['Job type', job.type?.replaceAll('_', ' ')],
    ['Size', job.size],
    ['Start date', job.start_date && formatters.date(job.start_date)],
    ['Due date', job.delivery_date && formatters.date(job.delivery_date)],
    ...(!isInternal ? [['Rate', job.rate != null && formatters.currency(job.rate)]] : []),
  ].filter(([, value]) => value);

  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="text-base font-medium capitalize text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
      {job.drawing_document_link && (
        <Button asChild variant="outline" className="h-12 text-base">
          <a href={job.drawing_document_link} target="_blank" rel="noopener noreferrer">Open drawing</a>
        </Button>
      )}
      {job.description && <p className="whitespace-pre-wrap text-base text-muted-foreground">{job.description}</p>}
    </div>
  );
};

export default JobDetails;
