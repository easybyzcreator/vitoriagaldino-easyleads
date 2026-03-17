import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  UserCircle, 
  Users, 
  DollarSign, 
  LogOut, 
  Menu, 
  X,
  ShieldCheck,
  FileText
} from 'lucide-react';
import { auth, db } from '../firebase';
import { collection, query, where, onSnapshot, doc, getDoc } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { cn } from '../lib/utils';
import Footer from './Footer';
import { Representative } from '../types';

interface LayoutProps {
  children: React.ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [urgentCount, setUrgentCount] = useState(0);
  const [userProfile, setUserProfile] = useState<Representative | null>(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const isDemo = localStorage.getItem('demo_mode') === 'true';
    let unsub: () => void = () => {};

    const fetchProfile = async () => {
      if (isDemo) {
        setUserProfile({ role: 'admin' } as any);
        return;
      }
      if (auth.currentUser) {
        const docRef = doc(db, 'representatives', auth.currentUser.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setUserProfile(docSnap.data() as Representative);
        } else if (auth.currentUser.email === 'contato.easybyzcreator@gmail.com') {
          setUserProfile({ role: 'admin' } as any);
        }
      }
    };

    fetchProfile();

    const calculateUrgent = (clientsList: any[]) => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const count = clientsList.filter(c => {
        if (!c.nextActionDate) return false;
        const actionDate = new Date(c.nextActionDate + 'T00:00:00');
        return actionDate <= today;
      }).length;
      setUrgentCount(count);
    };

    if (isDemo) {
      const saved = localStorage.getItem('demo_clients');
      if (saved) {
        calculateUrgent(JSON.parse(saved));
      }
      // Listener for local changes in demo mode
      const handleStorage = () => {
        const updated = localStorage.getItem('demo_clients');
        if (updated) calculateUrgent(JSON.parse(updated));
      };
      window.addEventListener('storage', handleStorage);
      return () => window.removeEventListener('storage', handleStorage);
    } else if (auth.currentUser) {
      const q = query(
        collection(db, 'clients'),
        where('representativeId', '==', auth.currentUser.uid)
      );
      unsub = onSnapshot(q, (snapshot) => {
        calculateUrgent(snapshot.docs.map(doc => doc.data()));
      });
    }

    return () => unsub();
  }, []);

  const menuItems = [
    { name: 'Dashboard', path: '/', icon: LayoutDashboard },
    { name: 'Dados do Representante', path: '/perfil', icon: UserCircle },
    { name: 'Contrato Representante', path: '/contrato', icon: FileText },
    { name: 'Painel de Vendas', path: '/vendas', icon: Users, badge: urgentCount },
    { name: 'Gestão Financeira', path: '/comissoes', icon: DollarSign },
  ];

  const handleLogout = async () => {
    localStorage.removeItem('demo_mode');
    window.dispatchEvent(new CustomEvent('auth-change'));
    await signOut(auth);
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#0A1E29] text-white flex flex-col">
      {/* Mobile Header */}
        <header className="lg:hidden flex items-center justify-between p-4 bg-[#0A1E29] border-b border-[rgba(255,255,255,0.1)]">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 flex items-center justify-center overflow-hidden">
              <img 
                src="https://i.ibb.co/DPkNRS3Y/patitour-2026-03-04-T125131-374.png" 
                alt="Logo" 
                className="w-full h-full object-contain mix-blend-screen filter brightness-125 contrast-125"
                referrerPolicy="no-referrer"
              />
            </div>
            <span className="font-bold text-white">EASY LEADS</span>
          </div>
          <button onClick={() => setIsSidebarOpen(true)}>
            <Menu className="w-6 h-6" />
          </button>
        </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <aside className={cn(
          "fixed inset-y-0 left-0 z-50 w-64 bg-[#0A1E29] border-r border-[rgba(255,255,255,0.1)] transform transition-transform duration-300 lg:relative lg:translate-x-0",
          isSidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}>
          <div className="flex flex-col h-full">
            <div className="p-6 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 flex items-center justify-center overflow-hidden">
                  <img 
                    src="https://i.ibb.co/DPkNRS3Y/patitour-2026-03-04-T125131-374.png" 
                    alt="Logo" 
                    className="w-full h-full object-contain mix-blend-screen filter brightness-125 contrast-125"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <span className="font-bold text-xl text-white">EASY LEADS</span>
              </div>
              <button className="lg:hidden" onClick={() => setIsSidebarOpen(false)}>
                <X className="w-6 h-6" />
              </button>
            </div>

            <nav className="flex-1 px-4 space-y-2 mt-4">
              {menuItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setIsSidebarOpen(false)}
                    className={cn(
                      "flex items-center gap-3 px-4 py-3 rounded-xl transition-all",
                      isActive 
                        ? "bg-[#00E6A8] text-[#0A1E29] font-semibold shadow-[0_10px_15px_-3px_rgba(0,230,168,0.2)]" 
                        : "text-[#999999] hover:text-white hover:bg-[rgba(255,255,255,0.05)]"
                    )}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="flex-1">{item.name}</span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            <div className="p-4 border-t border-[rgba(255,255,255,0.1)]">
              <button 
                onClick={handleLogout}
                className="flex items-center gap-3 px-4 py-3 w-full rounded-xl text-[#F87171] hover:bg-[rgba(248,113,113,0.1)] transition-all"
              >
                <LogOut className="w-5 h-5" />
                Sair
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto bg-[#0A1E29]">
          <div className="p-4 lg:p-8 min-h-full flex flex-col">
            <div className="flex-1">
              {children}
            </div>
            <Footer />
          </div>
        </main>
      </div>

      {/* Overlay */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-[rgba(0,0,0,0.5)] z-40 lg:hidden" 
          onClick={() => setIsSidebarOpen(false)}
        />
      )}
    </div>
  );
}
