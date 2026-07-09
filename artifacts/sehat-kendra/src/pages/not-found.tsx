import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { AlertCircle } from 'lucide-react';
import { useLocation } from 'wouter';

export default function NotFound() {
  const [, setLocation] = useLocation();

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="max-w-md w-full border-none shadow-lg">
        <CardContent className="pt-6 flex flex-col items-center text-center">
          <AlertCircle className="w-16 h-16 text-muted-foreground mb-4" />
          <h1 className="text-2xl font-bold mb-2">Page Not Found</h1>
          <p className="text-muted-foreground mb-6">
            The page you are looking for doesn't exist or you don't have access to it.
          </p>
          <Button onClick={() => setLocation('/')} className="w-full">
            Return to Safety
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
