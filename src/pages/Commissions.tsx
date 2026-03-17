import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import { collection, query, where, onSnapshot, addDoc, updateDoc, deleteDoc, doc } from 'firebase/firestore';
import { Commission, Client } from '../types';
import { Plus, Search, Edit2, Trash2, X, DollarSign, Calendar, CheckCircle, Clock } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';

// Helper functions for date formatting
const formatDateToBR = (dateStr: string) => {
  if (!dateStr) return '';
  const [year, month, day] = dateStr.split('-');
  return `${day}/${month}/${year}`;
};

const parseBRDateToISO = (brDate: string) => {
  if (!brDate || brDate.length !== 10) return '';
  const [day, month, year] = brDate.split('/');
  return `${year}-${month}-${day}`;
};

const handleDateMask = (value: string) => {
  const digits = value.replace(/\D/g, '');
  let masked = digits;
  if (digits.length > 2) masked = `${digits.slice(0, 2)}/${digits.slice(2)}`;
  if (digits.length > 4) masked = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4, 8)}`;
  return masked.slice(0, 10);
};

const formatDateForDisplay = (dateStr: string) => {
  if (!dateStr) return 'Sem data';
  try {
    const [year, month, day] = dateStr.split('-');
    if (!year || !month || !day) return dateStr;
    return `${day}/${month}/${year}`;
  } catch (e) {
    return dateStr;
  }
};

export default function Commissions() {
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [passwordAction, setPasswordAction] = useState<{ type: 'edit' | 'delete' | 'create', data: any } | null>(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [editingComm, setEditingComm] = useState<Commission | null>(null);
  const [reps, setReps] = useState<Record<string, string>>({});
  const [isAdmin, setIsAdmin] = useState(false);
  const [selectedRepFilter, setSelectedRepFilter] = useState<string>('all');

  const [formData, setFormData] = useState<Partial<Commission>>({
    clientId: '',
    clientName: '',
    currency: 'BRL',
    commissionValue: 0,
    installmentValue: 0,
    paymentDate: '',
    status: 'Pendente',
    type: 'venda_inicial',
    installmentNumber: 1
  });

  const STATUS_OPTIONS = ['Pendente', 'Pago', 'Cancelado'];

  // State for the masked date input
  const [displayPaymentDate, setDisplayPaymentDate] = useState('');
  const [commissionInput, setCommissionInput] = useState('');
  const [installmentInput, setInstallmentInput] = useState('');

  useEffect(() => {
    if (!auth.currentUser) return;

    const fetchAdminStatus = async () => {
      const { doc, getDoc, getDocs, collection } = await import('firebase/firestore');
      const adminEmails = ['contato.easybyzcreator@gmail.com', 'patriciapatitouradventure@gmail.com'];
      let adminStatus = (auth.currentUser?.email && adminEmails.includes(auth.currentUser.email)) || auth.currentUser?.isAnonymous;
      
      if (!auth.currentUser?.isAnonymous) {
        const docSnap = await getDoc(doc(db, 'representatives', auth.currentUser!.uid));
        if (docSnap.exists() && docSnap.data().role === 'admin') {
          adminStatus = true;
        }
      }
      setIsAdmin(adminStatus);

      if (adminStatus) {
        const repsSnap = await getDocs(collection(db, 'representatives'));
        const repsMap: Record<string, string> = {};
        repsSnap.docs.forEach(d => {
          repsMap[d.id] = d.data().fullName || d.data().email;
        });
        setReps(repsMap);
      }

      let qComm, qClients;
      if (adminStatus) {
        qComm = collection(db, 'commissions');
        qClients = collection(db, 'clients');
      } else {
        qComm = query(
          collection(db, 'commissions'),
          where('representativeId', '==', auth.currentUser!.uid)
        );
        qClients = query(
          collection(db, 'clients'),
          where('representativeId', '==', auth.currentUser!.uid)
        );
      }

      const unsubComm = onSnapshot(qComm, (snapshot) => {
        setCommissions(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Commission)));
        setLoading(false);
      });

      const unsubClients = onSnapshot(qClients, (snapshot) => {
        setClients(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Client)));
      });

      return () => {
        unsubComm();
        unsubClients();
      };
    };

    const cleanupPromise = fetchAdminStatus();
    return () => {
      cleanupPromise.then(cleanup => cleanup?.());
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const selectedClient = clients.find(c => c.id === formData.clientId);
    const parsedCommission = parseFloat(commissionInput.replace(',', '.')) || 0;
    const parsedInstallment = parseFloat(installmentInput.replace(',', '.')) || 0;

    const data = {
      ...formData,
      commissionValue: parsedCommission,
      installmentValue: parsedInstallment,
      clientName: selectedClient?.clientName || '',
      representativeId: auth.currentUser?.uid,
      createdAt: new Date().toISOString(),
      paymentDate: parseBRDateToISO(displayPaymentDate)
    };

    if (!auth.currentUser) return;

    try {
      if (editingComm?.id) {
        await updateDoc(doc(db, 'commissions', editingComm.id), data);
      } else {
        await addDoc(collection(db, 'commissions'), data);
      }
      closeModal();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id: string) => {
    setPasswordAction({ type: 'delete', data: id });
    setIsPasswordModalOpen(true);
  };

  const confirmPasswordAction = async () => {
    if (passwordInput !== 'easy1306byz') {
      alert('Senha incorreta!');
      return;
    }

    if (passwordAction?.type === 'delete') {
      const id = passwordAction.data;
      await deleteDoc(doc(db, 'commissions', id));
    } else if (passwordAction?.type === 'edit') {
      const comm = passwordAction.data;
      setEditingComm(comm);
      setFormData(comm);
      setDisplayPaymentDate(formatDateToBR(comm.paymentDate || ''));
      setCommissionInput(comm.commissionValue?.toString().replace('.', ',') || '');
      setInstallmentInput(comm.installmentValue?.toString().replace('.', ',') || '');
      setIsModalOpen(true);
    } else if (passwordAction?.type === 'create') {
      setEditingComm(null);
      setCommissionInput('');
      setInstallmentInput('');
      setFormData({
        clientId: '',
        clientName: '',
        currency: 'BRL',
        commissionValue: 0,
        installmentValue: 0,
        paymentDate: '',
        status: 'Pendente',
        type: 'venda_inicial',
        installmentNumber: 1
      });
      setDisplayPaymentDate('');
      setIsModalOpen(true);
    }

    setIsPasswordModalOpen(false);
    setPasswordInput('');
    setPasswordAction(null);
  };

  const openModal = (comm?: Commission) => {
    if (comm) {
      setPasswordAction({ type: 'edit', data: comm });
    } else {
      setPasswordAction({ type: 'create', data: null });
    }
    setIsPasswordModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingComm(null);
  };

  const filteredCommissions = commissions
    .filter(comm => {
      if (selectedRepFilter === 'all') return true;
      return comm.representativeId === selectedRepFilter;
    })
    .sort((a, b) => {
      // Priority 1: Status (Pendente first)
      if (a.status === 'Pendente' && b.status === 'Pago') return -1;
      if (a.status === 'Pago' && b.status === 'Pendente') return 1;

      // Priority 2: Date
      const dateA = a.paymentDate || '9999-99-99';
      const dateB = b.paymentDate || '9999-99-99';

      if (a.status === 'Pendente') {
        // For Pendente: Closest to today or overdue first (ascending)
        return dateA.localeCompare(dateB);
      } else {
        // For Pago: Most recent first (descending)
        return dateB.localeCompare(dateA);
      }
    });

  if (loading) return <div className="flex items-center justify-center h-full">Carregando...</div>;

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">
            {isAdmin ? 'Gestão' : 'Minhas'} <span className="text-[#00E6A8]">{isAdmin ? 'Financeira' : 'Comissões'}</span>
          </h1>
          <p className="text-[rgba(255,255,255,0.6)] mt-2">
            {isAdmin ? 'Controle total de pagamentos e comissões da equipe.' : 'Acompanhe seus ganhos e status de pagamento.'}
          </p>
        </div>
        <div className="flex items-center gap-4">
          {isAdmin && (
            <select 
              value={selectedRepFilter}
              onChange={e => setSelectedRepFilter(e.target.value)}
              className="bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-2xl py-3 px-4 text-white focus:border-[#00E6A8] outline-none transition-all appearance-none text-sm"
            >
              <option value="all" className="bg-[#0A1E29]">Todos Representantes</option>
              {Object.entries(reps).map(([id, name]) => (
                <option key={id} value={id} className="bg-[#0A1E29]">{name}</option>
              ))}
            </select>
          )}
          <button 
            onClick={() => openModal()}
            className="bg-[#00E6A8] text-[#0A1E29] font-bold px-6 py-3 rounded-2xl flex items-center gap-2 hover:opacity-90 active:scale-95 transition-all shadow-lg shadow-[rgba(0,230,168,0.2)]"
          >
            <Plus className="w-5 h-5" />
            Registrar Comissão
          </button>
        </div>
      </div>

      <div className="bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-[rgba(255,255,255,0.05)] border-b border-[rgba(255,255,255,0.1)]">
                <th className="px-6 py-4 text-xs font-bold text-[rgba(255,255,255,0.4)] uppercase tracking-wider">Cliente</th>
                {isAdmin && <th className="px-6 py-4 text-xs font-bold text-[rgba(255,255,255,0.4)] uppercase tracking-wider">Representante</th>}
                <th className="px-6 py-4 text-xs font-bold text-[rgba(255,255,255,0.4)] uppercase tracking-wider">Tipo</th>
                <th className="px-6 py-4 text-xs font-bold text-[rgba(255,255,255,0.4)] uppercase tracking-wider">Valor Parcela</th>
                <th className="px-6 py-4 text-xs font-bold text-[rgba(255,255,255,0.4)] uppercase tracking-wider">Comissão</th>
                <th className="px-6 py-4 text-xs font-bold text-[rgba(255,255,255,0.4)] uppercase tracking-wider">Previsão Pagto</th>
                <th className="px-6 py-4 text-xs font-bold text-[rgba(255,255,255,0.4)] uppercase tracking-wider">Status</th>
                <th className="px-6 py-4 text-xs font-bold text-[rgba(255,255,255,0.4)] uppercase tracking-wider text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(255,255,255,0.05)]">
              {filteredCommissions.map((comm) => (
                <tr key={comm.id} className="hover:bg-[rgba(255,255,255,0.05)] transition-all group">
                  <td className="px-6 py-4">
                    <p className="font-semibold text-white">{comm.clientName}</p>
                  </td>
                  {isAdmin && (
                    <td className="px-6 py-4 text-[rgba(255,255,255,0.6)] text-sm">
                      {reps[comm.representativeId] || 'Desconhecido'}
                    </td>
                  )}
                  <td className="px-6 py-4">
                    <div className="flex flex-col">
                      <span className="text-xs font-bold text-[rgba(255,255,255,0.6)] uppercase">
                        {comm.type === 'recorrencia' ? 'Recorrência' : 'Venda Inicial'}
                      </span>
                      {comm.type === 'venda_inicial' && (
                        <span className="text-[10px] text-[#00E6A8] uppercase font-bold">
                          {comm.installmentNumber}ª Parcela
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-[rgba(255,255,255,0.6)]">
                    {comm.currency === 'BRL' ? 'R$' : '$'} {comm.installmentValue.toFixed(2)}
                  </td>
                  <td className="px-6 py-4">
                    <p className="font-bold text-[#00E6A8]">{comm.currency === 'BRL' ? 'R$' : '$'} {comm.commissionValue.toFixed(2)}</p>
                  </td>
                  <td className="px-6 py-4">
                    <span className={cn(
                      "text-sm font-medium",
                      comm.status === 'Pendente' && comm.paymentDate && new Date(comm.paymentDate + 'T23:59:59') <= new Date() 
                        ? "text-[#EF4444] font-bold" 
                        : "text-[rgba(255,255,255,0.6)]"
                    )}>
                      {formatDateForDisplay(comm.paymentDate)}
                    </span>
                  </td>
                      <td className="px-6 py-4">
                        <span className={cn(
                          "flex items-center gap-2 text-xs font-bold uppercase tracking-wider",
                          comm.status === 'Pago' ? "text-[#00CFFF]" : 
                          comm.status === 'Cancelado' ? "text-[#EF4444]" : "text-[#FACC15]"
                        )}>
                          {comm.status === 'Pago' ? <CheckCircle className="w-4 h-4" /> : 
                           comm.status === 'Cancelado' ? <X className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                          {comm.status}
                        </span>
                      </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button onClick={() => openModal(comm)} className="p-2 rounded-xl bg-[rgba(255,255,255,0.1)] text-[rgba(255,255,255,0.7)] hover:text-[#00E6A8] hover:bg-[rgba(0,230,168,0.2)] transition-all">
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDelete(comm.id!)} className="p-2 rounded-xl bg-[rgba(255,255,255,0.1)] text-[rgba(255,255,255,0.7)] hover:text-[#F87171] hover:bg-[rgba(248,113,113,0.2)] transition-all">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {commissions.length === 0 && (
                <tr>
                  <td colSpan={isAdmin ? 8 : 7} className="px-6 py-20 text-center text-[rgba(255,255,255,0.2)]">
                    Nenhuma comissão registrada.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeModal}
              className="absolute inset-0 bg-[rgba(0,0,0,0.8)] backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-2xl bg-[#0A1E29] border border-[rgba(255,255,255,0.1)] rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-[rgba(255,255,255,0.1)] flex items-center justify-between bg-[rgba(255,255,255,0.05)]">
                <h2 className="text-xl font-bold text-white">
                  {editingComm ? 'Editar Comissão' : 'Registrar Comissão'}
                </h2>
                <button onClick={closeModal} className="p-2 rounded-xl hover:bg-[rgba(255,255,255,0.1)] transition-all">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-8 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2 md:col-span-2">
                    <label className="text-xs text-[rgba(255,255,255,0.4)] font-bold uppercase">Cliente</label>
                    <select 
                      required
                      value={formData.clientId}
                      onChange={e => setFormData({...formData, clientId: e.target.value})}
                      className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-2xl py-3 px-4 text-white focus:border-[#00E6A8] outline-none transition-all appearance-none"
                    >
                      <option value="" className="bg-[#0A1E29]">Selecione um cliente</option>
                      {clients.map(c => <option key={c.id} value={c.id} className="bg-[#0A1E29]">{c.clientName}</option>)}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs text-[rgba(255,255,255,0.4)] font-bold uppercase">Tipo de Comissão</label>
                    <select 
                      value={formData.type}
                      onChange={e => setFormData({...formData, type: e.target.value as any})}
                      className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-2xl py-3 px-4 text-white focus:border-[#00E6A8] outline-none transition-all appearance-none"
                    >
                      <option value="venda_inicial" className="bg-[#0A1E29]">Venda Inicial</option>
                      <option value="recorrencia" className="bg-[#0A1E29]">Recorrência (Mensal)</option>
                    </select>
                  </div>

                  {formData.type === 'venda_inicial' && (
                    <div className="space-y-2">
                      <label className="text-xs text-[rgba(255,255,255,0.4)] font-bold uppercase">Parcela da Venda</label>
                      <select 
                        value={formData.installmentNumber}
                        onChange={e => setFormData({...formData, installmentNumber: parseInt(e.target.value)})}
                        className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-2xl py-3 px-4 text-white focus:border-[#00E6A8] outline-none transition-all appearance-none"
                      >
                        <option value={1} className="bg-[#0A1E29]">1ª Parcela</option>
                        <option value={2} className="bg-[#0A1E29]">2ª Parcela</option>
                      </select>
                    </div>
                  )}

                  <div className="space-y-2">
                    <label className="text-xs text-[rgba(255,255,255,0.4)] font-bold uppercase">Moeda</label>
                    <select 
                      value={formData.currency}
                      onChange={e => setFormData({...formData, currency: e.target.value as 'BRL' | 'USD'})}
                      className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-2xl py-3 px-4 text-white focus:border-[#00E6A8] outline-none transition-all appearance-none"
                    >
                      <option value="BRL" className="bg-[#0A1E29]">Real (BRL)</option>
                      <option value="USD" className="bg-[#0A1E29]">Dólar (USD)</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs text-[rgba(255,255,255,0.4)] font-bold uppercase">Status do Pagamento</label>
                    <select 
                      value={formData.status}
                      onChange={e => setFormData({...formData, status: e.target.value as any})}
                      className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-2xl py-3 px-4 text-white focus:border-[#00E6A8] outline-none transition-all appearance-none"
                    >
                      {STATUS_OPTIONS.map(opt => (
                        <option key={opt} value={opt} className="bg-[#0A1E29]">{opt}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs text-[rgba(255,255,255,0.4)] font-bold uppercase">Valor da Parcela</label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[rgba(255,255,255,0.2)] font-bold">
                        {formData.currency === 'BRL' ? 'R$' : '$'}
                      </span>
                      <input 
                        type="text" 
                        value={installmentInput}
                        onChange={e => setInstallmentInput(e.target.value.replace(/[^0-9,]/g, ''))}
                        placeholder="0,00"
                        className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-2xl py-3 pl-12 pr-4 text-white focus:border-[#00E6A8] outline-none transition-all"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs text-[rgba(255,255,255,0.4)] font-bold uppercase">Valor da Comissão</label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#00E6A8] font-bold">
                        {formData.currency === 'BRL' ? 'R$' : '$'}
                      </span>
                      <input 
                        type="text" 
                        value={commissionInput}
                        onChange={e => setCommissionInput(e.target.value.replace(/[^0-9,]/g, ''))}
                        placeholder="0,00"
                        className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(0,230,168,0.3)] rounded-2xl py-3 pl-12 pr-4 text-white focus:border-[#00E6A8] outline-none transition-all"
                      />
                    </div>
                  </div>

                  <div className="space-y-2 md:col-span-2">
                    <label className="text-xs text-[rgba(255,255,255,0.4)] font-bold uppercase">
                      {formData.type === 'recorrencia' 
                        ? 'Dia do Vencimento (Ex: 10)' 
                        : 'Data Prevista de Pagamento (DD/MM/AAAA)'}
                    </label>
                    <input 
                      type="text" 
                      value={displayPaymentDate}
                      onChange={e => {
                        if (formData.type === 'recorrencia') {
                          const val = e.target.value.replace(/\D/g, '').slice(0, 2);
                          const day = parseInt(val);
                          if (day > 31) return;
                          setDisplayPaymentDate(val);
                          
                          if (val) {
                            const now = new Date();
                            const year = now.getFullYear();
                            const month = String(now.getMonth() + 1).padStart(2, '0');
                            const dayStr = val.padStart(2, '0');
                            setFormData({...formData, paymentDate: `${year}-${month}-${dayStr}`});
                          }
                        } else {
                          setDisplayPaymentDate(handleDateMask(e.target.value));
                        }
                      }}
                      placeholder={formData.type === 'recorrencia' ? 'Ex: 10' : 'DD/MM/AAAA'}
                      className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-2xl py-3 px-4 text-white focus:border-[#00E6A8] outline-none transition-all"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-4 pt-4">
                  <button 
                    type="button"
                    onClick={closeModal}
                    className="px-8 py-3 rounded-2xl font-bold text-[rgba(255,255,255,0.6)] hover:text-white transition-all"
                  >
                    Cancelar
                  </button>
                  <button 
                    type="submit"
                    className="bg-[#00E6A8] text-[#0A1E29] font-bold px-12 py-3 rounded-2xl hover:opacity-90 active:scale-95 transition-all shadow-lg shadow-[rgba(0,230,168,0.2)]"
                  >
                    {editingComm ? 'Salvar Alterações' : 'Registrar Comissão'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Password Modal */}
      <AnimatePresence>
        {isPasswordModalOpen && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsPasswordModalOpen(false)}
              className="absolute inset-0 bg-[rgba(0,0,0,0.8)] backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="relative w-full max-w-sm bg-[#0A1E29] border border-[rgba(255,255,255,0.1)] rounded-3xl p-8 shadow-2xl"
            >
              <h3 className="text-xl font-bold text-white mb-4">
                {passwordAction?.type === 'delete' ? 'Confirmar Exclusão' : 'Acesso Restrito'}
              </h3>
              <p className="text-[rgba(255,255,255,0.6)] text-sm mb-6">
                {passwordAction?.type === 'delete' 
                  ? 'Esta ação é permanente. Digite a senha para excluir esta comissão.' 
                  : 'Digite a senha para autorizar esta ação.'}
              </p>
              <input 
                type="password" 
                autoFocus
                value={passwordInput}
                onChange={e => setPasswordInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && confirmPasswordAction()}
                placeholder="Digite a senha..."
                className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-2xl py-3 px-4 text-white focus:border-[#00E6A8] outline-none transition-all mb-6"
              />
              <div className="flex gap-4">
                <button 
                  onClick={() => setIsPasswordModalOpen(false)}
                  className="flex-1 px-6 py-3 rounded-2xl border border-[rgba(255,255,255,0.1)] text-white font-bold hover:bg-[rgba(255,255,255,0.05)] transition-all"
                >
                  Cancelar
                </button>
                <button 
                  onClick={confirmPasswordAction}
                  className={cn(
                    "flex-1 px-6 py-3 rounded-2xl font-bold hover:opacity-90 transition-all",
                    passwordAction?.type === 'delete' ? "bg-[#EF4444] text-white" : "bg-[#00E6A8] text-[#0A1E29]"
                  )}
                >
                  {passwordAction?.type === 'delete' ? 'Excluir' : 'Confirmar'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
