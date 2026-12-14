import React from 'react';
import { Link } from 'react-router-dom';
import Button from '@components/common/Button';
import useRequisiteStore from '@/store/requisiteStore';
import BucketItemCard from './BucketItemCard';
import { EmptyBlock, PageHeader } from './shared';

const BucketPage = () => {
  const bucket = useRequisiteStore((s) => s.bucket);
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader
        title={`Your list (${bucket.length})`}
        subtitle="Items you want to order"
        back={{ to: '/requisite', label: 'Back to materials' }}
        action={bucket.length ? <Button asChild size="sm"><Link to="/requisite/submit">Send order</Link></Button> : null}
      />
      {bucket.length ? (
        <div className="space-y-4">
          {bucket.map((item, i) => <BucketItemCard key={item.product_name} item={item} index={i} />)}
        </div>
      ) : (
        <EmptyBlock title="Your list is empty" subtitle="Add items from the materials to order them.">
          <Button asChild className="mt-2"><Link to="/requisite">Choose materials</Link></Button>
        </EmptyBlock>
      )}
    </div>
  );
};

export default BucketPage;
