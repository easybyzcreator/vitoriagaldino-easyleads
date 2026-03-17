import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import { collection, query, where, onSnapshot, doc, getDoc, setDoc, deleteDoc, getDocs } from 'firebase/firestore';
import { Representative, Client, Commission } from '../types';
import { Users, DollarSign, UserPlus, Shield, Trash2, Edit2, CheckCircle, XCircle, Search } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from '../lib/utils';

export default function AdminManagement() {
  const [representatives, setRepresentatives] = useState<Representative[]>([]);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRep, setEditingRep] = useState<Representative | null>(null);
  const [formData, setFormData] = useState<Partial<Representative & { password?: string }>>({
    fullName: '',
    email: '',
    password: '',
    role: 'representative',
    active: true,
    whatsapp: '',
    cpf: '',
    pixKey: ''
  });

  useEffect(() => {
    const unsubReps = onSnapshot(collection(db, 'representatives'), (snapshot) => {
      setRepresentatives(snapshot.docs.map(doc => ({ uid: doc.id, ...doc.data() } as Representative)));
      setLoading(false);
    });

    const unsubComm = onSnapshot(collection(db, 'commissions'), (snapshot) => {
      setCommissions(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Commission)));
    });

    return () => {
      unsubReps();
      unsubComm();
    };
  }, []);

  const handleSaveRep = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      let uid = editingRep?.uid || Math.random().toString(36).substr(2, 9);

      const repData = {
        ...formData,
        uid,
        registrationDate: editingRep?.registrationDate || new Date().toISOString().split('T')[0]
      };
      
      // Removemos a criação de conta no Firebase Auth para respeitar o pedido de "não quero e-mail cadastrado"
      // Os representantes agora são apenas registros no banco de dados para atribuição de leads.
      
      await setDoc(doc(db, 'representatives', uid), repData);

      setIsModalOpen(false);
      setEditingRep(null);
      setFormData({ fullName: '', email: '', password: '', role: 'representative', active: true });
    } catch (err: any) {
      console.error(err);
      alert('Erro ao salvar representante: ' + err.message);
    }
  };

  const toggleRepStatus = async (rep: Representative) => {
    try {
      await setDoc(doc(db, 'representatives', rep.uid), { ...rep, active: !rep.active });
    } catch (err) {
      console.error(err);
    }
  };

  const filteredReps = representatives.filter(r => 
    r.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    r.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalPending = commissions.filter(c => c.status === 'Pendente').reduce((acc, curr) => acc + curr.commissionValue, 0);
  const totalPaid = commissions.filter(c => c.status === 'Pago').reduce((acc, curr) => acc + curr.commissionValue, 0);

  if (loading) return <div className="flex items-center justify-center h-full">Carregando...</div>;

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">Gestão de <span className="text-[#00E6A8]">Equipe</span></h1>
          <p className="text-[rgba(255,255,255,0.6)] mt-2">Cadastre e gerencie seus representantes e acessos.</p>
        </div>
        <button 
          onClick={() => { setEditingRep(null); setFormData({ fullName: '', email: '', password: '', role: 'representative', active: true }); setIsModalOpen(true); }}
          className="bg-[#00E6A8] text-[#0A1E29] font-bold px-6 py-3 rounded-2xl flex items-center gap-2 hover:opacity-90 transition-all shadow-lg shadow-[#00E6A8]/20"
        >
          <UserPlus className="w-5 h-5" />
          Novo Representante
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] p-6 rounded-3xl">
          <p className="text-[rgba(255,255,255,0.4)] text-sm font-medium uppercase tracking-wider">Total Representantes</p>
          <p className="text-2xl font-bold text-white mt-1">{representatives.length}</p>
        </div>
        <div className="bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] p-6 rounded-3xl">
          <p className="text-[rgba(255,255,255,0.4)] text-sm font-medium uppercase tracking-wider">Representantes Ativos</p>
          <p className="text-2xl font-bold text-[#00E6A8] mt-1">{representatives.filter(r => r.active).length}</p>
        </div>
        <div className="bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] p-6 rounded-3xl">
          <p className="text-[rgba(255,255,255,0.4)] text-sm font-medium uppercase tracking-wider">Representantes Inativos</p>
          <p className="text-2xl font-bold text-[#F87171] mt-1">{representatives.filter(r => !r.active).length}</p>
        </div>
      </div>

      {/* Reps List */}
      <div className="bg-white/5 border border-white/10 rounded-3xl overflow-hidden">
        <div className="p-6 border-b border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <h2 className="text-xl font-bold text-white">Equipe de Representantes</h2>
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
            <input 
              type="text"
              placeholder="Buscar por nome ou e-mail..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="bg-white/5 border border-white/10 rounded-xl py-2 pl-10 pr-4 text-sm text-white focus:border-[#00E6A8] outline-none transition-all w-full md:w-64"
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-white/5 text-white/40 text-xs font-bold uppercase tracking-wider">
                <th className="px-6 py-4">Nome</th>
                <th className="px-6 py-4">E-mail</th>
                <th className="px-6 py-4">Função</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredReps.map((rep) => (
                <tr key={rep.uid} className="hover:bg-white/5 transition-all">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-[#00E6A8]/20 flex items-center justify-center">
                        <Users className="w-4 h-4 text-[#00E6A8]" />
                      </div>
                      <span className="font-medium text-white">{rep.fullName}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-white/60">{rep.email}</td>
                  <td className="px-6 py-4">
                    <span className={cn(
                      "text-[10px] font-bold uppercase px-2 py-1 rounded-lg",
                      rep.role === 'admin' ? "bg-purple-500/20 text-purple-400" : "bg-blue-500/20 text-blue-400"
                    )}>
                      {rep.role === 'admin' ? 'Administrador' : 'Representante'}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <button 
                      onClick={() => toggleRepStatus(rep)}
                      className={cn(
                        "flex items-center gap-2 text-xs font-bold",
                        rep.active ? "text-[#00E6A8]" : "text-red-400"
                      )}
                    >
                      {rep.active ? <CheckCircle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                      {rep.active ? 'Ativo' : 'Inativo'}
                    </button>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button 
                        onClick={() => { setEditingRep(rep); setFormData(rep); setIsModalOpen(true); }}
                        className="p-2 rounded-lg bg-white/5 text-white/40 hover:text-[#00E6A8] transition-all"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-[rgba(10,30,41,0.8)] backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-[#0A1E29] border border-[rgba(255,255,255,0.1)] rounded-3xl p-8 w-full max-w-md shadow-2xl"
          >
            <h2 className="text-2xl font-bold text-white mb-6">
              {editingRep ? 'Editar Representante' : 'Novo Representante'}
            </h2>
            <form onSubmit={handleSaveRep} className="space-y-6">
              <div className="space-y-2">
                <label className="text-xs text-[rgba(255,255,255,0.4)] font-bold uppercase">Nome Completo</label>
                <input 
                  type="text" 
                  required
                  value={formData.fullName}
                  onChange={e => setFormData({...formData, fullName: e.target.value})}
                  className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-2xl py-3 px-4 text-white focus:border-[#00E6A8] outline-none transition-all"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs text-[rgba(255,255,255,0.4)] font-bold uppercase">E-mail de Acesso</label>
                <input 
                  type="email" 
                  required
                  value={formData.email}
                  onChange={e => setFormData({...formData, email: e.target.value})}
                  className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-2xl py-3 px-4 text-white focus:border-[#00E6A8] outline-none transition-all"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs text-[rgba(255,255,255,0.4)] font-bold uppercase">Senha de Acesso</label>
                <input 
                  type="text" 
                  required
                  value={formData.password}
                  onChange={e => setFormData({...formData, password: e.target.value})}
                  placeholder="Defina a senha do representante"
                  className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-2xl py-3 px-4 text-white focus:border-[#00E6A8] outline-none transition-all"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs text-[rgba(255,255,255,0.4)] font-bold uppercase">Função</label>
                <select 
                  value={formData.role}
                  onChange={e => setFormData({...formData, role: e.target.value as any})}
                  className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-2xl py-3 px-4 text-white focus:border-[#00E6A8] outline-none transition-all appearance-none"
                >
                  <option value="representative" className="bg-[#0A1E29]">Representante</option>
                  <option value="admin" className="bg-[#0A1E29]">Administrador</option>
                </select>
              </div>
              <div className="flex gap-4 pt-4">
                <button 
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 px-6 py-3 rounded-2xl border border-[rgba(255,255,255,0.1)] text-white font-bold hover:bg-[rgba(255,255,255,0.05)] transition-all"
                >
                  Cancelar
                </button>
                <button 
                  type="submit"
                  className="flex-1 px-6 py-3 rounded-2xl bg-[#00E6A8] text-[#0A1E29] font-bold hover:opacity-90 transition-all"
                >
                  Salvar
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}
