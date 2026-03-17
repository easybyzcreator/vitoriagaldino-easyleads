/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth } from './firebase';
import { useState, useEffect } from 'react';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import RepresentativeProfile from './pages/RepresentativeProfile';
import Clients from './pages/Clients';
import Commissions from './pages/Commissions';
import Contract from './pages/Contract';
import AdminManagement from './pages/AdminManagement';
import { doc, getDoc } from 'firebase/firestore';
import { db } from './firebase';
import { Representative } from './types';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<Representative | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkAuth = async (firebaseUser: User | null) => {
      if (firebaseUser) {
        setUser(firebaseUser);
        
        // Se for usuário anônimo (entrou com a senha 1309), damos permissão total
        if (firebaseUser.isAnonymous) {
          setUserProfile({ role: 'admin', fullName: 'Administrador' } as any);
          setLoading(false);
          return;
        }

        try {
          const docRef = doc(db, 'representatives', firebaseUser.uid);
          const docSnap = await getDoc(docRef);
          const adminEmails = ['contato.easybyzcreator@gmail.com', 'patriciapatitouradventure@gmail.com'];
          
          if (docSnap.exists()) {
            setUserProfile(docSnap.data() as Representative);
          } else if (firebaseUser.email && adminEmails.includes(firebaseUser.email)) {
            setUserProfile({ role: 'admin' } as any);
          }
        } catch (err) {
          console.error('Erro ao buscar perfil:', err);
          // Se der erro de permissão mas for admin por email, ainda damos acesso
          const adminEmails = ['contato.easybyzcreator@gmail.com', 'patriciapatitouradventure@gmail.com'];
          if (firebaseUser.email && adminEmails.includes(firebaseUser.email)) {
            setUserProfile({ role: 'admin' } as any);
          }
        }
      } else {
        setUser(null);
        setUserProfile(null);
      }
      setLoading(false);
    };

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      checkAuth(user);
    });

    return () => {
      unsubscribe();
    };
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0A1E29] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <img 
            src="https://i.ibb.co/vxyvQqwB/patitour-2026-03-10-T173311-633.png" 
            alt="Logo" 
            className="w-16 h-16 animate-pulse"
          />
          <div className="w-48 h-1 bg-white/10 rounded-full overflow-hidden">
            <div className="w-1/2 h-full bg-[#00E6A8] animate-[loading_1.5s_ease-in-out_infinite]" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route 
          path="/login" 
          element={!user ? <Login /> : <Navigate to="/" />} 
        />
        
        <Route 
          path="/" 
          element={user ? <Layout><Dashboard /></Layout> : <Navigate to="/login" />} 
        />
        
        <Route 
          path="/perfil" 
          element={user ? <Layout><RepresentativeProfile /></Layout> : <Navigate to="/login" />} 
        />
        
        <Route 
          path="/vendas" 
          element={user ? <Layout><Clients /></Layout> : <Navigate to="/login" />} 
        />
        
        <Route 
          path="/comissoes" 
          element={user ? <Layout><Commissions /></Layout> : <Navigate to="/login" />} 
        />

        <Route 
          path="/contrato" 
          element={user ? <Layout><Contract /></Layout> : <Navigate to="/login" />} 
        />

        <Route 
          path="/admin/equipe" 
          element={user && userProfile?.role === 'admin' ? <Layout><AdminManagement /></Layout> : <Navigate to="/" />} 
        />

        <Route 
          path="/admin/financeiro" 
          element={user && userProfile?.role === 'admin' ? <Layout><Commissions /></Layout> : <Navigate to="/" />} 
        />

        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </BrowserRouter>
  );
}

