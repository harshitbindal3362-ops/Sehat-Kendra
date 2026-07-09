import React from 'react';
import { useAuth } from '@/lib/auth-context';
import { useGetFacilityOverview, useCheckIn, useCheckOut, useListAttendance, getListAttendanceQueryKey } from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { MapPin, LogIn, LogOut, Clock, Activity, Users, AlertTriangle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

export default function MOHome() {
  const { user, t, language } = useAuth();
  const facilityId = user?.facilityId;
  const today = format(new Date(), 'yyyy-MM-dd');
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: overview, isLoading: isOverviewLoading } = useGetFacilityOverview(facilityId as number, {
    query: { enabled: !!facilityId }
  });

  const { data: attendance, isLoading: isAttendanceLoading } = useListAttendance({ facilityId: facilityId as number, date: today }, {
    query: { enabled: !!facilityId }
  });

  const checkInMutation = useCheckIn({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListAttendanceQueryKey({ facilityId: facilityId as number, date: today }) });
        toast({ title: 'Checked In', description: 'Your attendance has been recorded.' });
      }
    }
  });

  const checkOutMutation = useCheckOut({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListAttendanceQueryKey({ facilityId: facilityId as number, date: today }) });
        toast({ title: 'Checked Out', description: 'Your departure has been recorded.' });
      }
    }
  });

  if (isOverviewLoading || isAttendanceLoading || !overview) {
    return (
      <div className="space-y-6 max-w-4xl mx-auto">
        <Skeleton className="h-10 w-64 mb-6" />
        <Skeleton className="h-48 w-full" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    );
  }

  const myAttendance = attendance?.find(a => a.staffId === user?.id);
  const isCheckedIn = !!myAttendance?.checkInTs && !myAttendance?.checkOutTs;
  const isCheckedOut = !!myAttendance?.checkOutTs;

  const handleCheckIn = () => {
    // In a real app, we'd get Geolocation here
    checkInMutation.mutate({ data: { facilityId: facilityId as number, staffId: user!.id, lat: overview.facility.lat, lng: overview.facility.lng } });
  };

  const handleCheckOut = () => {
    checkOutMutation.mutate({ data: { facilityId: facilityId as number, staffId: user!.id } });
  };

  const getHealthColor = (score: number) => {
    if (score >= 80) return 'text-primary bg-primary/10';
    if (score >= 50) return 'text-amber-600 bg-amber-500/10';
    return 'text-destructive bg-destructive/10';
  };

  const reason = language === 'hi' ? overview.reasonHi : overview.reasonEn;

  return (
    <div className="space-y-8 max-w-4xl mx-auto pb-12">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold text-foreground mb-1">{t('Home')}</h1>
        <p className="text-muted-foreground">{format(new Date(), 'EEEE, MMMM do, yyyy')}</p>
      </div>

      {/* Hero Attendance Card */}
      <Card className="overflow-hidden border-none shadow-md bg-gradient-to-br from-sidebar to-sidebar-primary text-sidebar-foreground">
        <CardContent className="p-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="text-center md:text-left">
            <h2 className="text-2xl font-bold mb-2">Welcome, Dr. {user?.name.split(' ')[0]}</h2>
            <p className="text-sidebar-foreground/80 flex items-center justify-center md:justify-start">
              <MapPin className="w-4 h-4 mr-1" />
              {overview.facility.name}
            </p>
          </div>

          <div className="bg-sidebar-background/10 p-6 rounded-xl backdrop-blur-sm border border-white/10 w-full md:w-auto min-w-[280px]">
            {isCheckedOut ? (
              <div className="text-center space-y-2">
                <div className="w-16 h-16 bg-sidebar-foreground/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Clock className="w-8 h-8 text-sidebar-foreground/50" />
                </div>
                <div className="font-bold text-lg">Shift Complete</div>
                <div className="text-sm text-sidebar-foreground/70">Check-out recorded at {format(new Date(myAttendance.checkOutTs!), 'HH:mm')}</div>
              </div>
            ) : isCheckedIn ? (
              <div className="text-center space-y-4">
                <div className="text-sm font-medium text-sidebar-foreground/80 uppercase tracking-wider mb-2">Current Status</div>
                <div className="flex items-center justify-center text-emerald-400 font-bold text-xl mb-4">
                  <div className="w-3 h-3 rounded-full bg-emerald-400 animate-pulse mr-2" />
                  On Duty
                </div>
                <Button 
                  size="lg" 
                  className="w-full bg-white text-sidebar font-bold hover:bg-white/90"
                  onClick={handleCheckOut}
                  disabled={checkOutMutation.isPending}
                >
                  <LogOut className="w-5 h-5 mr-2" />
                  {checkOutMutation.isPending ? 'Processing...' : 'Check Out'}
                </Button>
              </div>
            ) : (
              <div className="text-center space-y-4">
                <div className="text-sm font-medium text-sidebar-foreground/80 uppercase tracking-wider mb-2">Start Shift</div>
                <Button 
                  size="lg" 
                  className="w-full bg-white text-sidebar font-bold hover:bg-white/90"
                  onClick={handleCheckIn}
                  disabled={checkInMutation.isPending}
                >
                  <LogIn className="w-5 h-5 mr-2" />
                  {checkInMutation.isPending ? 'Processing...' : 'Check In'}
                </Button>
                <div className="text-xs text-sidebar-foreground/60 flex items-center justify-center">
                  <MapPin className="w-3 h-3 mr-1" /> Requires location access
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="col-span-1 md:col-span-2 border-none shadow-md overflow-hidden bg-card/50">
          <div className="flex flex-col sm:flex-row h-full">
            <div className={`p-6 sm:w-1/3 flex flex-col justify-center items-center text-center border-b sm:border-b-0 sm:border-r border-border ${getHealthColor(overview.healthScore)}`}>
              <span className="text-sm font-semibold uppercase tracking-wider opacity-80 mb-1">Facility Score</span>
              <div className="text-6xl font-bold tracking-tighter">{overview.healthScore}</div>
            </div>
            <div className="p-6 sm:w-2/3 flex flex-col justify-center">
              <h3 className="text-xl font-bold mb-2">Facility Status</h3>
              <p className="text-muted-foreground mb-4">{reason}</p>
              {overview.activeAlertCount > 0 && (
                <div className="flex items-center text-amber-600 font-medium text-sm mt-auto">
                  <AlertTriangle className="w-4 h-4 mr-1" />
                  {overview.activeAlertCount} alerts need your attention
                </div>
              )}
            </div>
          </div>
        </Card>

        <Card className="border-none shadow-md bg-card/50">
          <CardContent className="p-6 flex flex-col h-full justify-between gap-4">
             <div>
              <div className="flex items-center text-muted-foreground mb-2">
                <Users className="w-4 h-4 mr-2" />
                <span className="font-semibold text-sm uppercase tracking-wider">Patient Volume</span>
              </div>
              <div className="text-4xl font-bold">{overview.patientsToday}</div>
              <div className="text-sm text-muted-foreground mt-1">Logged today</div>
            </div>
            
            <div className="pt-4 border-t border-border">
              <div className="flex items-center text-muted-foreground mb-2">
                <Activity className="w-4 h-4 mr-2" />
                <span className="font-semibold text-sm uppercase tracking-wider">Bed Capacity</span>
              </div>
              <div className="text-2xl font-bold">{overview.bedsFree} <span className="text-lg text-muted-foreground font-normal">/ {overview.bedsTotal}</span></div>
              <div className="text-sm text-muted-foreground mt-1">Available beds</div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
