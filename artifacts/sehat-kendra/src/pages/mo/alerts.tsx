import React from 'react';
import HWAlerts from '@/pages/hw/alerts';

// Medical Officers see the exact same alerts interface as Health Workers for their facility
export default function MOAlerts() {
  return <HWAlerts />;
}
