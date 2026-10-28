import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ShoppingCart, Building2, FolderOpen, MapPin, UserCircle2, BadgeCheck, AlertCircle, Clock } from 'lucide-react';
import BOMTreeNode from '../components/BOMTreeNode';
import useRequisiteStore from '../store/requisiteStore';
import { bomAPI } from '../api/bomApi';
import { Card as UICard, CardContent, CardHeader, CardTitle } from '@components/ui/card';
import Card from '@components/common/Card';
import Button from '@components/common/Button';
import { Input } from '@components/ui/input';
import { Label } from '@components/ui/label';
import { getApiErrorMessage, getApiFieldErrors } from '../api/apiErrors';

const SiteRequisitePage = () => {
  const navigate = useNavigate();
  const [salesOrder, setSalesOrder] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [detailsError, setDetailsError] = useState('');
  const [detailsRetrying, setDetailsRetrying] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [searched, setSearched] = useState(false);

  const {
    bomData,
    setBOMData,
    setSODetails,
    addToBucket,
    removeFromBucket,
    bucket,
    soDetails,
    salesOrder: fetchedSalesOrder,
  } = useRequisiteStore();

  // Retries only the failed SO details lookup; the fetched BOM stays untouched.
  const handleRetryDetails = async () => {
    setDetailsRetrying(true);
    try {
      const details = await bomAPI.lookupSO(fetchedSalesOrder);
      setSODetails(details);
      setDetailsError('');
    } catch (err) {
      setDetailsError(getApiErrorMessage(err));
    } finally {
      setDetailsRetrying(false);
    }
  };

  const formatOrderState = (value) => {
    const normalized = String(value ?? '').trim().toLowerCase();
    if (!normalized) return '';

    const labels = {
      draft: 'Quotation',
      sent: 'Quotation Sent',
      sale: 'Confirmed',
      done: 'Locked',
      cancel: 'Cancelled',
    };

    return labels[normalized] || normalized.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());
  };

  const handleFetchBOM = async (e) => {
    e.preventDefault();
    const normalizedSalesOrder = salesOrder.trim();
    const normalizedCabinetPosition = 'ALL';

    if (!normalizedSalesOrder) {
      setError('Sales order is required.');
      return;
    }

    setLoading(true);
    setError('');
    setDetailsError('');
    setFieldErrors({});

    try {
      const [data, details] = await Promise.allSettled([
        bomAPI.fetchBOM(normalizedSalesOrder, normalizedCabinetPosition),
        bomAPI.lookupSO(normalizedSalesOrder),
      ]);

      if (data.status === 'rejected') {
        throw data.reason;
      }

      setSalesOrder(normalizedSalesOrder);
      const resolvedDetails = details.status === 'fulfilled' ? details.value : null;
      setBOMData(data.value, normalizedSalesOrder, normalizedCabinetPosition, resolvedDetails);
      setSearched(true);

      if (details.status === 'rejected') {
        setDetailsError(getApiErrorMessage(details.reason));
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
      setFieldErrors(getApiFieldErrors(err));
    } finally {
      setLoading(false);
    }
  };

  const selectedProducts = React.useMemo(
    () => new Set(bucket.map((item) => item.product_name)),
    [bucket],
  );

  const handleToggleItem = (item, selected) => {
    if (selected) {
      addToBucket({ product_name: item.product_name, quantity: 1 });
    } else {
      removeFromBucket(item.product_name);
    }
  };

  return (
    <div className="max-w-5xl mx-auto">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Request materials</h1>
          <p className="mt-1 text-sm text-muted-foreground">Find your site’s material list, choose what you need, then review your request.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            onClick={() => navigate('/site-requisite-history')}
            className="h-11 flex-1 px-6 sm:flex-none"
          >
            <Clock className="w-5 h-5 mr-2" />
            Past requests
          </Button>
          <Button
            type="button"
            onClick={() => navigate('/site-requisite/review')}
            disabled={bucket.length === 0}
            className="relative h-11 flex-1 px-6 sm:flex-none"
          >
            <ShoppingCart className="w-5 h-5 mr-2" />
            Review &amp; Continue
            {bucket.length > 0 && (
              <span className="absolute -top-2 -right-2 bg-destructive text-destructive-foreground text-xs font-bold font-mono tabular-nums rounded-full w-5 h-5 flex items-center justify-center border-2 border-background">
                {bucket.length}
              </span>
            )}
          </Button>
        </div>
      </div>

      {/* Search Form */}
      <Card className="mb-8 border-border/80 transition-all py-6" padding="px-6 pt-6">
          <form onSubmit={handleFetchBOM} className="flex flex-col sm:flex-row items-end gap-5">
            <div className="flex-1 w-full space-y-2">
              <Label htmlFor="salesOrder">Sales Order</Label>
              <Input
                id="salesOrder"
                name="salesOrder"
                placeholder="Enter Sales Order"
                value={salesOrder}
                onChange={(e) => setSalesOrder(e.target.value)}
                required
              />
              {fieldErrors.sales_order ? <p className="text-xs text-destructive">{fieldErrors.sales_order}</p> : null}
            </div>
            <Button
              type="submit"
              disabled={loading}
              className="w-full sm:w-auto mt-4 sm:mt-0 h-11 sm:h-10 px-6"
            >
              <Search className="w-4 h-4 mr-2" />
              {loading ? "Searching..." : "Search"}
            </Button>
          </form>

          {error && (
            <div className="mt-5 p-3 bg-destructive/10 border border-destructive/20 rounded-md text-sm text-destructive font-medium">
              {error}
            </div>
          )}

          {detailsError && (
            <Card
              className="mt-4 border-warning/30 bg-warning/10 py-6"
              padding="flex flex-wrap items-start gap-3 p-4 text-sm text-warning-foreground"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="flex-1 min-w-48">
                <p className="font-semibold">SO details not available yet</p>
                <p className="mt-1">{detailsError} Fetch the SO details successfully before submitting the site requisite.</p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0"
                disabled={detailsRetrying}
                onClick={handleRetryDetails}
              >
                {detailsRetrying ? 'Retrying…' : 'Retry'}
              </Button>
            </Card>
          )}
      </Card>

      {/* SO Details */}
      {soDetails && (
        <UICard className="mb-6 border-border/80 animate-slideUp">
          <CardHeader className="bg-muted/30 border-b border-border/50 py-3 px-5">
            <CardTitle className="text-sm font-semibold text-muted-foreground">Sales order details</CardTitle>
          </CardHeader>
          <CardContent className="pt-4 pb-4 px-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
              {soDetails.customer_name && (
                <div className="flex items-start gap-2">
                  <Building2 className="w-4 h-4 text-primary/70 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wide">Customer</p>
                    <p className="font-medium text-foreground">{soDetails.customer_name}</p>
                  </div>
                </div>
              )}
              {soDetails.project_name && (
                <div className="flex items-start gap-2">
                  <FolderOpen className="w-4 h-4 text-primary/70 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wide">Project</p>
                    <p className="font-medium text-foreground">{soDetails.project_name}</p>
                  </div>
                </div>
              )}
              {soDetails.client_order_ref && (
                <div className="flex items-start gap-2">
                  <UserCircle2 className="w-4 h-4 text-primary/70 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wide">SO POC</p>
                    <p className="font-medium text-foreground">{soDetails.client_order_ref}</p>
                  </div>
                </div>
              )}
              {soDetails.order_state && (
                <div className="flex items-start gap-2">
                  <BadgeCheck className="w-4 h-4 text-primary/70 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wide">Order Status</p>
                    <p className="font-medium text-foreground">{formatOrderState(soDetails.order_state)}</p>
                  </div>
                </div>
              )}
              {(soDetails.address_line_1 || soDetails.city) && (
                <div className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-primary/70 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wide">Delivery Address</p>
                    <p className="font-medium text-foreground">
                      {[soDetails.address_line_1, soDetails.address_line_2, soDetails.city, soDetails.state, soDetails.pincode]
                        .filter(Boolean).join(', ')}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </UICard>
      )}

      {/* BOM Tree */}
      {bomData.length > 0 && (
        <UICard className="border-border/80 mb-8 animate-slideUp">
          <CardHeader className="bg-muted/30 border-b border-border/50">
            <CardTitle className="text-lg font-semibold tracking-tight">BOM hierarchy</CardTitle>
            <p className="text-xs text-muted-foreground">Select multiple components, then complete their status and description below.</p>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="space-y-2">
              {bomData.map((item, index) => (
                <BOMTreeNode
                  key={`${item.product_name}-${index}`}
                  node={item}
                  selectedProducts={selectedProducts}
                  onToggle={handleToggleItem}
                />
              ))}
            </div>
          </CardContent>
          {bucket.length > 0 && (
            <div className="flex items-center justify-between gap-4 border-t border-border/50 bg-muted/20 px-5 py-4">
              <p className="text-sm font-medium text-muted-foreground">
                <span className="font-mono tabular-nums">{bucket.length}</span> component{bucket.length === 1 ? '' : 's'} selected
              </p>
              <Button type="button" className="h-11 sm:h-9" onClick={() => navigate('/site-requisite/review')}>
                Continue
              </Button>
            </div>
          )}
        </UICard>
      )}

      {searched && bomData.length === 0 && !loading && !error ? (
        <Card className="py-6" padding="px-6 py-10 text-center">
          <FolderOpen className="mx-auto h-10 w-10 text-muted-foreground" />
          <p className="mt-3 font-semibold text-foreground">No materials found</p>
          <p className="mt-1 text-sm text-muted-foreground">Check the sales order number and try again.</p>
        </Card>
      ) : null}

    </div>
  );
};

export default SiteRequisitePage;
