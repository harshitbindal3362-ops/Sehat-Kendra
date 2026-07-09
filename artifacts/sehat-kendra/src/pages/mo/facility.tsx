import React from 'react';
import { useAuth } from '@/lib/auth-context';
import { useGetFacilityOverview, useListFacilityStock, useListWards, useListDiagnostics, useUpdateDiagnostic, getListDiagnosticsQueryKey } from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Package, BedIcon, Activity, TestTube, ArrowRight, AlertTriangle, TrendingDown } from 'lucide-react';
import type { DiagnosticTestStatus } from '@workspace/api-client-react.schemas';
import { Link } from 'wouter';

export default function MOFacility() {
  const { user, t } = useAuth();
  const facilityId = user?.facilityId;
  const queryClient = useQueryClient();

  const { data: overview, isLoading: isOverviewLoading } = useGetFacilityOverview(facilityId as number, { query: { enabled: !!facilityId } });
  const { data: stock, isLoading: isStockLoading } = useListFacilityStock(facilityId as number, { query: { enabled: !!facilityId } });
  const { data: wards, isLoading: isWardsLoading } = useListWards(facilityId as number, { query: { enabled: !!facilityId } });
  const { data: diagnostics, isLoading: isDiagnosticsLoading } = useListDiagnostics(facilityId as number, { query: { enabled: !!facilityId } });

  const updateDiagnosticMutation = useUpdateDiagnostic({
    mutation: {
      onMutate: async (variables) => {
        await queryClient.cancelQueries({ queryKey: getListDiagnosticsQueryKey(facilityId as number) });
        const previous = queryClient.getQueryData(getListDiagnosticsQueryKey(facilityId as number));
        
        queryClient.setQueryData(getListDiagnosticsQueryKey(facilityId as number), (old: any) => {
          if (!old) return old;
          return old.map((d: any) => d.id === variables.diagnosticId ? { ...d, status: variables.data.status } : d);
        });
        
        return { previous };
      },
      onError: (err, variables, context) => {
        queryClient.setQueryData(getListDiagnosticsQueryKey(facilityId as number), context?.previous);
      }
    }
  });

  if (isOverviewLoading || isStockLoading || isWardsLoading || isDiagnosticsLoading || !overview || !stock || !wards || !diagnostics) {
    return (
      <div className="space-y-6 max-w-5xl mx-auto">
        <Skeleton className="h-10 w-48 mb-6" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  // Derived metrics
  const stockoutCount = stock.filter(s => s.status === 'stockout').length;
  const atRiskCount = stock.filter(s => s.status === 'at_risk').length;
  const occupiedBeds = overview.bedsTotal - overview.bedsFree;
  const bedOccupancyRate = overview.bedsTotal > 0 ? Math.round((occupiedBeds / overview.bedsTotal) * 100) : 0;
  const offlineDiagnostics = diagnostics.filter(d => d.status !== 'available').length;

  const cycleDiagnosticStatus = (id: number, currentStatus: DiagnosticTestStatus) => {
    const cycle: Record<DiagnosticTestStatus, DiagnosticTestStatus> = {
      'available': 'unavailable',
      'unavailable': 'awaiting_technician',
      'awaiting_technician': 'available'
    };
    updateDiagnosticMutation.mutate({ diagnosticId: id, data: { status: cycle[currentStatus] } });
  };

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-12">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold text-foreground mb-2">{t('Facility')} Detail</h1>
        <p className="text-muted-foreground">Comprehensive view of operational capacity.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* STOCK SUMMARY */}
        <Card className="border-none shadow-md bg-card/50 overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-border flex justify-between items-center bg-muted/30">
            <h3 className="font-bold text-lg flex items-center">
              <Package className="w-5 h-5 mr-2 text-primary" /> Stock Status
            </h3>
          </div>
          <CardContent className="p-6 flex-grow flex flex-col justify-center">
            <div className="flex gap-4 justify-around text-center mb-8">
              <div>
                <div className="text-4xl font-bold font-mono text-destructive">{stockoutCount}</div>
                <div className="text-xs uppercase tracking-wider text-muted-foreground mt-1 font-semibold">Stockouts</div>
              </div>
              <div>
                <div className="text-4xl font-bold font-mono text-amber-600">{atRiskCount}</div>
                <div className="text-xs uppercase tracking-wider text-muted-foreground mt-1 font-semibold">At Risk</div>
              </div>
              <div>
                <div className="text-4xl font-bold font-mono text-emerald-600">{stock.length - stockoutCount - atRiskCount}</div>
                <div className="text-xs uppercase tracking-wider text-muted-foreground mt-1 font-semibold">Healthy</div>
              </div>
            </div>
            
            {stockoutCount > 0 && (
              <div className="space-y-2 mt-auto">
                <div className="text-sm font-semibold text-destructive flex items-center mb-2">
                  <TrendingDown className="w-4 h-4 mr-1" /> Current Stockouts
                </div>
                {stock.filter(s => s.status === 'stockout').slice(0, 3).map(item => (
                  <div key={item.id} className="text-sm flex justify-between bg-destructive/5 p-2 rounded border border-destructive/10">
                    <span className="font-medium">{item.medicineName}</span>
                    <span className="text-muted-foreground">{item.category}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* BEDS SUMMARY */}
        <Card className="border-none shadow-md bg-card/50 overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-border flex justify-between items-center bg-muted/30">
            <h3 className="font-bold text-lg flex items-center">
              <BedIcon className="w-5 h-5 mr-2 text-blue-600" /> Bed Occupancy
            </h3>
          </div>
          <CardContent className="p-6 flex-grow flex flex-col justify-center">
            <div className="flex items-center gap-8 mb-8">
              <div className="relative w-32 h-32 flex items-center justify-center rounded-full border-8 border-muted">
                <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 100 100">
                  <circle 
                    cx="50" cy="50" r="46" 
                    fill="none" 
                    stroke="hsl(var(--blue-500, 210 100% 50%))" 
                    strokeWidth="8" 
                    strokeDasharray={`${bedOccupancyRate * 2.89} 289`}
                    className={`${bedOccupancyRate > 90 ? 'stroke-destructive' : 'stroke-blue-500'}`}
                  />
                </svg>
                <div className="text-3xl font-bold">{bedOccupancyRate}%</div>
              </div>
              <div className="flex-1 space-y-4">
                <div>
                  <div className="text-sm text-muted-foreground">Occupied</div>
                  <div className="text-2xl font-bold">{occupiedBeds}</div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">Available</div>
                  <div className="text-2xl font-bold text-blue-600">{overview.bedsFree}</div>
                </div>
              </div>
            </div>
            
            <div className="space-y-3 mt-auto">
              {wards.map(ward => {
                const wOccupied = ward.beds.filter(b => b.status !== 'vacant').length;
                const wTotal = ward.beds.length;
                const percent = Math.round((wOccupied / wTotal) * 100);
                return (
                  <div key={ward.id}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="font-medium">{ward.name}</span>
                      <span className="text-muted-foreground">{wOccupied}/{wTotal}</span>
                    </div>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div className={`h-full ${percent > 90 ? 'bg-destructive' : 'bg-blue-500'}`} style={{ width: `${percent}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* DIAGNOSTICS */}
        <Card className="col-span-1 lg:col-span-2 border-none shadow-md bg-card/50 overflow-hidden">
          <div className="px-6 py-4 border-b border-border flex justify-between items-center bg-muted/30">
            <h3 className="font-bold text-lg flex items-center">
              <TestTube className="w-5 h-5 mr-2 text-purple-600" /> Diagnostics Availability
            </h3>
            {offlineDiagnostics > 0 && (
              <Badge variant="destructive" className="flex items-center">
                <AlertTriangle className="w-3 h-3 mr-1" /> {offlineDiagnostics} Offline
              </Badge>
            )}
          </div>
          <div className="p-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {diagnostics.map(test => (
                <button 
                  key={test.id}
                  onClick={() => cycleDiagnosticStatus(test.id, test.status)}
                  className={`p-4 rounded-xl border text-left transition-all hover:scale-[1.02] ${
                    test.status === 'available' ? 'bg-emerald-50/50 border-emerald-200 hover:border-emerald-300' :
                    test.status === 'unavailable' ? 'bg-destructive/5 border-destructive/20 hover:border-destructive/30' :
                    'bg-amber-50/50 border-amber-200 hover:border-amber-300'
                  }`}
                >
                  <div className="font-bold text-foreground mb-2">{test.name}</div>
                  <div className="flex justify-between items-center">
                    <Badge variant="outline" className={`text-[10px] uppercase tracking-wider border-none ${
                      test.status === 'available' ? 'bg-emerald-100 text-emerald-800' :
                      test.status === 'unavailable' ? 'bg-destructive/10 text-destructive' :
                      'bg-amber-100 text-amber-800'
                    }`}>
                      {test.status.replace('_', ' ')}
                    </Badge>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </Card>

      </div>
    </div>
  );
}
