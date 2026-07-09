import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import type { Staff, StaffRole } from '@workspace/api-client-react.schemas';

type LanguagePref = 'en' | 'hi';

interface AuthContextType {
  user: Staff | null;
  language: LanguagePref;
  login: (user: Staff) => void;
  logout: () => void;
  setLanguage: (lang: LanguagePref) => void;
  t: (en: string, hi?: string) => string;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const translations: Record<string, Record<string, string>> = {
  'SehatKendra': { hi: 'सेहत केंद्र' },
  'Login': { hi: 'लॉग इन करें' },
  'Phone Number': { hi: 'फ़ोन नंबर' },
  'Enter phone number': { hi: 'फ़ोन नंबर दर्ज करें' },
  'Quick Login (Demo)': { hi: 'त्वरित लॉगिन (डेमो)' },
  'Health Worker': { hi: 'स्वास्थ्य कार्यकर्ता' },
  'Medical Officer': { hi: 'चिकित्सा अधिकारी' },
  'District Admin': { hi: 'ज़िला व्यवस्थापक' },
  'Switch User': { hi: 'उपयोगकर्ता बदलें' },
  'Dashboard': { hi: 'डैशबोर्ड' },
  'Stock': { hi: 'स्टॉक' },
  'Footfall': { hi: 'मरीजों की संख्या' },
  'Beds': { hi: 'बिस्तर' },
  'Alerts': { hi: 'अलर्ट' },
  'Attendance': { hi: 'उपस्थिति' },
  'Facility': { hi: 'सुविधा' },
  'Facilities': { hi: 'सुविधाएं' },
  'Redistribution': { hi: 'पुनर्वितरण' },
  'Overview': { hi: 'अवलोकन' },
  'Home': { hi: 'मुख्य पृष्ठ' },
  'Today': { hi: 'आज' },
  'Syncing...': { hi: 'सिंक हो रहा है...' },
  'Saved': { hi: 'सहेजा गया' },
  'Error': { hi: 'त्रुटि' },
  'Loading...': { hi: 'लोड हो रहा है...' }
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Staff | null>(null);
  const [language, setLanguageState] = useState<LanguagePref>('en');

  useEffect(() => {
    const storedUser = localStorage.getItem('sehatkendra_user');
    if (storedUser) {
      try {
        const parsed = JSON.parse(storedUser);
        setUser(parsed);
        if (parsed.languagePref === 'hi' || parsed.languagePref === 'en') {
          setLanguageState(parsed.languagePref);
        }
      } catch (e) {
        console.error('Failed to parse user', e);
      }
    }
  }, []);

  const login = (staff: Staff) => {
    setUser(staff);
    setLanguageState(staff.languagePref === 'hi' ? 'hi' : 'en');
    localStorage.setItem('sehatkendra_user', JSON.stringify(staff));
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('sehatkendra_user');
  };

  const setLanguage = (lang: LanguagePref) => {
    setLanguageState(lang);
    if (user) {
      const updatedUser = { ...user, languagePref: lang as any };
      setUser(updatedUser);
      localStorage.setItem('sehatkendra_user', JSON.stringify(updatedUser));
    }
  };

  const t = (en: string, hi?: string) => {
    if (language === 'en') return en;
    if (hi) return hi;
    return translations[en]?.hi || en;
  };

  return (
    <AuthContext.Provider value={{ user, language, login, logout, setLanguage, t }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
