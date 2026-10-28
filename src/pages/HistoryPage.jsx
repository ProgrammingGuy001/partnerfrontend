import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Search,
  ChevronDown,
  ChevronRight,
  Calendar,
  User,
  Package,
  CheckCircle,
  Clock,
  Loader,
  FileText,
  Filter,
  AlertCircle,
  Download,
  RefreshCw,
} from 'lucide-react';
import { useBOMHistory} from '@hooks/useQueryHooks';
import { bomAPI } from '@/api/bomApi';
import { Card as UICard } from '@components/ui/card';
import Card from '@components/common/Card';
import Button from '@components/common/Button';
import { Input } from '@components/ui/input';
import { Badge } from '@components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@components/ui/table';
import { useToast } from '@hooks/useToast';
import StatusBadge from '../components/common/StatusBadge';
import { getApiErrorMessage } from '../api/apiErrors';

const HistoryPage = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const [expandedItems, setExpandedItems] = useState(new Set());
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [downloadingId, setDownloadingId] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);
  const [historyLimit, setHistoryLimit] = useState(100);

  const handleDownload = async (id, salesOrder) => {
    setDownloadingId(id);
    try {
      await bomAPI.downloadRepairOrder(id, salesOrder);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    } finally {
      setDownloadingId(null);
    }
  };

  const { data: history = [], isLoading: loading, isFetching, error, refetch } = useBOMHistory(historyLimit, 0);

  const runAction = async (id, action, successMessage) => {
    setUpdatingId(id);
    try {
      await action();
      await refetch();
      toast.success(successMessage);
    } catch (actionError) {
      toast.error(getApiErrorMessage(actionError));
    } finally {
      setUpdatingId(null);
    }
  };

  const toggleExpand = (id) => {
    const newExpanded = new Set(expandedItems);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedItems(newExpanded);
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatDateOnly = (dateString) => {
    if (!dateString) return 'N/A';

    if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
      const [year, month, day] = dateString.split('-').map(Number);
      return new Date(year, month - 1, day).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
    }

    return formatDate(dateString);
  };

  const getRepairOrderName = (item) =>
    item.odoo_repair_order_name || item.repair_reference || item.sales_order;

  const filteredHistory = history.filter(item => {
    const repairOrderName = getRepairOrderName(item);
    const matchesSearch = repairOrderName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.sales_order?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.sr_poc?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="max-w-7xl mx-auto pb-10">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8 border-b border-border pb-6">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate('/site-requisite')}
          className="h-10 w-10 shrink-0"
          aria-label="Back to request materials"
        >
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Site requisite history
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            View and manage all submitted requisites
          </p>
        </div>
      </div>

      {/* Filters */}
      <Card className="mb-8 border-border/80 py-6" padding="px-6 pt-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Search by repair order, sales order or POC..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>

            <div className="relative">
              <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="flex h-10 w-full appearance-none rounded-md border border-input bg-background pl-10 pr-8 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="all">All Status</option>
                <option value="pending">Pending</option>
                <option value="completed">Completed</option>
              </select>
              <div className="absolute right-3 top-1/2 transform -translate-y-1/2 pointer-events-none">
                <ChevronDown className="w-4 h-4 text-muted-foreground" />
              </div>
            </div>
          </div>
      </Card>

      {/* Loading State */}
      {loading ? (
        <Card
          className="border-dashed border-2 bg-transparent shadow-none py-6"
          padding="flex flex-col items-center justify-center p-16 text-center"
        >
          <Loader className="w-10 h-10 text-primary mx-auto mb-4 animate-spin" />
          <p className="text-muted-foreground font-medium">Loading history...</p>
        </Card>
      ) : error && history.length === 0 ? (
        <Card
          className="border-border/80 border-destructive/20 bg-destructive/5 py-6"
          padding="flex flex-col items-center justify-center p-12 text-center"
        >
          <div className="h-16 w-16 rounded-full bg-destructive/10 flex items-center justify-center mb-4">
            <AlertCircle className="w-8 h-8 text-destructive" />
          </div>
          <p className="text-foreground font-medium mb-1">Could not load history</p>
          <p className="text-sm text-destructive mb-6">{getApiErrorMessage(error)}</p>
          <Button onClick={() => refetch()} variant="outline" className="h-11 sm:h-9">
            Try Again
          </Button>
        </Card>
      ) : filteredHistory.length === 0 ? (
        <Card
          className="border-dashed border-2 bg-transparent shadow-none py-6"
          padding="flex flex-col items-center justify-center p-16 text-center"
        >
            <div className="h-24 w-24 rounded-full bg-secondary flex items-center justify-center mb-6">
              <FileText className="w-12 h-12 text-muted-foreground" />
            </div>
            <h2 className="text-lg font-semibold tracking-tight text-foreground mb-2">
              {searchTerm || statusFilter !== 'all' ? 'No results found' : 'No history available'}
            </h2>
            <p className="text-muted-foreground mb-8">
              {searchTerm || statusFilter !== 'all'
                ? 'Try adjusting your search or filters'
                : 'Start by creating your first site requisite'
              }
            </p>
            {!searchTerm && statusFilter === 'all' && (
              <Button onClick={() => navigate('/site-requisite')} size="lg" className="h-11 sm:h-10">
                Create Requisite
              </Button>
            )}
        </Card>
      ) : (
        <>
          {error ? <Card className="mb-4 border-warning/30 bg-warning/10 py-6" padding="p-4"><p role="alert" className="text-sm text-warning">Showing saved history. {getApiErrorMessage(error)}</p></Card> : null}
          {/* Results Count */}
          <div className="mb-4 text-sm font-medium text-muted-foreground">
            Showing <span className="font-mono tabular-nums text-foreground">{filteredHistory.length}</span> of <span className="font-mono tabular-nums">{history.length}</span> requisite{history.length !== 1 ? 's' : ''}
          </div>

          {/* History List */}
          <div className="space-y-4">
            {filteredHistory.map((item) => {
              const repairOrderName = getRepairOrderName(item);
              return (
              <UICard key={item.id} className="border-border/80 overflow-hidden transition-all">
                {/* Header */}
                <div
                  className="p-5 cursor-pointer hover:bg-muted/30 transition-colors"
                  onClick={() => toggleExpand(item.id)}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3 flex-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 mt-1 shrink-0 p-0 text-muted-foreground hover:bg-secondary"
                        aria-label={`${expandedItems.has(item.id) ? 'Collapse' : 'Expand'} ${repairOrderName}`}
                      >
                        {expandedItems.has(item.id) ? (
                          <ChevronDown className="w-4 h-4" />
                        ) : (
                          <ChevronRight className="w-4 h-4" />
                        )}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-0.5 shrink-0 h-8 gap-1.5 text-xs"
                        disabled={downloadingId === item.id}
                        onClick={(e) => { e.stopPropagation(); handleDownload(item.id, item.sales_order); }}
                      >
                        {downloadingId === item.id ? (
                          <Loader className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Download className="w-3.5 h-3.5" />
                        )}
                        Repair Order
                      </Button>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 mb-3">
                          <div className="min-w-0">
                            <h3 className="text-lg font-semibold font-mono tabular-nums text-foreground truncate">
                              {repairOrderName}
                            </h3>
                            {repairOrderName !== item.sales_order && (
                              <p className="text-xs font-medium text-muted-foreground">SO: <span className="font-mono tabular-nums">{item.sales_order}</span></p>
                            )}
                          </div>
                          {item.status === 'completed' ? (
                            <StatusBadge tone="success">
                              <CheckCircle className="w-3 h-3" />
                              Completed
                            </StatusBadge>
                          ) : (
                            <StatusBadge tone="warning">
                              <Clock className="w-3 h-3 text-warning" />
                              Pending
                            </StatusBadge>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-y-2 gap-x-4 text-sm">
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <Calendar className="w-4 h-4 text-primary/70 shrink-0" />
                            <span className="truncate">Created: {formatDate(item.created_date)}</span>
                          </div>
                          {item.sr_poc && (
                            <div className="flex items-center gap-2 text-muted-foreground">
                              <User className="w-4 h-4 text-primary/70 shrink-0" />
                              <span className="truncate">POC: {item.sr_poc}</span>
                            </div>
                          )}
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <Package className="w-4 h-4 text-primary/70 shrink-0" />
                            <span className="truncate"><span className="font-mono tabular-nums">{item.site_requisites.length}</span> item{item.site_requisites.length !== 1 ? 's' : ''}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Expanded Content */}
                {expandedItems.has(item.id) && (
                  <div className="border-t border-border/50 bg-secondary/20 p-5 mt-1 animate-slideUp">
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 mb-5 text-sm">
                      <div className="rounded-md border border-border bg-background px-3 py-2">
                        <p className="text-muted-foreground text-xs uppercase tracking-wide">Customer</p>
                        <p className="font-medium text-foreground">{item.customer_name || 'N/A'}</p>
                      </div>
                      <div className="rounded-md border border-border bg-background px-3 py-2">
                        <p className="text-muted-foreground text-xs uppercase tracking-wide">Project Name</p>
                        <p className="font-medium text-foreground">{item.project_name || 'N/A'}</p>
                      </div>
                      <div className="rounded-md border border-border bg-background px-3 py-2">
                        <p className="text-muted-foreground text-xs uppercase tracking-wide">SO POC</p>
                        <p className="font-medium text-foreground">{item.so_poc || 'N/A'}</p>
                      </div>
                      <div className="rounded-md border border-border bg-background px-3 py-2">
                        <p className="text-muted-foreground text-xs uppercase tracking-wide">Repair Order</p>
                        <p className="font-medium font-mono tabular-nums text-foreground">{repairOrderName || 'N/A'}</p>
                      </div>
                      <div className="rounded-md border border-border bg-background px-3 py-2">
                        <p className="text-muted-foreground text-xs uppercase tracking-wide">Expected Delivery</p>
                        <p className="font-medium text-foreground">{formatDateOnly(item.expected_delivery)}</p>
                      </div>
                      <div className="rounded-md border border-border bg-background px-3 py-2">
                        <p className="text-muted-foreground text-xs uppercase tracking-wide">DO Number</p>
                        <p className="font-medium font-mono tabular-nums text-foreground">{item.do_number || 'N/A'}</p>
                      </div>
                      <div className="rounded-md border border-border bg-background px-3 py-2 md:col-span-2 xl:col-span-1">
                        <p className="text-muted-foreground text-xs uppercase tracking-wide">Sale Order Status</p>
                        <p className="font-medium text-foreground">{item.so_status || 'N/A'}</p>
                      </div>
                      <div className="rounded-md border border-border bg-background px-3 py-2 md:col-span-2 xl:col-span-2">
                        <p className="text-muted-foreground text-xs uppercase tracking-wide">Delivery Address</p>
                        <p className="font-medium text-foreground">{item.delivery_address || 'N/A'}</p>
                      </div>
                    </div>

                    <div className="mb-5 flex flex-wrap items-center gap-2 rounded-md border border-border bg-background p-3">
                      <div className="mr-auto min-w-0">
                        <p className="text-xs uppercase tracking-wide text-muted-foreground">Odoo sync</p>
                        <p className={`text-sm font-semibold ${item.odoo_sync_status === 'failed' ? 'text-destructive' : 'text-foreground'}`}>
                          {item.odoo_sync_status}
                        </p>
                        {item.odoo_sync_error && <p className="mt-1 text-xs text-destructive">{item.odoo_sync_error}</p>}
                      </div>
                      {item.odoo_sync_status === 'failed' && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={updatingId === item.id}
                          onClick={() => runAction(item.id, () => bomAPI.retrySync(item.id), 'Odoo sync retried')}
                        >
                          <RefreshCw className={`h-4 w-4 ${updatingId === item.id ? 'animate-spin' : ''}`} />
                          Retry sync
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={updatingId === item.id}
                        onClick={() => runAction(
                          item.id,
                          () => bomAPI.updateStatus(item.id, item.status === 'completed' ? 'pending' : 'completed'),
                          item.status === 'completed' ? 'Requisite reopened' : 'Requisite completed',
                        )}
                      >
                        {item.status === 'completed' ? 'Reopen' : 'Mark completed'}
                      </Button>
                    </div>

                    <h4 className="font-semibold text-foreground mb-4 text-sm tracking-tight flex items-center gap-2">
                      <FileText className="w-4 h-4 text-muted-foreground" />
                      Requisite items
                    </h4>
                    <div className="overflow-x-auto rounded-md border border-border bg-card">
                      <Table>
                        <TableHeader className="bg-muted/50">
                          <TableRow>
                            <TableHead className="w-12 text-right">#</TableHead>
                            <TableHead>Product Name</TableHead>
                            <TableHead className="text-right">Quantity</TableHead>
                            <TableHead>Component Status</TableHead>
                            <TableHead>Department</TableHead>
                            <TableHead>Issue Description</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {item.site_requisites.map((req, index) => (
                            <TableRow key={req.id}>
                              <TableCell className="text-right font-mono tabular-nums text-muted-foreground">{index + 1}</TableCell>
                              <TableCell className="font-medium">{req.product_name}</TableCell>
                              <TableCell className="text-right font-mono tabular-nums">{req.quantity}</TableCell>
                              <TableCell>
                                {req.component_status || <span className="text-muted-foreground/60 italic text-sm">N/A</span>}
                              </TableCell>
                              <TableCell>
                                {req.responsible_department
                                  ? <Badge variant="outline" className="capitalize">{req.responsible_department}</Badge>
                                  : <span className="text-muted-foreground/60 italic text-sm">—</span>}
                              </TableCell>
                              <TableCell>
                                {req.issue_description || <span className="text-muted-foreground/60 italic text-sm">N/A</span>}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>

                    {item.closed_date && (
                      <div className="mt-4 flex items-center gap-2 text-xs font-medium text-muted-foreground bg-background border border-border rounded-md px-3 py-2 w-fit">
                        <CheckCircle className="w-3.5 h-3.5 text-success" />
                        Closed on: {formatDate(item.closed_date)}
                      </div>
                    )}
                  </div>
                )}
              </UICard>
              );
            })}
          </div>
          {history.length === historyLimit && (
            <div className="mt-6 flex justify-center">
              <Button variant="outline" className="h-11 w-full sm:h-9 sm:w-auto" disabled={isFetching} onClick={() => setHistoryLimit((current) => current + 100)}>
                {isFetching ? 'Loading…' : 'Load 100 more'}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default HistoryPage;
