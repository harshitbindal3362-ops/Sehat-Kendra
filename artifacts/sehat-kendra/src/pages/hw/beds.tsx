import React, { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { useListWards, useUpdateBed, getListWardsQueryKey } from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { BedIcon, AlertCircle, Droplets, User, CheckCircle2 } from 'lucide-react';
import type { Bed, BedStatus } from '@workspace/api-client-react.schemas';
import { useToast } from '@/hooks/use-toast';

export default function HWBeds() {
  const { user, t } = useAuth();
  const facilityId = user?.facilityId;
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: wards, isLoading } = useListWards(facilityId as number, {
    query: { enabled: !!facilityId }
  });

  const updateBedMutation = useUpdateBed({
    mutation: {
      onMutate: async (variables) => {
        await queryClient.cancelQueries({ queryKey: getListWardsQueryKey(facilityId as number) });
        const previous = queryClient.getQueryData(getListWardsQueryKey(facilityId as number));
        
        queryClient.setQueryData(getListWardsQueryKey(facilityId as number), (old: any) => {
          if (!old) return old;
          return old.map((ward: any) => ({
            ...ward,
            beds: ward.beds.map((bed: Bed) => 
              bed.id === variables.bedId ? { ...bed, status: variables.data.status } : bed
            )
          }));
        });
        
        return { previous };
      },
      onError: (err, variables, context) => {
        queryClient.setQueryData(getListWardsQueryKey(facilityId as number), context?.previous);
        toast({ title: 'Error', description: 'Failed to update bed status', variant: 'destructive' });
      },
      onSettled: () => {
        // We let the optimistic update stay, but could invalidate to be safe
      }
    }
  });

  const cycleBedStatus = (bedId: number, currentStatus: BedStatus) => {
    if (navigator.vibrate) navigator.vibrate(20);
    
    const statusCycle: Record<BedStatus, BedStatus> = {
      'vacant': 'occupied',
      'occupied': 'cleaning',
      'cleaning': 'reserved',
      'reserved': 'vacant'
    };
    
    const nextStatus = statusCycle[currentStatus];
    updateBedMutation.mutate({ bedId, data: { status: nextStatus } });
  };

  if (isLoading || !wards) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48 mb-6" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-12">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold text-foreground mb-2">{t('Beds')}</h1>
        <p className="text-muted-foreground">Tap a bed to cycle its status: Vacant → Occupied → Cleaning → Reserved</p>
      </div>

      <div className="flex gap-4 flex-wrap bg-card p-4 rounded-lg border border-border shadow-sm">
        <StatusLegend status="vacant" label="Vacant" />
        <StatusLegend status="occupied" label="Occupied" />
        <StatusLegend status="cleaning" label="Cleaning" />
        <StatusLegend status="reserved" label="Reserved" />
      </div>

      {wards.map(ward => (
        <div key={ward.id} className="space-y-4">
          <h2 className="text-xl font-bold border-b border-border pb-2 flex items-center justify-between">
            {ward.name}
            <Badge variant="outline" className="font-mono text-sm">
              {ward.beds.filter(b => b.status === 'vacant').length}/{ward.beds.length} free
            </Badge>
          </h2>
          
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {ward.beds.map(bed => (
              <BedChip 
                key={bed.id} 
                bed={bed} 
                onClick={() => cycleBedStatus(bed.id, bed.status)} 
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function StatusLegend({ status, label }: { status: BedStatus, label: string }) {
  const styles = getBedStyles(status);
  return (
    <div className="flex items-center text-sm font-medium">
      <div className={`w-4 h-4 rounded-sm mr-2 ${styles.bg} ${styles.border} border`} />
      {label}
    </div>
  );
}

function getBedStyles(status: BedStatus) {
  switch (status) {
    case 'vacant': return { bg: 'bg-emerald-50 dark:bg-emerald-950/30', border: 'border-emerald-200 dark:border-emerald-800', text: 'text-emerald-700 dark:text-emerald-400', icon: <CheckCircle2 className="w-5 h-5" /> };
    case 'occupied': return { bg: 'bg-rose-50 dark:bg-rose-950/30', border: 'border-rose-200 dark:border-rose-800', text: 'text-rose-700 dark:text-rose-400', icon: <User className="w-5 h-5" /> };
    case 'cleaning': return { bg: 'bg-amber-50 dark:bg-amber-950/30', border: 'border-amber-200 dark:border-amber-800', text: 'text-amber-700 dark:text-amber-400', icon: <Droplets className="w-5 h-5" /> };
    case 'reserved': return { bg: 'bg-blue-50 dark:bg-blue-950/30', border: 'border-blue-200 dark:border-blue-800', text: 'text-blue-700 dark:text-blue-400', icon: <AlertCircle className="w-5 h-5" /> };
  }
}

function BedChip({ bed, onClick }: { bed: Bed, onClick: () => void }) {
  const styles = getBedStyles(bed.status);
  
  return (
    <button 
      onClick={onClick}
      className={`relative overflow-hidden flex flex-col p-3 rounded-xl border-2 transition-all hover:scale-[1.02] active:scale-95 text-left h-24 ${styles.bg} ${styles.border} ${styles.text}`}
    >
      <div className="flex justify-between items-start w-full">
        <span className="font-bold text-lg">{bed.label}</span>
        {styles.icon}
      </div>
      <div className="mt-auto text-xs font-semibold uppercase tracking-wider opacity-80">
        {bed.status}
      </div>
    </button>
  );
}
