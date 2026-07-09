import React, { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { useLogin, useListStaff } from '@workspace/api-client-react';
import { useLocation } from 'wouter';
import { Phone, ArrowRight, ShieldAlert, Activity } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';

export default function Login() {
  const [phone, setPhone] = useState('');
  const { login, t } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const loginMutation = useLogin({
    mutation: {
      onSuccess: (data) => {
        login(data);
        if (data.role === 'health_worker') setLocation('/hw/home');
        else if (data.role === 'medical_officer') setLocation('/mo/home');
        else if (data.role === 'district_admin') setLocation('/admin/overview');
      },
      onError: () => {
        toast({
          title: 'Login failed',
          description: 'Please check the phone number and try again.',
          variant: 'destructive',
        });
      }
    }
  });

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone) return;
    loginMutation.mutate({ data: { phone } });
  };

  const demoLogin = (demoPhone: string) => {
    loginMutation.mutate({ data: { phone: demoPhone } });
  };

  return (
    <div className="min-h-[100dvh] flex flex-col md:flex-row bg-background">
      <div className="md:w-1/2 bg-primary p-8 flex flex-col justify-center items-start text-primary-foreground">
        <Activity className="w-16 h-16 mb-6 text-secondary" />
        <h1 className="text-4xl md:text-5xl font-bold mb-4">{t('SehatKendra')}</h1>
        <p className="text-lg md:text-xl opacity-90 max-w-md">
          Operational intelligence for public health centers. Trustworthy, real-time, and built for the frontline.
        </p>
      </div>
      <div className="flex-1 p-8 flex flex-col justify-center items-center">
        <div className="w-full max-w-sm space-y-8">
          <div>
            <h2 className="text-3xl font-bold text-foreground mb-2">{t('Login')}</h2>
            <p className="text-muted-foreground">Enter your registered mobile number.</p>
          </div>
          
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <label htmlFor="phone" className="text-sm font-medium">{t('Phone Number')}</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Phone className="h-5 w-5 text-muted-foreground" />
                </div>
                <Input
                  id="phone"
                  type="tel"
                  className="pl-10 h-12 text-lg"
                  placeholder={t('Enter phone number')}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  disabled={loginMutation.isPending}
                />
              </div>
            </div>
            <Button type="submit" className="w-full h-12 text-lg" disabled={loginMutation.isPending || !phone}>
              {loginMutation.isPending ? t('Loading...') : t('Login')}
              <ArrowRight className="ml-2 w-5 h-5" />
            </Button>
          </form>

          <div className="pt-8 border-t border-border">
            <p className="text-sm text-muted-foreground mb-4 font-medium uppercase tracking-wider">{t('Quick Login (Demo)')}</p>
            <div className="space-y-3">
              <Button variant="outline" className="w-full justify-start h-12" onClick={() => demoLogin('9999999991')} disabled={loginMutation.isPending}>
                <span className="w-2 h-2 rounded-full bg-blue-500 mr-3"></span>
                {t('Health Worker')} Demo (9999999991)
              </Button>
              <Button variant="outline" className="w-full justify-start h-12" onClick={() => demoLogin('9999999992')} disabled={loginMutation.isPending}>
                <span className="w-2 h-2 rounded-full bg-emerald-500 mr-3"></span>
                {t('Medical Officer')} Demo (9999999992)
              </Button>
              <Button variant="outline" className="w-full justify-start h-12" onClick={() => demoLogin('9999999993')} disabled={loginMutation.isPending}>
                <span className="w-2 h-2 rounded-full bg-purple-500 mr-3"></span>
                {t('District Admin')} Demo (9999999993)
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
