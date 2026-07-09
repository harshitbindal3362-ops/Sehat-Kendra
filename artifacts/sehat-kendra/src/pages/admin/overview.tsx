import React from 'react';
import { useAuth } from '@/lib/auth-context';
import { useGetDistrictOverview } from '@workspace/api-client-react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Link } from 'wouter';
import { Map, AlertTriangle, ArrowRight, Activity, BedIcon, Users } from 'lucide-react';
import type { FacilityRiskSummary } from '@workspace/api-client-react.schemas';
import { Button } from 'react-day-picker';

export default function AdminOverview() {
  const { t, language } = useAuth();
  
  const { data: district, isLoading } = useGetDistrictOverview();

  if (isLoading || !district) {
    return (
      <div className="space-y-6 max-w-6xl mx-auto">
        <Skeleton className="h-10 w-48 mb-6" />
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
        <Skeleton className="h-96 w-full mt-8" />
      </div>
    );
  }

  // Sort facilities by health score ascending (most at risk first)
  const sortedFacilities = [...district.facilities].sort((a, b) => a.healthScore - b.healthScore);

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-12">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold text-foreground mb-2">{t('Overview')}</h1>
        <p className="text-muted-foreground">District-wide performance and risk assessment.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard 
          title="At-Risk Facilities" 
          value={district.facilitiesAtRiskCount} 
          icon={<Map className="w-5 h-5 text-destructive" />} 
          colorClass="border-destructive/20 bg-destructive/5 text-destructive"
        />
        <KpiCard 
          title="Active Alerts" 
          value={district.totalActiveAlerts} 
          icon={<AlertTriangle className="w-5 h-5 text-amber-500" />} 
          colorClass="border-amber-500/20 bg-amber-500/5 text-amber-600"
        />
        <KpiCard 
          title="Avg Bed Occupancy" 
          value={`${district.avgBedOccupancy}%`} 
          icon={<BedIcon className="w-5 h-5 text-blue-500" />} 
          colorClass="border-blue-500/20 bg-blue-500/5 text-blue-600"
        />
        <KpiCard 
          title="Staff Attendance" 
          value={`${district.doctorAttendanceRateToday}%`} 
          icon={<Users className="w-5 h-5 text-emerald-500" />} 
          colorClass="border-emerald-500/20 bg-emerald-500/5 text-emerald-600"
        />
      </div>

      <Card className="border-none shadow-md bg-card/50 overflow-hidden">
        <div className="px-6 py-4 border-b border-border bg-muted/30 flex justify-between items-center">
          <h3 className="font-bold text-lg">Facility Risk Ranking</h3>
          <Link href="/admin/facilities" className="text-sm font-medium text-primary flex items-center hover:underline">
            View All <ArrowRight className="w-4 h-4 ml-1" />
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-muted-foreground uppercase bg-muted/20 border-b border-border">
              <tr>
                <th className="px-6 py-4 font-semibold">Facility</th>
                <th className="px-6 py-4 font-semibold text-center">Score</th>
                <th className="px-6 py-4 font-semibold">Primary Issue</th>
                <th className="px-6 py-4 font-semibold text-center">Alerts</th>
                <th className="px-6 py-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {sortedFacilities.map((facility) => (
                <FacilityRow key={facility.facility.id} riskSummary={facility} language={language as 'en' | 'hi'} />
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function KpiCard({ title, value, icon, colorClass }: { title: string, value: string | number, icon: React.ReactNode, colorClass: string }) {
  return (
    <Card className={`border-none shadow-sm ${colorClass.replace(/border-[^ ]+/, '').replace(/text-[^ ]+/, '')}`}>
      <CardContent className="p-6">
        <div className="flex justify-between items-start mb-4">
          <div className="p-2 rounded-lg bg-background shadow-sm border border-border/50">
            {icon}
          </div>
        </div>
        <div className="space-y-1">
          <h3 className="text-3xl font-bold font-mono tracking-tighter text-foreground">{value}</h3>
          <p className="text-sm font-medium opacity-80">{title}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function FacilityRow({ riskSummary, language }: { riskSummary: FacilityRiskSummary, language: 'en' | 'hi' }) {
  const { facility, healthScore, activeAlertCount } = riskSummary;
  const reason = language === 'hi' ? riskSummary.reasonHi : riskSummary.reasonEn;

  return (
    <tr className="border-b border-border last:border-0 hover:bg-muted/10 transition-colors group">
      <td className="px-6 py-4">
        <div className="font-bold text-foreground text-base">{facility.name}</div>
        <div className="text-xs text-muted-foreground mt-1 flex items-center">
          <Badge variant="secondary" className="text-[9px] mr-2 h-4 px-1.5">{facility.type}</Badge>
          {facility.block}, {facility.district}
        </div>
      </td>
      <td className="px-6 py-4 text-center">
        <div className={`inline-flex items-center justify-center w-12 h-12 rounded-full font-bold text-lg border-4 ${
          healthScore >= 80 ? 'border-emerald-100 text-emerald-700 bg-emerald-50' : 
          healthScore >= 50 ? 'border-amber-100 text-amber-700 bg-amber-50' : 
          'border-destructive/20 text-destructive bg-destructive/5'
        }`}>
          {healthScore}
        </div>
      </td>
      <td className="px-6 py-4">
        <p className="text-sm text-muted-foreground line-clamp-2 max-w-xs">{reason}</p>
      </td>
      <td className="px-6 py-4 text-center">
        {activeAlertCount > 0 ? (
          <Badge variant="destructive" className="font-mono">{activeAlertCount}</Badge>
        ) : (
          <span className="text-muted-foreground">-</span>
        )}
      </td>
      <td className="px-6 py-4 text-right">
        <Link href={`/admin/facilities/${facility.id}`}>
          <Button variant="ghost" className="opacity-0 group-hover:opacity-100 transition-opacity">
            Examine
          </Button>
        </Link>
      </td>
    </tr>
  );
}
