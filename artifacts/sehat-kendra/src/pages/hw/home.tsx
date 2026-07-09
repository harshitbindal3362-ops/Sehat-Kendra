import React from 'react';
import { useAuth } from '@/lib/auth-context';
import { useGetFacilityOverview } from '@workspace/api-client-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Link } from 'wouter';
import { Package, Users, Bed as BedIcon, AlertTriangle, ArrowRight } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

export default function HWHome() {
  const { user, t, language } = useAuth();
  const facilityId = user?.facilityId;

  const { data: overview, isLoading } = useGetFacilityOverview(facilityId as number, {
    query: { enabled: !!facilityId }
  });

  if (isLoading || !overview) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">{t('Dashboard')}</h1>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  const getHealthColor = (score: number) => {
    if (score >= 80) return 'text-primary bg-primary/10';
    if (score >= 50) return 'text-amber-600 bg-amber-500/10';
    return 'text-destructive bg-destructive/10';
  };

  const reason = language === 'hi' ? overview.reasonHi : overview.reasonEn;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold text-foreground mb-2">{t('Dashboard')}</h1>
        <p className="text-muted-foreground">{new Date().toLocaleDateString(language === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
      </div>

      <Card className="border-none shadow-md overflow-hidden bg-card/50">
        <div className="flex flex-col md:flex-row">
          <div className={`p-6 md:w-1/3 flex flex-col justify-center items-center text-center border-b md:border-b-0 md:border-r border-border ${getHealthColor(overview.healthScore)}`}>
            <span className="text-sm font-semibold uppercase tracking-wider opacity-80 mb-1">Facility Score</span>
            <div className="text-6xl font-bold tracking-tighter">{overview.healthScore}</div>
            <span className="text-sm mt-2 font-medium opacity-90">/ 100</span>
          </div>
          <div className="p-6 md:w-2/3 flex flex-col justify-center">
            <h3 className="text-xl font-bold mb-2">{overview.facility.name}</h3>
            <p className="text-muted-foreground mb-4">{reason}</p>
            {overview.activeAlertCount > 0 && (
              <div className="flex items-center text-amber-600 font-medium bg-amber-500/10 px-3 py-2 rounded-md w-fit">
                <AlertTriangle className="w-5 h-5 mr-2" />
                {overview.activeAlertCount} active alerts require attention
              </div>
            )}
          </div>
        </div>
      </Card>

      <h2 className="text-xl font-bold mt-8 mb-4">Quick Actions</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link href="/hw/stock" className="group">
          <Card className="h-full hover:shadow-lg transition-all border-primary/20 hover:border-primary/50">
            <CardContent className="p-6 flex flex-col h-full">
              <div className="p-3 bg-primary/10 w-fit rounded-lg mb-4 text-primary group-hover:scale-110 transition-transform">
                <Package className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold mb-1">{t('Stock')}</h3>
              <p className="text-muted-foreground text-sm flex-grow mb-4">Manage medicine inventory, log dispensations and receipts.</p>
              <div className="flex items-center text-primary font-medium text-sm mt-auto">
                Update stock <ArrowRight className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform" />
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link href="/hw/footfall" className="group">
          <Card className="h-full hover:shadow-lg transition-all border-secondary/20 hover:border-secondary/50">
            <CardContent className="p-6 flex flex-col h-full">
              <div className="p-3 bg-secondary/10 w-fit rounded-lg mb-4 text-secondary group-hover:scale-110 transition-transform">
                <Users className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold mb-1">{t('Footfall')}</h3>
              <p className="text-muted-foreground text-sm flex-grow mb-4">Log incoming patients for OPD, Emergency, and Maternity.</p>
              <div className="flex items-center justify-between mt-auto">
                <div className="flex items-center text-secondary font-medium text-sm">
                  Log patients <ArrowRight className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform" />
                </div>
                <Badge variant="secondary" className="bg-secondary/20 text-secondary border-none">{overview.patientsToday} today</Badge>
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link href="/hw/beds" className="group">
          <Card className="h-full hover:shadow-lg transition-all border-blue-500/20 hover:border-blue-500/50">
            <CardContent className="p-6 flex flex-col h-full">
              <div className="p-3 bg-blue-500/10 w-fit rounded-lg mb-4 text-blue-600 group-hover:scale-110 transition-transform">
                <BedIcon className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold mb-1">{t('Beds')}</h3>
              <p className="text-muted-foreground text-sm flex-grow mb-4">Update bed occupancy and cleaning status across wards.</p>
              <div className="flex items-center justify-between mt-auto">
                <div className="flex items-center text-blue-600 font-medium text-sm">
                  Manage beds <ArrowRight className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform" />
                </div>
                <Badge variant="outline" className="bg-blue-500/10 text-blue-700 border-none">{overview.bedsFree}/{overview.bedsTotal} free</Badge>
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  );
}
