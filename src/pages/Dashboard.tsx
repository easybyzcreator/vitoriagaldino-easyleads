import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import { collection, query, where, onSnapshot, getDocs, limit } from 'firebase/firestore';
import { Client, Commission } from '../types';
import { Users, DollarSign, TrendingUp, Clock, AlertCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../lib/utils';

export default function Dashboard() {
  const [clients, setClients] = useState<Client[]>([]);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!auth.currentUser) return;

    const adminEmails = ['contato.easybyzcreator@gmail.com', 'patriciapatitouradventure@gmail.com'];
    const isUserAdmin = auth.currentUser.isAnonymous || (auth.currentUser.email && adminEmails.includes(auth.currentUser.email));

    let qClients, qCommissions;

    if (isUserAdmin) {
      qClients = collection(db, 'clients');
      qCommissions = collection(db, 'commissions');
    } else {
      qClients = query(
        collection(db, 'clients'),
        where('representativeId', '==', auth.currentUser.uid)
      );
      qCommissions = query(
        collection(db, 'commissions'),
        where('representativeId', '==', auth.currentUser.uid)
      );
    }

    const unsubClients = onSnapshot(qClients, (snapshot) => {
      setClients(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Client)));
    });

    const unsubCommissions = onSnapshot(qCommissions, (snapshot) => {
      setCommissions(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Commission)));
      setLoading(false);
    });

    return () => {
      unsubClients();
      unsubCommissions();
    };
  }, []);

  const totalClosed = clients.filter(c => c.status === 'Fechado').length;
  const totalPending = commissions.filter(c => c.status === 'Pendente').length;
  
  const totalPaidBRL = commissions
    .filter(c => c.status === 'Pago' && c.currency === 'BRL')
    .reduce((acc, curr) => acc + curr.commissionValue, 0);
    
  const totalPaidUSD = commissions
    .filter(c => c.status === 'Pago' && c.currency === 'USD')
    .reduce((acc, curr) => acc + curr.commissionValue, 0);

  const urgentActions = clients
    .filter(c => {
      if (!c.nextActionDate) return false;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const actionDate = new Date(c.nextActionDate + 'T00:00:00');
      return actionDate <= today;
    })
    .sort((a, b) => a.nextActionDate!.localeCompare(b.nextActionDate!))
    .slice(0, 3);

  const stats = [
    { name: 'Total de Leads', value: clients.length, icon: Users, color: 'text-blue-400' },
    { name: 'Vendas Fechadas', value: totalClosed, icon: TrendingUp, color: 'text-[#00E6A8]' },
    { name: 'Comissões Pendentes', value: totalPending, icon: Clock, color: 'text-yellow-400' },
    { 
      name: 'Total Pago', 
      value: totalPaidUSD > 0 
        ? `R$ ${totalPaidBRL.toFixed(2)} / $ ${totalPaidUSD.toFixed(2)}`
        : `R$ ${totalPaidBRL.toFixed(2)}`, 
      icon: DollarSign, 
      color: 'text-[#00CFFF]' 
    },
  ];

  if (loading) return <div className="flex items-center justify-center h-full">Carregando...</div>;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-white">Bem-vindo ao <span className="text-white">EASY LEADS</span></h1>
        <p className="text-[rgba(255,255,255,0.6)] mt-2">Aqui está o resumo das suas atividades e resultados.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={stat.name}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className="bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] p-6 rounded-3xl backdrop-blur-sm"
            >
              <div className="flex items-center justify-between mb-4">
                <div className={cn("p-3 rounded-2xl bg-[rgba(255,255,255,0.05)]", stat.color)}>
                  <Icon className="w-6 h-6" />
                </div>
              </div>
              <p className="text-[#666666] text-sm font-medium uppercase tracking-wider">{stat.name}</p>
              <p className="text-2xl font-bold text-white mt-1">{stat.value}</p>
            </motion.div>
          );
        })}
      </div>

      {/* Foco de Hoje */}
      {urgentActions.length > 0 && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-[rgba(239,68,68,0.05)] border border-[rgba(239,68,68,0.2)] rounded-3xl p-6 relative overflow-hidden"
        >
        <div className="absolute top-0 right-0 p-8 opacity-[0.1]">
          <Clock className="w-32 h-32 text-[#EF4444]" />
        </div>
          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-[#EF4444] rounded-xl">
                <AlertCircle className="w-5 h-5 text-white" />
              </div>
              <h2 className="text-xl font-bold text-white">Foco de Hoje <span className="text-[#F87171] text-sm font-normal ml-2">({urgentActions.length} pendências críticas)</span></h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {urgentActions.map((client) => (
                <div key={client.id} className="bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] p-4 rounded-2xl backdrop-blur-md">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-8 h-8 rounded-lg bg-[rgba(255,255,255,0.1)] flex items-center justify-center overflow-hidden mix-blend-screen">
                      {client.logoUrl ? <img src={client.logoUrl} className="w-full h-full object-contain" /> : <Users className="w-4 h-4 text-[rgba(255,255,255,0.2)]" />}
                    </div>
                    <div>
                      <p className="font-bold text-white text-sm truncate max-w-[120px]">{client.clientName}</p>
                      <p className="text-[10px] text-[#666666] uppercase tracking-wider">{client.companyName}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-[#F87171] uppercase tracking-widest">Ação Pendente</span>
                    <span className="text-xs font-bold text-white">
                      {client.nextActionDate?.split('-').reverse().join('/')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-6">
              <button 
                onClick={() => window.location.href = '/vendas'}
                className="text-xs font-bold text-[#999999] hover:text-white transition-all flex items-center gap-2"
              >
                Ver todas as pendências no Painel de Vendas →
              </button>
            </div>
          </div>
        </motion.div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Recent Leads */}
        <div className="bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-3xl p-6">
          <h2 className="text-xl font-bold text-white mb-6">Leads Recentes</h2>
          <div className="space-y-4">
            {clients.slice(0, 5).map((client) => (
              <div key={client.id} className="flex items-center justify-between p-4 rounded-2xl bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.05)]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 flex items-center justify-center overflow-hidden mix-blend-screen">
                    {client.logoUrl ? (
                      <img src={client.logoUrl} alt="Logo" className="w-full h-full object-contain" />
                    ) : (
                      <Users className="w-4 h-4 text-[rgba(255,255,255,0.2)]" />
                    )}
                  </div>
                  <div>
                    <p className="font-semibold text-white">{client.clientName}</p>
                    <p className="text-xs text-[#666666]">{client.companyName}</p>
                  </div>
                </div>
                <span className={cn(
                  "text-[10px] uppercase tracking-wider font-bold px-3 py-1 rounded-full",
                  client.status === 'Fechado' ? "bg-[rgba(0,230,168,0.2)] text-[#00E6A8]" : "bg-[rgba(255,255,255,0.1)] text-[#999999]"
                )}>
                  {client.status}
                </span>
              </div>
            ))}
            {clients.length === 0 && <p className="text-[rgba(255,255,255,0.2)] text-center py-8">Nenhum lead cadastrado.</p>}
          </div>
        </div>

        {/* Recent Commissions */}
        <div className="bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-3xl p-6">
          <h2 className="text-xl font-bold text-white mb-6">Últimas Comissões</h2>
          <div className="space-y-4">
            {commissions.slice(0, 5).map((comm) => (
              <div key={comm.id} className="flex items-center justify-between p-4 rounded-2xl bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.05)]">
                <div>
                  <p className="font-semibold text-white">{comm.clientName}</p>
                  <p className="text-xs text-[#666666]">{comm.paymentDate || 'Data a definir'}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-[#00E6A8]">{comm.currency === 'BRL' ? 'R$' : '$'} {comm.commissionValue.toFixed(2)}</p>
                  <p className={cn(
                    "text-[10px] uppercase tracking-wider font-bold",
                    comm.status === 'Pago' ? "text-[#00CFFF]" : "text-[#FACC15]"
                  )}>
                    {comm.status}
                  </p>
                </div>
              </div>
            ))}
            {commissions.length === 0 && <p className="text-[rgba(255,255,255,0.2)] text-center py-8">Nenhuma comissão registrada.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

