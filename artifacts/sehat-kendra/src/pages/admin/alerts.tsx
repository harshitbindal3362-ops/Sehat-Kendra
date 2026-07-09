import React from 'react';
import HWAlerts from '@/pages/hw/alerts';

// District Admins see the exact same alerts interface, but useListAlerts defaults to no facilityId, 
// so the generated hook will fetch district-wide alerts automatically based on the user's lack of facilityId
export default function AdminAlerts() {
  return <HWAlerts />;
}
