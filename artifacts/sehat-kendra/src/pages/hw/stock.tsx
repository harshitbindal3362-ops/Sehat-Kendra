import React, { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { useListFacilityStock, useAdjustStock, getListFacilityStockQueryKey, useGetStockForecast } from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { PackageMinus, PackagePlus, AlertTriangle, PackageSearch, TrendingDown } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import type { StockItem, StockAdjustmentInputReason } from '@workspace/api-client-react.schemas';
import { LineChart, Line, XAxis, YAxis, Tooltip as RechartsTooltip, ResponsiveContainer, ReferenceLine } from 'recharts';

export default function HWStock() {
  const { user, t } = useAuth();
  const facilityId = user?.facilityId;
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMedicine, setSelectedMedicine] = useState<StockItem | null>(null);

  const { data: stock, isLoading } = useListFacilityStock(facilityId as number, {
    query: { enabled: !!facilityId }
  });

  if (isLoading || !stock) {
    return (
      <div className="space-y-6 max-w-5xl mx-auto">
        <Skeleton className="h-10 w-full max-w-sm mb-6" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  const filteredStock = stock.filter(item => 
    item.medicineName.toLowerCase().includes(searchTerm.toLowerCase()) || 
    item.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground mb-2">{t('Stock')}</h1>
          <p className="text-muted-foreground">Manage medicine inventory and view usage forecasts.</p>
        </div>
        <div className="relative w-full md:w-72">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <PackageSearch className="h-4 w-4 text-muted-foreground" />
          </div>
          <Input 
            className="pl-10" 
            placeholder="Search medicine or category..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="bg-card rounded-lg border border-border shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-muted-foreground uppercase bg-muted/50 border-b border-border">
              <tr>
                <th className="px-6 py-4 font-semibold">Medicine</th>
                <th className="px-6 py-4 font-semibold">Category</th>
                <th className="px-6 py-4 font-semibold text-right">Current Qty</th>
                <th className="px-6 py-4 font-semibold text-center">Status</th>
                <th className="px-6 py-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredStock.map(item => (
                <tr key={item.id} className="border-b border-border last:border-0 hover:bg-muted/20 transition-colors">
                  <td className="px-6 py-4 font-medium text-foreground">
                    {item.medicineName}
                    <div className="text-xs text-muted-foreground font-normal mt-0.5">{item.unit}</div>
                  </td>
                  <td className="px-6 py-4 text-muted-foreground">{item.category}</td>
                  <td className="px-6 py-4 text-right font-mono font-bold text-base">{item.currentQty}</td>
                  <td className="px-6 py-4 text-center">
                    <StockStatusBadge status={item.status} daysLeft={item.daysOfStockLeft} />
                  </td>
                  <td className="px-6 py-4 text-right">
                    <Button variant="ghost" size="sm" onClick={() => setSelectedMedicine(item)}>
                      Update / View
                    </Button>
                  </td>
                </tr>
              ))}
              {filteredStock.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-muted-foreground">
                    No medicines found matching "{searchTerm}"
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedMedicine && (
        <MedicineDialog 
          medicine={selectedMedicine} 
          facilityId={facilityId as number}
          staffId={user!.id}
          onClose={() => setSelectedMedicine(null)} 
        />
      )}
    </div>
  );
}

function StockStatusBadge({ status, daysLeft }: { status: string, daysLeft: number | null }) {
  if (status === 'healthy') {
    return <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">Healthy</Badge>;
  }
  if (status === 'at_risk') {
    return (
      <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 flex items-center gap-1 w-fit mx-auto">
        <AlertTriangle className="w-3 h-3" />
        {daysLeft ? `${daysLeft} days left` : 'Low Stock'}
      </Badge>
    );
  }
  return <Badge variant="destructive" className="flex items-center gap-1 w-fit mx-auto"><TrendingDown className="w-3 h-3" /> Stockout</Badge>;
}

function MedicineDialog({ medicine, facilityId, staffId, onClose }: { medicine: StockItem, facilityId: number, staffId: number, onClose: () => void }) {
  const [activeTab, setActiveTab] = useState<'adjust' | 'forecast'>('adjust');
  const [delta, setDelta] = useState('');
  const [reason, setReason] = useState<StockAdjustmentInputReason>('dispensed');
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: forecast, isLoading: isForecastLoading } = useGetStockForecast(facilityId, medicine.medicineId, {
    query: { enabled: activeTab === 'forecast' }
  });

  const adjustMutation = useAdjustStock({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListFacilityStockQueryKey(facilityId) });
        toast({ title: 'Stock Updated', description: `${medicine.medicineName} stock adjusted successfully.` });
        setDelta('');
      },
      onError: () => {
        toast({ title: 'Update Failed', description: 'Could not update stock.', variant: 'destructive' });
      }
    }
  });

  const handleAdjust = () => {
    const numDelta = Number(delta);
    if (isNaN(numDelta) || numDelta <= 0) return;
    
    // For dispensed/expired/adjusted(negative), we send a negative delta
    const finalDelta = reason === 'received' ? numDelta : -numDelta;
    
    adjustMutation.mutate({ 
      id: facilityId, 
      medicineId: medicine.medicineId, 
      data: { delta: finalDelta, reason, staffId } 
    });
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px] p-0 overflow-hidden gap-0">
        <DialogHeader className="p-6 pb-4 bg-muted/30 border-b border-border">
          <div className="flex justify-between items-start">
            <div>
              <DialogTitle className="text-xl">{medicine.medicineName}</DialogTitle>
              <p className="text-sm text-muted-foreground mt-1">{medicine.category} • {medicine.unit}</p>
            </div>
            <div className="text-right">
              <div className="text-3xl font-mono font-bold">{medicine.currentQty}</div>
              <div className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Current Stock</div>
            </div>
          </div>
          
          <div className="flex gap-2 mt-6 p-1 bg-muted rounded-lg w-fit">
            <button 
              className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${activeTab === 'adjust' ? 'bg-background shadow-sm' : 'text-muted-foreground'}`}
              onClick={() => setActiveTab('adjust')}
            >
              Update Stock
            </button>
            <button 
              className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${activeTab === 'forecast' ? 'bg-background shadow-sm' : 'text-muted-foreground'}`}
              onClick={() => setActiveTab('forecast')}
            >
              AI Forecast
            </button>
          </div>
        </DialogHeader>

        <div className="p-6">
          {activeTab === 'adjust' ? (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <Button 
                  variant="outline" 
                  className={`h-20 flex flex-col gap-2 ${reason === 'dispensed' ? 'border-primary bg-primary/5 ring-1 ring-primary/20' : ''}`}
                  onClick={() => setReason('dispensed')}
                >
                  <PackageMinus className="w-5 h-5 text-amber-600" />
                  <span>Dispense</span>
                </Button>
                <Button 
                  variant="outline" 
                  className={`h-20 flex flex-col gap-2 ${reason === 'received' ? 'border-primary bg-primary/5 ring-1 ring-primary/20' : ''}`}
                  onClick={() => setReason('received')}
                >
                  <PackagePlus className="w-5 h-5 text-emerald-600" />
                  <span>Receive Stock</span>
                </Button>
              </div>

              <div className="space-y-3">
                <label className="text-sm font-medium">Quantity to {reason === 'received' ? 'add' : 'remove'}</label>
                <div className="flex gap-4">
                  <Input 
                    type="number" 
                    min="1"
                    className="text-lg font-mono" 
                    placeholder="0" 
                    value={delta}
                    onChange={(e) => setDelta(e.target.value)}
                  />
                  <Button 
                    className="w-32" 
                    onClick={handleAdjust}
                    disabled={!delta || Number(delta) <= 0 || adjustMutation.isPending || (reason !== 'received' && Number(delta) > medicine.currentQty)}
                  >
                    {adjustMutation.isPending ? 'Saving...' : 'Update'}
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {isForecastLoading ? (
                <div className="h-64 flex items-center justify-center text-muted-foreground">Loading forecast...</div>
              ) : forecast ? (
                <>
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div className="bg-muted/50 p-3 rounded-lg border border-border">
                      <div className="text-xs text-muted-foreground mb-1 uppercase font-semibold">Projected Daily Use</div>
                      <div className="text-xl font-bold font-mono">{forecast.projectedDailyUse} <span className="text-sm font-sans font-normal text-muted-foreground">/ day</span></div>
                    </div>
                    <div className={`p-3 rounded-lg border ${forecast.daysOfStockLeft && forecast.daysOfStockLeft < 7 ? 'bg-destructive/10 border-destructive/20 text-destructive' : 'bg-muted/50 border-border'}`}>
                      <div className="text-xs mb-1 uppercase font-semibold opacity-80">Estimated Runout</div>
                      <div className="text-xl font-bold font-mono">{forecast.daysOfStockLeft || '∞'} <span className="text-sm font-sans font-normal opacity-80">days left</span></div>
                    </div>
                  </div>
                  
                  <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={[...forecast.history, ...forecast.forecast]} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                        <XAxis dataKey="date" tickFormatter={(v) => new Date(v).getDate().toString()} fontSize={12} stroke="hsl(var(--muted-foreground))" />
                        <YAxis fontSize={12} stroke="hsl(var(--muted-foreground))" />
                        <RechartsTooltip 
                          contentStyle={{ borderRadius: '8px', border: '1px solid hsl(var(--border))', background: 'hsl(var(--card))' }}
                          labelFormatter={(l) => new Date(l).toLocaleDateString()}
                        />
                        <ReferenceLine x={forecast.history[forecast.history.length-1]?.date} stroke="hsl(var(--primary))" strokeDasharray="3 3" />
                        <ReferenceLine y={medicine.reorderPoint} stroke="hsl(var(--destructive))" strokeDasharray="3 3" label={{ position: 'insideTopLeft', value: 'Reorder', fill: 'hsl(var(--destructive))', fontSize: 10 }} />
                        <Line type="monotone" dataKey="qty" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="text-xs text-center text-muted-foreground mt-2">Dotted line separates historical data from projected usage.</div>
                </>
              ) : (
                <div className="h-64 flex items-center justify-center text-muted-foreground">Forecast data unavailable.</div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
