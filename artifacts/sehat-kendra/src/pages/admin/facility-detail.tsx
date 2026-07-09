import React from 'react';
import { useGetFacilityOverview, useListFacilityStock, useListWards, useListDiagnostics, useListAttendance } from '@workspace/api-client-react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import { ArrowLeft, Package, BedIcon, Users, TestTube, AlertTriangle } from 'lucide-react';
import { Link } from 'wouter';
import { useAuth } from '@/lib/auth-context';

export default function AdminFacilityDetail({ params }: { params: { id: string } }) {
  const facilityId = parseInt(params.id);
  const today = format(new Date(), 'yyyy-MM-dd');
  const { language } = useAuth();

  const { data: overview, isLoading: isOverviewLoading } = useGetFacilityOverview(facilityId, { query: { enabled: !!facilityId } });
  const { data: stock, isLoading: isStockLoading } = useListFacilityStock(facilityId, { query: { enabled: !!facilityId } });
  const { data: wards, isLoading: isWardsLoading } = useListWards({ query: { enabled: !!facilityId } });
  const { data: diagnostics, isLoading: isDiagLoading } = useListDiagnostics({ query: { enabled: !!facilityId } });
  const { data: attendance, isLoading: isAttLoading } = useListAttendance({ facilityId, date: today }, { query: { enabled: !!facilityId } });

  if (isOverviewLoading || isStockLoading || isWardsLoading || isDiagLoading || isAttLoading || !overview || !stock || !wards || !diagnostics || !attendance) {
    return (
      <div className="space-y-6 max-w-6xl mx-auto">
        <Skeleton className="h-8 w-24 mb-4" />
        <Skeleton className="h-48 w-full mb-8" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  const stockoutCount = stock.filter(s => s.status === 'stockout').length;
  const offlineDiagnostics = diagnostics.filter(d => d.status !== 'available').length;
  const expectedStaff = attendance.filter(a => a.rosterExpected).length;
  const presentStaff = attendance.filter(a => a.rosterExpected && a.checkInTs).length;
  const attendanceRate = expectedStaff > 0 ? Math.round((presentStaff / expectedStaff) * 100) : 100;
  
  const getHealthColor = (score: number) => {
    if (score >= 80) return 'text-emerald-700 bg-emerald-50 border-emerald-200';
    if (score >= 50) return 'text-amber-700 bg-amber-50 border-amber-200';
    return 'text-destructive bg-destructive/10 border-destructive/20';
  };

  const reason = language === 'hi' ? overview.reasonHi : overview.reasonEn;

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      <Link href="/admin/facilities" className="inline-flex items-center text-sm font-medium text-muted-foreground hover:text-foreground mb-2">
        <ArrowLeft className="w-4 h-4 mr-1" /> Back to Facilities
      </Link>

      {/* Facility Header */}
      <Card className="border-none shadow-md overflow-hidden bg-card/50">
        <div className="flex flex-col md:flex-row">
          <div className={`p-8 md:w-1/4 flex flex-col justify-center items-center text-center border-b md:border-b-0 md:border-r border-border ${getHealthColor(overview.healthScore)}`}>
            <span className="text-sm font-semibold uppercase tracking-wider opacity-80 mb-2">Health Score</span>
            <div className="text-7xl font-bold tracking-tighter">{overview.healthScore}</div>
          </div>
          <div className="p-8 md:w-3/4 flex flex-col justify-center">
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-3xl font-bold">{overview.facility.name}</h1>
              <Badge variant="outline">{overview.facility.type}</Badge>
            </div>
            <p className="text-muted-foreground mb-4">{overview.facility.block}, {overview.facility.district}</p>
            <p className="text-foreground font-medium text-lg leading-snug max-w-2xl">{reason}</p>
          </div>
        </div>
      </Card>

      {/* Breakdown Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        {/* Stock */}
        <Card className={`border-none shadow-sm ${stockoutCount > 0 ? 'bg-destructive/5' : 'bg-card'}`}>
          <CardContent className="p-5 flex items-start gap-4">
            <div className={`p-3 rounded-lg ${stockoutCount > 0 ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary'}`}>
              <Package className="w-6 h-6" />
            </div>
            <div>
              <div className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-1">Medicines</div>
              <div className="text-2xl font-bold">
                {stockoutCount > 0 ? <span className="text-destructive">{stockoutCount} Stockouts</span> : <span>Healthy</span>}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Attendance */}
        <Card className={`border-none shadow-sm ${attendanceRate < 75 ? 'bg-amber-500/5' : 'bg-card'}`}>
          <CardContent className="p-5 flex items-start gap-4">
            <div className={`p-3 rounded-lg ${attendanceRate < 75 ? 'bg-amber-500/10 text-amber-600' : 'bg-emerald-500/10 text-emerald-600'}`}>
              <Users className="w-6 h-6" />
            </div>
            <div>
              <div className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-1">Attendance</div>
              <div className="text-2xl font-bold">
                {attendanceRate}%
              </div>
              <div className="text-xs text-muted-foreground">{presentStaff}/{expectedStaff} today</div>
            </div>
          </CardContent>
        </Card>

        {/* Beds */}
        <Card className="border-none shadow-sm bg-card">
          <CardContent className="p-5 flex items-start gap-4">
            <div className="p-3 rounded-lg bg-blue-500/10 text-blue-600">
              <BedIcon className="w-6 h-6" />
            </div>
            <div>
              <div className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-1">Beds Free</div>
              <div className="text-2xl font-bold">
                {overview.bedsFree}<span className="text-lg text-muted-foreground font-normal">/{overview.bedsTotal}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Diagnostics */}
        <Card className={`border-none shadow-sm ${offlineDiagnostics > 0 ? 'bg-amber-500/5' : 'bg-card'}`}>
          <CardContent className="p-5 flex items-start gap-4">
            <div className={`p-3 rounded-lg ${offlineDiagnostics > 0 ? 'bg-amber-500/10 text-amber-600' : 'bg-purple-500/10 text-purple-600'}`}>
              <TestTube className="w-6 h-6" />
            </div>
            <div>
              <div className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-1">Diagnostics</div>
              <div className="text-2xl font-bold">
                {offlineDiagnostics > 0 ? <span className="text-amber-600">{offlineDiagnostics} Offline</span> : <span>All Online</span>}
              </div>
            </div>
          </CardContent>
        </Card>

      </div>

      <div className="mt-8 pt-8 border-t border-border flex justify-center">
        <p className="text-muted-foreground text-sm flex items-center">
          <AlertTriangle className="w-4 h-4 mr-2" />
          Full detailed views are accessible to the facility's Medical Officer.
        </p>
      </div>
    </div>
  );
}
