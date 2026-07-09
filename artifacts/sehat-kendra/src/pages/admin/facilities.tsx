import React, { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { useListFacilities } from '@workspace/api-client-react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Link } from 'wouter';
import { Search, MapPin, Activity } from 'lucide-react';

export default function AdminFacilities() {
  const { t } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  
  const { data: facilities, isLoading } = useListFacilities();

  if (isLoading || !facilities) {
    return (
      <div className="space-y-6 max-w-6xl mx-auto">
        <Skeleton className="h-10 w-48 mb-6" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      </div>
    );
  }

  const filtered = facilities.filter(f => 
    f.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    f.block.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground mb-2">{t('Facilities')}</h1>
          <p className="text-muted-foreground">Browse all Public Health Centers and Community Health Centers.</p>
        </div>
        <div className="relative w-full sm:w-72">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Search className="h-4 w-4 text-muted-foreground" />
          </div>
          <Input 
            className="pl-10 bg-card" 
            placeholder="Search facility or block..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.map(facility => (
          <Link key={facility.id} href={`/admin/facilities/${facility.id}`}>
            <Card className="h-full border-none shadow-sm hover:shadow-md transition-shadow bg-card/50 cursor-pointer group">
              <CardContent className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <Badge variant="outline" className="bg-primary/5 text-primary border-primary/20">
                    {facility.type}
                  </Badge>
                  <Activity className="w-5 h-5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
                <h3 className="text-xl font-bold text-foreground mb-2 group-hover:text-primary transition-colors">{facility.name}</h3>
                <div className="text-sm text-muted-foreground flex items-center mt-auto">
                  <MapPin className="w-4 h-4 mr-1.5 opacity-70" />
                  {facility.block}, {facility.district}
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
        {filtered.length === 0 && (
          <div className="col-span-full py-12 text-center text-muted-foreground bg-card/30 rounded-lg border border-dashed border-border">
            No facilities found matching "{searchTerm}"
          </div>
        )}
      </div>
    </div>
  );
}
