import React from 'react';
import { useAuth } from '@/lib/auth-context';
import { useListAttendance, useGetAttendanceTrend } from '@workspace/api-client-react';
import { format, parseISO } from 'date-fns';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { LineChart, Line, XAxis, YAxis, Tooltip as RechartsTooltip, ResponsiveContainer } from 'recharts';
import { Clock, CheckCircle2, XCircle } from 'lucide-react';

export default function MOAttendance() {
  const { user, t } = useAuth();
  const facilityId = user?.facilityId;
  const today = format(new Date(), 'yyyy-MM-dd');

  const { data: attendance, isLoading: isAttLoading } = useListAttendance({ facilityId: facilityId as number, date: today }, {
    query: { enabled: !!facilityId }
  });

  const { data: trend, isLoading: isTrendLoading } = useGetAttendanceTrend({ facilityId: facilityId as number, days: 14 }, {
    query: { enabled: !!facilityId }
  });

  if (isAttLoading || isTrendLoading || !attendance || !trend) {
    return (
      <div className="space-y-6 max-w-5xl mx-auto">
        <Skeleton className="h-10 w-48 mb-6" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  const expectedStaff = attendance.filter(a => a.rosterExpected).length;
  const presentStaff = attendance.filter(a => a.rosterExpected && a.checkInTs).length;
  const attendanceRate = expectedStaff > 0 ? Math.round((presentStaff / expectedStaff) * 100) : 100;

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-12">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold text-foreground mb-2">{t('Attendance')}</h1>
        <p className="text-muted-foreground">Staff roster vs actual attendance for today.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="col-span-1 border-none shadow-md bg-card/50">
          <CardContent className="p-6 flex flex-col h-full justify-center text-center">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">Today's Rate</h3>
            <div className={`text-6xl font-bold tracking-tighter mb-2 ${attendanceRate < 75 ? 'text-destructive' : attendanceRate < 90 ? 'text-amber-600' : 'text-primary'}`}>
              {attendanceRate}%
            </div>
            <p className="text-muted-foreground">{presentStaff} of {expectedStaff} expected staff present</p>
          </CardContent>
        </Card>

        <Card className="col-span-1 md:col-span-2 border-none shadow-md bg-card/50">
          <CardContent className="p-6">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-6">14-Day Trend</h3>
            <div className="h-40 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trend} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                  <XAxis dataKey="date" tickFormatter={(v) => format(parseISO(v), 'MMM d')} fontSize={12} stroke="hsl(var(--muted-foreground))" />
                  <YAxis fontSize={12} stroke="hsl(var(--muted-foreground))" domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
                  <RechartsTooltip 
                    contentStyle={{ borderRadius: '8px', border: '1px solid hsl(var(--border))', background: 'hsl(var(--card))' }}
                    labelFormatter={(l) => format(parseISO(l as string), 'MMM do')}
                    formatter={(v) => [`${v}%`, 'Attendance']}
                  />
                  <Line type="monotone" dataKey="attendanceRate" stroke="hsl(var(--primary))" strokeWidth={3} dot={{ r: 4, strokeWidth: 2 }} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-none shadow-md bg-card/50 overflow-hidden">
        <div className="px-6 py-4 border-b border-border bg-muted/30">
          <h3 className="font-bold text-lg">Staff Roster - {format(new Date(), 'MMM do')}</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-muted-foreground uppercase bg-muted/20 border-b border-border">
              <tr>
                <th className="px-6 py-4 font-semibold">Staff Member</th>
                <th className="px-6 py-4 font-semibold text-center">Status</th>
                <th className="px-6 py-4 font-semibold">Check In</th>
                <th className="px-6 py-4 font-semibold">Check Out</th>
              </tr>
            </thead>
            <tbody>
              {attendance.map(record => {
                const isPresent = !!record.checkInTs;
                const isLate = false; // Logic for late would go here
                
                return (
                  <tr key={record.id} className="border-b border-border last:border-0 hover:bg-muted/10 transition-colors">
                    <td className="px-6 py-4 font-medium text-foreground">
                      {record.staffName}
                      {!record.rosterExpected && <Badge variant="secondary" className="ml-2 text-[10px] bg-muted">Not Rostered</Badge>}
                    </td>
                    <td className="px-6 py-4 text-center">
                      {isPresent ? (
                        <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200 gap-1 w-fit mx-auto">
                          <CheckCircle2 className="w-3 h-3" /> Present
                        </Badge>
                      ) : record.rosterExpected ? (
                        <Badge variant="outline" className="bg-rose-50 text-rose-700 border-rose-200 gap-1 w-fit mx-auto">
                          <XCircle className="w-3 h-3" /> Absent
                        </Badge>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-muted-foreground font-mono">
                      {record.checkInTs ? (
                        <div className="flex items-center">
                          <Clock className="w-4 h-4 mr-2 opacity-50" />
                          {format(new Date(record.checkInTs), 'HH:mm')}
                        </div>
                      ) : '-'}
                    </td>
                    <td className="px-6 py-4 text-muted-foreground font-mono">
                      {record.checkOutTs ? (
                        <div className="flex items-center">
                          <Clock className="w-4 h-4 mr-2 opacity-50" />
                          {format(new Date(record.checkOutTs), 'HH:mm')}
                        </div>
                      ) : '-'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
