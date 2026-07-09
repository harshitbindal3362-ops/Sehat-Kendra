import React, { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { useGetFootfall, useIncrementFootfall, useLockFootfall, getGetFootfallQueryKey, useGetFootfallTrend } from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Users, Activity, Baby, Lock, Plus, LockOpen, TrendingUp } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Skeleton } from '@/components/ui/skeleton';
import { LineChart, Line, XAxis, YAxis, Tooltip as RechartsTooltip, ResponsiveContainer } from 'recharts';

export default function HWFootfall() {
  const { user, t } = useAuth();
  const facilityId = user?.facilityId;
  const today = format(new Date(), 'yyyy-MM-dd');
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: footfall, isLoading } = useGetFootfall({ facilityId: facilityId as number, date: today }, {
    query: { enabled: !!facilityId }
  });

  const { data: trend, isLoading: isTrendLoading } = useGetFootfallTrend({ facilityId: facilityId as number, days: 7 }, {
    query: { enabled: !!facilityId }
  });

  const incrementMutation = useIncrementFootfall({
    mutation: {
      onMutate: async (variables) => {
        // Optimistic update
        await queryClient.cancelQueries({ queryKey: getGetFootfallQueryKey({ facilityId: facilityId as number, date: today }) });
        const previous = queryClient.getQueryData(getGetFootfallQueryKey({ facilityId: facilityId as number, date: today }));
        
        queryClient.setQueryData(getGetFootfallQueryKey({ facilityId: facilityId as number, date: today }), (old: any) => {
          if (!old) return old;
          return {
            ...old,
            departmentCounts: {
              ...old.departmentCounts,
              [variables.data.department]: old.departmentCounts[variables.data.department] + 1
            }
          };
        });
        
        return { previous };
      },
      onError: (err, variables, context) => {
        queryClient.setQueryData(getGetFootfallQueryKey({ facilityId: facilityId as number, date: today }), context?.previous);
        toast({ title: 'Error', description: 'Failed to record patient', variant: 'destructive' });
      },
      onSettled: () => {
        queryClient.invalidateQueries({ queryKey: getGetFootfallQueryKey({ facilityId: facilityId as number, date: today }) });
      }
    }
  });

  const lockMutation = useLockFootfall({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetFootfallQueryKey({ facilityId: facilityId as number, date: today }) });
        toast({ title: 'Saved', description: 'Tally locked for the day' });
      }
    }
  });

  const handleIncrement = (department: 'opd' | 'emergency' | 'maternity') => {
    if (footfall?.locked) return;
    incrementMutation.mutate({ data: { department, date: today } });
    
    // Satisfying tap feedback - vibrate if available
    if (navigator.vibrate) {
      navigator.vibrate(50);
    }
  };

  const handleLock = () => {
    lockMutation.mutate({ data: { date: today } });
  };

  if (isLoading || !footfall) {
    return (
      <div className="space-y-6 max-w-2xl mx-auto">
        <Skeleton className="h-10 w-48 mb-6" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  const isLocked = footfall.locked;

  return (
    <div className="space-y-6 max-w-2xl mx-auto pb-24">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground mb-1">{t('Footfall')}</h1>
          <p className="text-muted-foreground">{t('Today')}: {format(new Date(), 'MMM do, yyyy')}</p>
        </div>
        {isLocked ? (
          <div className="flex items-center text-amber-600 bg-amber-500/10 px-3 py-1.5 rounded-full text-sm font-medium">
            <Lock className="w-4 h-4 mr-2" />
            Locked
          </div>
        ) : (
          <div className="flex items-center text-primary bg-primary/10 px-3 py-1.5 rounded-full text-sm font-medium">
            <LockOpen className="w-4 h-4 mr-2" />
            Active
          </div>
        )}
      </div>

      <div className="space-y-4">
        <TallyCard 
          title="OPD" 
          count={footfall.departmentCounts.opd} 
          icon={<Users className="w-8 h-8 text-blue-500" />}
          colorClass="bg-blue-500"
          isLocked={isLocked}
          onIncrement={() => handleIncrement('opd')}
        />
        
        <TallyCard 
          title="Emergency" 
          count={footfall.departmentCounts.emergency} 
          icon={<Activity className="w-8 h-8 text-destructive" />}
          colorClass="bg-destructive"
          isLocked={isLocked}
          onIncrement={() => handleIncrement('emergency')}
        />
        
        <TallyCard 
          title="Maternity" 
          count={footfall.departmentCounts.maternity} 
          icon={<Baby className="w-8 h-8 text-purple-500" />}
          colorClass="bg-purple-500"
          isLocked={isLocked}
          onIncrement={() => handleIncrement('maternity')}
        />
      </div>

      {!isLocked && (
        <div className="mt-8 flex justify-center">
          <Button 
            variant="outline" 
            size="lg" 
            className="w-full sm:w-auto h-14 px-8 border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100 hover:text-amber-900"
            onClick={handleLock}
            disabled={lockMutation.isPending}
          >
            <Lock className="w-5 h-5 mr-2" />
            Lock Tally for Today
          </Button>
        </div>
      )}

      {!isTrendLoading && trend && trend.length > 0 && (
        <Card className="mt-8 border-none shadow-md bg-card/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg flex items-center">
              <TrendingUp className="w-5 h-5 mr-2 text-primary" />
              7-Day Trend
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-48 w-full mt-4">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trend} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                  <XAxis dataKey="date" tickFormatter={(v) => format(parseISO(v), 'MMM d')} fontSize={12} stroke="hsl(var(--muted-foreground))" />
                  <YAxis fontSize={12} stroke="hsl(var(--muted-foreground))" />
                  <RechartsTooltip 
                    contentStyle={{ borderRadius: '8px', border: '1px solid hsl(var(--border))', background: 'hsl(var(--card))' }}
                    labelFormatter={(l) => format(parseISO(l as string), 'MMM do')}
                  />
                  <Line type="monotone" dataKey="total" stroke="hsl(var(--primary))" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function TallyCard({ title, count, icon, colorClass, isLocked, onIncrement }: { title: string, count: number, icon: React.ReactNode, colorClass: string, isLocked: boolean, onIncrement: () => void }) {
  return (
    <Card className={`overflow-hidden border-l-4 transition-all ${isLocked ? 'opacity-80' : 'hover:shadow-md'} border-l-transparent`} style={{ borderLeftColor: `var(--${colorClass.replace('bg-', '')})` }}>
      <div className="flex items-center p-2">
        <div className="p-4 flex-shrink-0">
          {icon}
        </div>
        <div className="flex-1 py-4">
          <h3 className="text-xl font-bold text-foreground">{title}</h3>
          <p className="text-muted-foreground text-sm">Total patients today</p>
        </div>
        <div className="p-4 flex items-center gap-6">
          <div className="text-5xl font-bold font-mono tracking-tighter w-20 text-right">{count}</div>
          <button 
            onClick={onIncrement}
            disabled={isLocked}
            className={`w-16 h-16 rounded-2xl flex items-center justify-center transition-transform active:scale-95 ${isLocked ? 'bg-muted text-muted-foreground cursor-not-allowed' : `${colorClass} text-white shadow-lg`}`}
          >
            <Plus className="w-8 h-8" />
          </button>
        </div>
      </div>
    </Card>
  );
}
