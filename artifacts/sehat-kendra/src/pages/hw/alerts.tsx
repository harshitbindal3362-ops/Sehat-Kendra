import React, { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { useListAlerts, useUpdateAlert, getListAlertsQueryKey } from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { AlertTriangle, Info, Bell, CheckCircle2, Clock } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { useToast } from '@/hooks/use-toast';
import type { Alert, AlertStatus } from '@workspace/api-client-react.schemas';

export default function HWAlerts() {
  const { user, t, language } = useAuth();
  const facilityId = user?.facilityId;
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [filter, setFilter] = useState<'all' | 'open'>('open');

  const { data: alerts, isLoading } = useListAlerts(
    { facilityId: facilityId || undefined, status: filter === 'open' ? 'open' : undefined },
    { query: { enabled: user?.role === 'district_admin' ? true : !!facilityId } }
  );

  const updateAlertMutation = useUpdateAlert({
    mutation: {
      onMutate: async (variables) => {
        const queryKey = getListAlertsQueryKey({ facilityId: facilityId || undefined, status: filter === 'open' ? 'open' : undefined });
        await queryClient.cancelQueries({ queryKey });
        const previous = queryClient.getQueryData(queryKey);
        
        queryClient.setQueryData(queryKey, (old: any) => {
          if (!old) return old;
          if (filter === 'open' && variables.data.status === 'resolved') {
             return old.filter((a: Alert) => a.id !== variables.alertId);
          }
          return old.map((alert: Alert) => 
            alert.id === variables.alertId ? { ...alert, status: variables.data.status } : alert
          );
        });
        
        return { previous };
      },
      onError: (err, variables, context) => {
        const queryKey = getListAlertsQueryKey({ facilityId: facilityId || undefined, status: filter === 'open' ? 'open' : undefined });
        queryClient.setQueryData(queryKey, context?.previous);
        toast({ title: 'Error', description: 'Failed to update alert', variant: 'destructive' });
      },
      onSettled: () => {
        // Optimistic updates remain
      }
    }
  });

  const handleStatusChange = (alertId: number, currentStatus: AlertStatus) => {
    let nextStatus: AlertStatus = 'acknowledged';
    if (currentStatus === 'open') nextStatus = 'acknowledged';
    if (currentStatus === 'acknowledged') nextStatus = 'resolved';
    
    updateAlertMutation.mutate({ alertId, data: { status: nextStatus } });
  };

  if (isLoading) {
    return (
      <div className="space-y-4 max-w-3xl mx-auto">
        <Skeleton className="h-10 w-48 mb-6" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">{t('Alerts')}</h1>
          <p className="text-muted-foreground">{user?.role === 'district_admin' ? 'District-wide actionable intelligence' : 'Actionable intelligence for your facility'}</p>
        </div>
        <div className="flex bg-muted p-1 rounded-lg w-fit">
          <button 
            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${filter === 'open' ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
            onClick={() => setFilter('open')}
          >
            Action Required
          </button>
          <button 
            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${filter === 'all' ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
            onClick={() => setFilter('all')}
          >
            All Alerts
          </button>
        </div>
      </div>

      {!alerts || alerts.length === 0 ? (
        <Card className="border-dashed bg-card/50">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <CheckCircle2 className="w-16 h-16 text-emerald-500 mb-4 opacity-80" />
            <h3 className="text-xl font-bold mb-2">All clear!</h3>
            <p className="text-muted-foreground">There are no {filter === 'open' ? 'open' : ''} alerts at this time.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {alerts.map(alert => (
            <AlertCard 
              key={alert.id} 
              alert={alert} 
              language={language as 'en' | 'hi'}
              onUpdate={() => handleStatusChange(alert.id, alert.status)}
              isUpdating={updateAlertMutation.isPending}
              showFacility={user?.role === 'district_admin'}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function AlertCard({ alert, language, onUpdate, isUpdating, showFacility }: { alert: Alert, language: 'en' | 'hi', onUpdate: () => void, isUpdating: boolean, showFacility: boolean }) {
  const isCritical = alert.severity === 'critical';
  const isWarning = alert.severity === 'warning';
  
  const icon = isCritical ? <AlertTriangle className="w-6 h-6 text-destructive" /> : 
               isWarning ? <Bell className="w-6 h-6 text-amber-500" /> : 
               <Info className="w-6 h-6 text-blue-500" />;
               
  const borderClass = isCritical ? 'border-destructive/50' : 
                      isWarning ? 'border-amber-500/50' : 
                      'border-blue-500/50';

  const message = language === 'hi' ? alert.messageHi : alert.messageEn;

  return (
    <Card className={`overflow-hidden transition-all ${borderClass} ${alert.status === 'resolved' ? 'opacity-60 grayscale bg-muted/50' : ''}`}>
      <div className="flex flex-col sm:flex-row">
        <div className={`p-4 flex items-start sm:w-3/4 gap-4`}>
          <div className={`mt-1 p-2 rounded-full flex-shrink-0 ${isCritical ? 'bg-destructive/10' : isWarning ? 'bg-amber-500/10' : 'bg-blue-500/10'}`}>
            {icon}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              {showFacility && (
                <Badge variant="secondary" className="text-[10px] uppercase font-semibold bg-muted">
                  {alert.facilityName}
                </Badge>
              )}
              <Badge variant="outline" className={`uppercase text-[10px] tracking-wider font-bold ${isCritical ? 'text-destructive border-destructive/20' : isWarning ? 'text-amber-600 border-amber-200' : 'text-blue-600 border-blue-200'}`}>
                {alert.type.replace('_', ' ')}
              </Badge>
              <span className="text-xs text-muted-foreground flex items-center">
                <Clock className="w-3 h-3 mr-1" />
                {formatDistanceToNow(new Date(alert.createdAt), { addSuffix: true })}
              </span>
            </div>
            <p className="font-medium text-[15px] leading-snug mt-1">{message}</p>
          </div>
        </div>
        <div className="bg-muted/30 border-t sm:border-t-0 sm:border-l border-border p-4 sm:w-1/4 flex items-center justify-center sm:justify-end">
          {alert.status === 'open' ? (
            <Button variant="outline" className="w-full bg-background" onClick={onUpdate} disabled={isUpdating}>
              Acknowledge
            </Button>
          ) : alert.status === 'acknowledged' ? (
            <Button className="w-full" onClick={onUpdate} disabled={isUpdating}>
              Mark Resolved
            </Button>
          ) : (
            <div className="flex items-center text-emerald-600 text-sm font-bold">
              <CheckCircle2 className="w-4 h-4 mr-2" />
              Resolved
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
