import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Route, Switch, Router as WouterRouter, Redirect, useLocation } from 'wouter';
import { AuthProvider, useAuth } from '@/lib/auth-context';
import { Shell } from '@/components/layout/shell';
import Login from '@/pages/login';

// Placeholder imports for pages we will build
import HWHome from '@/pages/hw/home';
import HWStock from '@/pages/hw/stock';
import HWFootfall from '@/pages/hw/footfall';
import HWBeds from '@/pages/hw/beds';
import HWAlerts from '@/pages/hw/alerts';

import MOHome from '@/pages/mo/home';
import MOAttendance from '@/pages/mo/attendance';
import MOFacility from '@/pages/mo/facility';
import MOAlerts from '@/pages/mo/alerts';

import AdminOverview from '@/pages/admin/overview';
import AdminFacilities from '@/pages/admin/facilities';
import AdminFacilityDetail from '@/pages/admin/facility-detail';
import AdminRedistribution from '@/pages/admin/redistribution';
import AdminAlerts from '@/pages/admin/alerts';

const queryClient = new QueryClient();

function ProtectedRoute({ path, component: Component, allowedRoles }: { path: string, component: any, allowedRoles: string[] }) {
  const { user } = useAuth();
  
  return (
    <Route path={path}>
      {(params) => {
        if (!user) return <Redirect to="/login" />;
        if (!allowedRoles.includes(user.role)) return <Redirect to="/login" />;
        return <Component params={params} />;
      }}
    </Route>
  );
}

function RootRedirect() {
  const { user } = useAuth();
  if (!user) return <Redirect to="/login" />;
  if (user.role === 'health_worker') return <Redirect to="/hw/home" />;
  if (user.role === 'medical_officer') return <Redirect to="/mo/home" />;
  if (user.role === 'district_admin') return <Redirect to="/admin/overview" />;
  return <Redirect to="/login" />;
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={RootRedirect} />
      <Route path="/login" component={Login} />
      
      {/* Shell wraps authenticated routes */}
      <Route path="/(.*)">
        <Shell>
          <Switch>
            <ProtectedRoute path="/hw/home" component={HWHome} allowedRoles={['health_worker']} />
            <ProtectedRoute path="/hw/stock" component={HWStock} allowedRoles={['health_worker']} />
            <ProtectedRoute path="/hw/footfall" component={HWFootfall} allowedRoles={['health_worker']} />
            <ProtectedRoute path="/hw/beds" component={HWBeds} allowedRoles={['health_worker']} />
            <ProtectedRoute path="/hw/alerts" component={HWAlerts} allowedRoles={['health_worker']} />

            <ProtectedRoute path="/mo/home" component={MOHome} allowedRoles={['medical_officer']} />
            <ProtectedRoute path="/mo/attendance" component={MOAttendance} allowedRoles={['medical_officer']} />
            <ProtectedRoute path="/mo/facility" component={MOFacility} allowedRoles={['medical_officer']} />
            <ProtectedRoute path="/mo/alerts" component={MOAlerts} allowedRoles={['medical_officer']} />

            <ProtectedRoute path="/admin/overview" component={AdminOverview} allowedRoles={['district_admin']} />
            <ProtectedRoute path="/admin/facilities" component={AdminFacilities} allowedRoles={['district_admin']} />
            <ProtectedRoute path="/admin/facilities/:id" component={AdminFacilityDetail} allowedRoles={['district_admin']} />
            <ProtectedRoute path="/admin/redistribution" component={AdminRedistribution} allowedRoles={['district_admin']} />
            <ProtectedRoute path="/admin/alerts" component={AdminAlerts} allowedRoles={['district_admin']} />

            <Route component={NotFound} />
          </Switch>
        </Shell>
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
            <Router />
          </WouterRouter>
        </AuthProvider>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
