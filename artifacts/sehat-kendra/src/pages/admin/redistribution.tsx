import React, { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { useListRedistributionSuggestions, useUpdateRedistributionSuggestion, getListRedistributionSuggestionsQueryKey } from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { ArrowRight, Package, Truck, CheckCircle2, XCircle, Info } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import type { RedistributionSuggestionStatus } from '@workspace/api-client-react.schemas';

export default function AdminRedistribution() {
  const { t, language } = useAuth();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [filter, setFilter] = useState<'suggested' | 'all'>('suggested');

  const { data: suggestions, isLoading } = useListRedistributionSuggestions({
    status: filter === 'suggested' ? 'suggested' : undefined
  });

  const updateMutation = useUpdateRedistributionSuggestion({
    mutation: {
      onMutate: async (variables) => {
        const queryKey = getListRedistributionSuggestionsQueryKey({ status: filter === 'suggested' ? 'suggested' : undefined });
        await queryClient.cancelQueries({ queryKey });
        const previous = queryClient.getQueryData(queryKey);
        
        queryClient.setQueryData(queryKey, (old: any) => {
          if (!old) return old;
          if (filter === 'suggested') {
            return old.filter((s: any) => s.id !== variables.id);
          }
          return old.map((s: any) => s.id === variables.id ? { ...s, status: variables.data.status } : s);
        });
        
        return { previous };
      },
      onError: (err, variables, context) => {
        const queryKey = getListRedistributionSuggestionsQueryKey({ status: filter === 'suggested' ? 'suggested' : undefined });
        queryClient.setQueryData(queryKey, context?.previous);
        toast({ title: 'Error', description: 'Failed to update suggestion', variant: 'destructive' });
      }
    }
  });

  const handleAction = (id: number, status: RedistributionSuggestionStatus) => {
    updateMutation.mutate({ id, data: { status } });
    if (status === 'approved') {
      toast({ title: 'Transfer Approved', description: 'Logistics team notified to begin transfer.' });
    }
  };

  if (isLoading || !suggestions) {
    return (
      <div className="space-y-6 max-w-5xl mx-auto">
        <Skeleton className="h-10 w-64 mb-6" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground mb-2">{t('Redistribution')}</h1>
          <p className="text-muted-foreground">AI-suggested stock transfers to prevent localized stockouts.</p>
        </div>
        <div className="flex bg-muted p-1 rounded-lg w-fit">
          <button 
            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${filter === 'suggested' ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
            onClick={() => setFilter('suggested')}
          >
            Pending Review
          </button>
          <button 
            className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${filter === 'all' ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
            onClick={() => setFilter('all')}
          >
            All History
          </button>
        </div>
      </div>

      {suggestions.length === 0 ? (
        <Card className="border-dashed bg-card/50">
          <CardContent className="flex flex-col items-center justify-center py-20 text-center">
            <CheckCircle2 className="w-16 h-16 text-emerald-500 mb-4 opacity-80" />
            <h3 className="text-xl font-bold mb-2">Inventory Balanced</h3>
            <p className="text-muted-foreground max-w-md">The predictive model hasn't identified any critical imbalances requiring redistribution at this time.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {suggestions.map(s => (
            <Card key={s.id} className={`overflow-hidden transition-all border ${s.status === 'suggested' ? 'border-primary/30 shadow-md' : 'border-border/50 bg-muted/30 opacity-75'}`}>
              <div className="flex flex-col md:flex-row">
                
                {/* Transfer Info */}
                <div className="p-6 md:w-3/4 flex flex-col justify-between">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="p-2 rounded-lg bg-primary/10 text-primary">
                      <Package className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-lg">{s.qty} {s.unit} of {s.medicineName}</h3>
                      <p className="text-sm text-muted-foreground flex items-center">
                        <Info className="w-3.5 h-3.5 mr-1" />
                        Model Confidence: <span className="font-mono ml-1 font-semibold">{s.confidence}%</span>
                      </p>
                    </div>
                    {s.status !== 'suggested' && (
                      <Badge variant="outline" className="ml-auto uppercase text-[10px]">
                        {s.status.replace('_', ' ')}
                      </Badge>
                    )}
                  </div>

                  <div className="relative flex flex-col sm:flex-row items-center justify-between gap-4 bg-background p-4 rounded-xl border border-border">
                    <div className="w-full sm:w-2/5">
                      <div className="text-xs uppercase tracking-wider text-muted-foreground font-semibold mb-1">Source (Surplus)</div>
                      <div className="font-bold">{s.sourceFacilityName}</div>
                    </div>
                    
                    <div className="flex flex-col items-center justify-center text-primary px-4 hidden sm:flex">
                      <Truck className="w-5 h-5 mb-1" />
                      <ArrowRight className="w-5 h-5" />
                    </div>
                    <div className="sm:hidden text-primary my-2"><Truck className="w-5 h-5" /></div>

                    <div className="w-full sm:w-2/5 text-left sm:text-right">
                      <div className="text-xs uppercase tracking-wider text-destructive font-semibold mb-1">Destination (At Risk)</div>
                      <div className="font-bold">{s.destFacilityName}</div>
                    </div>
                  </div>
                </div>

                {/* Action Area */}
                <div className="bg-muted/50 p-6 md:w-1/4 border-t md:border-t-0 md:border-l border-border flex flex-col justify-center">
                  <div className="text-sm font-medium mb-4 text-center md:text-left">
                    "{language === 'hi' ? s.reasonHi : s.reasonEn}"
                  </div>
                  <div className="bg-background rounded text-center py-2 mb-4 border border-border">
                    <span className="text-xs text-muted-foreground uppercase block font-semibold">Prevents stockout for</span>
                    <span className="font-bold text-lg font-mono">{s.estimatedDaysSaved} days</span>
                  </div>

                  {s.status === 'suggested' && (
                    <div className="space-y-2 mt-auto">
                      <Button className="w-full bg-emerald-600 hover:bg-emerald-700" onClick={() => handleAction(s.id, 'approved')}>
                        <CheckCircle2 className="w-4 h-4 mr-2" /> Approve Transfer
                      </Button>
                      <Button variant="outline" className="w-full text-muted-foreground" onClick={() => handleAction(s.id, 'dismissed')}>
                        Dismiss
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
