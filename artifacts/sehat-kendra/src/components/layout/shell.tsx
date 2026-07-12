import React from 'react';
import { useAuth } from '@/lib/auth-context';
import { Link, useLocation } from 'wouter';
import { LogOut, Home, Package, Users, Bed as BedIcon, Bell, CalendarCheck, Activity, Map, ArrowRightLeft, Globe } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function Shell({ children }: { children: React.ReactNode }) {
  const { user, logout, language, setLanguage, t } = useAuth();
  const [location] = useLocation();

  if (!user) {
    return <>{children}</>;
  }

  const role = user.role;
  const isHi = language === 'hi';

  const navItems = {
    health_worker: [
      { path: '/hw/home', label: 'Home', icon: Home },
      { path: '/hw/stock', label: 'Stock', icon: Package },
      { path: '/hw/footfall', label: 'Footfall', icon: Users },
      { path: '/hw/beds', label: 'Beds', icon: BedIcon },
      { path: '/hw/alerts', label: 'Alerts', icon: Bell },
    ],
    medical_officer: [
      { path: '/mo/home', label: 'Home', icon: Home },
      { path: '/mo/attendance', label: 'Attendance', icon: CalendarCheck },
      { path: '/mo/facility', label: 'Facility', icon: Activity },
      { path: '/mo/alerts', label: 'Alerts', icon: Bell },
    ],
    district_admin: [
      { path: '/admin/overview', label: 'Overview', icon: Map },
      { path: '/admin/facilities', label: 'Facilities', icon: Activity },
      { path: '/admin/redistribution', label: 'Redistribution', icon: ArrowRightLeft },
      { path: '/admin/alerts', label: 'Alerts', icon: Bell },
    ]
  }[role] || [];

  return (
    <div className="min-h-[100dvh] flex flex-col md:flex-row bg-background">
      {/* Mobile Header */}
      <header className="md:hidden fixed top-0 inset-x-0 z-40 flex items-center justify-between p-4 bg-primary text-primary-foreground">
        <div className="font-bold text-lg">{t('SehatKendra')}</div>
        <div className="flex items-center gap-2">
          <button onClick={() => setLanguage(isHi ? 'en' : 'hi')} className="p-2 bg-primary-foreground/10 rounded-full">
            <Globe className="w-5 h-5" />
          </button>
          <button onClick={logout} className="p-2 bg-primary-foreground/10 rounded-full">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Sidebar */}
      <aside className="hidden md:flex w-64 flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border">
        <div className="p-6 font-bold text-2xl tracking-tight flex items-center gap-2">
          <Activity className="w-6 h-6 text-sidebar-accent" />
          <span>{t('SehatKendra')}</span>
        </div>
        
        <div className="px-6 pb-4">
          <div className="text-sm text-sidebar-foreground/70">{user.name}</div>
          <div className="text-xs font-medium text-sidebar-accent truncate">{user.facilityName || t('District Admin')}</div>
        </div>

        <nav className="flex-1 px-4 space-y-2 mt-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location.startsWith(item.path);
            return (
              <Link key={item.path} href={item.path} className={`flex items-center gap-3 px-4 py-3 rounded-md transition-colors ${active ? 'bg-sidebar-accent text-sidebar-accent-foreground font-semibold' : 'hover:bg-sidebar-accent/50 text-sidebar-foreground/80'}`}>
                <Icon className="w-5 h-5" />
                <span>{t(item.label)}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-sidebar-border flex flex-col gap-2">
           <Button variant="ghost" className="w-full justify-start text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground" onClick={() => setLanguage(isHi ? 'en' : 'hi')}>
            <Globe className="w-5 h-5 mr-3" />
            {isHi ? 'Switch to English' : 'हिंदी में बदलें'}
          </Button>
          <Button variant="ghost" className="w-full justify-start text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground" onClick={logout}>
            <LogOut className="w-5 h-5 mr-3" />
            {t('Switch User')}
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col pt-16 pb-20 md:pt-0 md:pb-0 md:h-[100dvh] md:overflow-hidden">
        <div className="flex-1 overflow-y-auto p-4 md:p-8">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 flex items-center justify-around bg-card border-t border-border p-2 pb-safe">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = location.startsWith(item.path);
          return (
            <Link key={item.path} href={item.path} className={`flex flex-col items-center p-2 rounded-lg ${active ? 'text-primary' : 'text-muted-foreground'}`}>
              <Icon className={`w-6 h-6 ${active ? 'fill-primary/20' : ''}`} />
              <span className="text-[10px] mt-1 font-medium">{t(item.label)}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
