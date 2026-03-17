import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import { collection, query, where, onSnapshot, addDoc, updateDoc, deleteDoc, doc, Timestamp } from 'firebase/firestore';
import { Client, SalesStatus, Representative } from '../types';
import { Plus, Search, Filter, Edit2, Trash2, X, Save, ExternalLink, Instagram, Globe, MessageCircle, Users, Upload, AlertCircle, DollarSign } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';

const STATUS_OPTIONS: SalesStatus[] = [
  'Novo lead', 
  'Mensagem enviada', 
  'Aguardando resposta', 
  'Em negociação', 
  'Pediu reuniao com a Pati', 
  'Fechado',
  'Não se interessou'
];

const ACTION_OPTIONS = [
  'Enviar mensagem',
  'Ligar novamente',
  'Mandar e-mail',
  'Fazer reunião',
  'Apresentar proposta',
  'Cobrar resposta',
  'Outro'
];

const getStatusColor = (status: SalesStatus) => {
  switch (status) {
    case 'Fechado': return 'bg-[rgba(0,230,168,0.2)] text-[#00E6A8]';
    case 'Em negociação': return 'bg-[rgba(250,204,21,0.2)] text-[#FACC15]';
    case 'Não se interessou': return 'bg-[rgba(239,68,68,0.2)] text-[#EF4444]';
    case 'Pediu reuniao com a Pati': return 'bg-[rgba(168,85,247,0.2)] text-[#A855F7]';
    default: return 'bg-[rgba(255,255,255,0.1)] text-[rgba(255,255,255,0.6)]';
  }
};

export default function Clients() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'today' | 'overdue' | 'no-action'>('all');
  const [viewMode, setViewMode] = useState<'cards' | 'tasks'>('cards');
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [repProfile, setRepProfile] = useState<Representative | null>(null);
  const [allRepresentatives, setAllRepresentatives] = useState<Representative[]>([]);

  const [formData, setFormData] = useState<Partial<Client>>({
    clientName: '',
    companyName: '',
    instagram: '',
    whatsapp: '',
    site: '',
    logoUrl: '',
    email: '',
    address: '',
    planType: 'mensal',
    currency: 'BRL',
    installmentValue: 0,
    setupFee: 0,
    dueDate: '',
    contractDate: '',
    observations: '',
    status: 'Novo lead',
    nextActionDate: '',
    nextActionDescription: 'Enviar mensagem',
    representativeId: ''
  });

  const [whatsappCountryCode, setWhatsappCountryCode] = useState('+55');
  const [installmentInput, setInstallmentInput] = useState('');
  const [setupFeeInput, setSetupFeeInput] = useState('');

  useEffect(() => {
    if (!auth.currentUser) return;

    // Fetch rep profile
    const fetchRep = async () => {
      const { doc, getDoc, getDocs, collection } = await import('firebase/firestore');
      
      // Se for anônimo, tratamos como admin para ver tudo
      if (auth.currentUser?.isAnonymous) {
        setRepProfile({ role: 'admin', fullName: 'Administrador' } as any);
        const repsSnap = await getDocs(collection(db, 'representatives'));
        setAllRepresentatives(repsSnap.docs.map(d => ({ id: d.id, ...d.data() } as any as Representative)));
        return;
      }

      const docSnap = await getDoc(doc(db, 'representatives', auth.currentUser!.uid));
      const adminEmails = ['contato.easybyzcreator@gmail.com', 'patriciapatitouradventure@gmail.com'];
      
      if (docSnap.exists()) {
        const profile = docSnap.data() as Representative;
        setRepProfile(profile);

        // If admin, fetch all representatives for assignment
        if (profile.role === 'admin' || (auth.currentUser?.email && adminEmails.includes(auth.currentUser.email))) {
          const repsSnap = await getDocs(collection(db, 'representatives'));
          setAllRepresentatives(repsSnap.docs.map(d => ({ id: d.id, ...d.data() } as any as Representative)));
        }
      } else if (auth.currentUser?.email && adminEmails.includes(auth.currentUser.email)) {
        setRepProfile({ role: 'admin' } as any);
        const repsSnap = await getDocs(collection(db, 'representatives'));
        setAllRepresentatives(repsSnap.docs.map(d => ({ id: d.id, ...d.data() } as any as Representative)));
      }
    };
    fetchRep();

    let q;
    const adminEmails = ['contato.easybyzcreator@gmail.com', 'patriciapatitouradventure@gmail.com'];
    if (auth.currentUser.isAnonymous || (auth.currentUser.email && adminEmails.includes(auth.currentUser.email))) {
      q = collection(db, 'clients');
    } else {
      // We need to check role first, but onSnapshot is reactive.
      // Let's use a more dynamic approach.
      q = query(
        collection(db, 'clients'),
        where('representativeId', '==', auth.currentUser.uid)
      );
    }

    const unsub = onSnapshot(q, (snapshot) => {
      setClients(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Client)));
      setLoading(false);
    });

    return unsub;
  }, []);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData({ ...formData, logoUrl: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);

    const parsedInstallment = parseFloat(installmentInput.replace(',', '.')) || 0;
    const parsedSetup = parseFloat(setupFeeInput.replace(',', '.')) || 0;

    if (!auth.currentUser) {
      setIsSubmitting(false);
      return;
    }

    const data = {
      ...formData,
      installmentValue: parsedInstallment,
      setupFee: parsedSetup,
      whatsapp: formData.whatsapp ? `${whatsappCountryCode}${formData.whatsapp.replace(/\D/g, '')}` : '',
      representativeId: formData.representativeId || auth.currentUser.uid,
      createdAt: editingClient?.createdAt || new Date().toISOString()
    };

    // Prevent double country code
    const rawCode = whatsappCountryCode.replace('+', '');
    if (data.whatsapp.startsWith(`${rawCode}${rawCode}`)) {
      data.whatsapp = data.whatsapp.replace(`${rawCode}${rawCode}`, rawCode);
    }

    try {
      if (editingClient?.id) {
        await updateDoc(doc(db, 'clients', editingClient.id), data);
      } else {
        await addDoc(collection(db, 'clients'), data);
      }
      closeModal();
    } catch (err: any) {
      console.error(err);
      alert(`Erro ao salvar no Firebase: ${err.message || 'Verifique suas permissões'}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    await deleteDoc(doc(db, 'clients', deleteId));
    setDeleteId(null);
  };

  const handleDeleteClick = (id: string) => {
    setDeleteId(id);
    setIsPasswordModalOpen(true);
    setPasswordInput('');
  };

  const confirmPasswordAction = async () => {
    if (passwordInput === 'easy1306byz') {
      await confirmDelete();
      setIsPasswordModalOpen(false);
      setPasswordInput('');
    } else {
      alert('Senha incorreta!');
    }
  };

  const sendWhatsAppToPati = (client: Client) => {
    const phone = '18038889018';
    const message = `Pati, tem pedido de solicitação de agendamento de reunião com vc. Lead: ${client.clientName}, Representante: ${repProfile?.fullName || 'Não identificado'}`;
    const url = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank');
  };

  const openModal = (client?: Client) => {
    if (client) {
      setEditingClient(client);
      // Extract country code if present
      let phone = client.whatsapp || '';
      if (phone.startsWith('+55')) {
        setWhatsappCountryCode('+55');
        phone = phone.slice(3);
      } else if (phone.startsWith('+1')) {
        setWhatsappCountryCode('+1');
        phone = phone.slice(2);
      }
      setFormData({ ...client, whatsapp: phone });
      setInstallmentInput(client.installmentValue?.toString().replace('.', ',') || '');
      setSetupFeeInput(client.setupFee?.toString().replace('.', ',') || '');
    } else {
      setEditingClient(null);
      setWhatsappCountryCode('+55');
      setInstallmentInput('');
      setSetupFeeInput('');
      setFormData({
        clientName: '',
        companyName: '',
        instagram: '',
        whatsapp: '',
        site: '',
        logoUrl: '',
        email: '',
        address: '',
        planType: 'mensal',
        currency: 'BRL',
        installmentValue: 0,
        setupFee: 0,
        dueDate: '',
        contractDate: '',
        observations: '',
        status: 'Novo lead',
        nextActionDate: '',
        nextActionDescription: 'Enviar mensagem'
      });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingClient(null);
  };

  const formatInputDate = (value: string) => {
    const digits = value.replace(/\D/g, '');
    if (digits.length <= 2) return digits;
    if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
    return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4, 8)}`;
  };

  const formatPhoneNumber = (value: string, countryCode: string) => {
    const digits = value.replace(/\D/g, '');
    
    // If user typed the country code, remove it from the display input
    let cleanDigits = digits;
    const rawCode = countryCode.replace('+', '');
    if (cleanDigits.startsWith(rawCode)) {
      cleanDigits = cleanDigits.slice(rawCode.length);
    }

    if (countryCode === '+55') {
      if (cleanDigits.length <= 2) return cleanDigits;
      if (cleanDigits.length <= 6) return `(${cleanDigits.slice(0, 2)}) ${cleanDigits.slice(2)}`;
      if (cleanDigits.length <= 10) return `(${cleanDigits.slice(0, 2)}) ${cleanDigits.slice(2, 6)}-${cleanDigits.slice(6)}`;
      return `(${cleanDigits.slice(0, 2)}) ${cleanDigits.slice(2, 7)}-${cleanDigits.slice(7, 11)}`;
    } else {
      if (cleanDigits.length <= 3) return cleanDigits;
      if (cleanDigits.length <= 6) return `(${cleanDigits.slice(0, 3)}) ${cleanDigits.slice(3)}`;
      return `(${cleanDigits.slice(0, 3)}) ${cleanDigits.slice(3, 6)}-${cleanDigits.slice(6, 10)}`;
    }
  };

  const formatPhoneForDisplay = (phone: string) => {
    if (!phone) return 'Não informado';
    if (phone.startsWith('+55')) {
      const digits = phone.slice(3);
      if (digits.length === 11) return `+55 (${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
      if (digits.length === 10) return `+55 (${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
      return phone;
    }
    if (phone.startsWith('+1')) {
      const digits = phone.slice(2);
      if (digits.length === 10) return `+1 (${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
      return phone;
    }
    return phone;
  };

  const dateToISO = (brDate: string) => {
    if (!brDate) return '';
    const [day, month, year] = brDate.split('/');
    if (!day || !month || !year || year.length < 4) return brDate;
    return `${year}-${month}-${day}`;
  };

  const isoToBR = (isoDate: string) => {
    if (!isoDate || !isoDate.includes('-')) return isoDate;
    const [year, month, day] = isoDate.split('-');
    return `${day}/${month}/${year}`;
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

  const getUrgencyColor = (dateStr: string) => {
    if (!dateStr) return 'text-[rgba(255,255,255,0.2)]';
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const actionDate = new Date(dateStr + 'T00:00:00');
    
    if (actionDate < today) return 'text-[#F87171] font-bold';
    if (actionDate.getTime() === today.getTime()) return 'text-[#FACC15] font-bold';
    return 'text-[#00E6A8]';
  };

  const getUrgencyBadge = (dateStr: string) => {
    if (!dateStr) return null;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const actionDate = new Date(dateStr + 'T00:00:00');
    
    if (actionDate < today) return <span className="px-2 py-0.5 bg-[rgba(239,68,68,0.2)] text-[#EF4444] text-[10px] rounded-full">ATRASADO</span>;
    if (actionDate.getTime() === today.getTime()) return <span className="px-2 py-0.5 bg-[rgba(234,179,8,0.2)] text-[#EAB308] text-[10px] rounded-full">HOJE</span>;
    return null;
  };

  const filteredClients = clients
    .filter(c => {
      const matchesSearch = c.clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          c.companyName.toLowerCase().includes(searchTerm.toLowerCase());
      
      if (!matchesSearch) return false;

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const actionDate = c.nextActionDate ? new Date(c.nextActionDate + 'T00:00:00') : null;

      if (filterType === 'today') return actionDate?.getTime() === today.getTime();
      if (filterType === 'overdue') return actionDate && actionDate < today;
      if (filterType === 'no-action') return !c.nextActionDate;
      return true;
    })
    .sort((a, b) => {
      // Prioritize overdue, then today, then future, then no date
      if (!a.nextActionDate && !b.nextActionDate) return 0;
      if (!a.nextActionDate) return 1;
      if (!b.nextActionDate) return -1;
      return a.nextActionDate.localeCompare(b.nextActionDate);
    });

  if (loading) return <div className="flex items-center justify-center h-full">Carregando...</div>;

  return (
    <div className="space-y-8">
      {/* ... (header and search) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">Painel de <span className="text-white">Vendas</span></h1>
          <p className="text-[rgba(255,255,255,0.6)] mt-2">Gerencie seus leads e acompanhe o progresso das negociações.</p>
        </div>
        <div className="flex gap-3">
          <div className="bg-[rgba(255,255,255,0.05)] p-1 rounded-2xl border border-[rgba(255,255,255,0.1)] flex">
            <button 
              onClick={() => setViewMode('cards')}
              className={cn(
                "px-4 py-2 rounded-xl text-xs font-bold transition-all",
                viewMode === 'cards' ? "bg-[rgba(255,255,255,0.1)] text-white" : "text-[rgba(255,255,255,0.4)] hover:text-white"
              )}
            >
              Cards
            </button>
            <button 
              onClick={() => setViewMode('tasks')}
              className={cn(
                "px-4 py-2 rounded-xl text-xs font-bold transition-all",
                viewMode === 'tasks' ? "bg-[rgba(255,255,255,0.1)] text-white" : "text-[rgba(255,255,255,0.4)] hover:text-white"
              )}
            >
              Tarefas
            </button>
          </div>
          <button 
            onClick={() => openModal()}
            className="bg-[#00E6A8] text-[#0A1E29] font-bold px-6 py-3 rounded-2xl flex items-center gap-2 hover:opacity-90 active:scale-95 transition-all shadow-lg shadow-[rgba(0,230,168,0.2)]"
          >
            <Plus className="w-5 h-5" />
            Novo Lead
          </button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[rgba(255,255,255,0.2)]" />
          <input 
            type="text" 
            placeholder="Buscar por nome ou empresa..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-2xl py-3 pl-12 pr-4 text-white focus:outline-none focus:border-[#00E6A8] transition-all"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0">
          <button 
            onClick={() => setFilterType('all')}
            className={cn(
              "px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all border",
              filterType === 'all' ? "bg-[rgba(255,255,255,0.1)] border-[rgba(255,255,255,0.2)] text-white" : "bg-transparent border-[rgba(255,255,255,0.05)] text-[rgba(255,255,255,0.4)] hover:border-[rgba(255,255,255,0.1)]"
            )}
          >
            Todos
          </button>
          <button 
            onClick={() => setFilterType('overdue')}
            className={cn(
              "px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all border",
              filterType === 'overdue' ? "bg-[rgba(239,68,68,0.2)] border-[rgba(239,68,68,0.4)] text-[#F87171]" : "bg-transparent border-[rgba(255,255,255,0.05)] text-[rgba(255,255,255,0.4)] hover:border-[rgba(239,68,68,0.2)]"
            )}
          >
            Atrasados
          </button>
          <button 
            onClick={() => setFilterType('today')}
            className={cn(
              "px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all border",
              filterType === 'today' ? "bg-[rgba(234,179,8,0.2)] border-[rgba(234,179,8,0.4)] text-[#FACC15]" : "bg-transparent border-[rgba(255,255,255,0.05)] text-[rgba(255,255,255,0.4)] hover:border-[rgba(234,179,8,0.2)]"
            )}
          >
            Para Hoje
          </button>
          <button 
            onClick={() => setFilterType('no-action')}
            className={cn(
              "px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all border",
              filterType === 'no-action' ? "bg-[rgba(168,85,247,0.2)] border-[rgba(168,85,247,0.4)] text-[#A78BFA]" : "bg-transparent border-[rgba(255,255,255,0.05)] text-[rgba(255,255,255,0.4)] hover:border-[rgba(168,85,247,0.2)]"
            )}
          >
            Sem Ação
          </button>
        </div>
      </div>

      {viewMode === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredClients.map((client) => (
            <motion.div
              layout
              key={client.id}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-3xl p-6 hover:border-[rgba(0,230,168,0.3)] transition-all group relative overflow-hidden"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl flex items-center justify-center overflow-hidden mix-blend-screen bg-[rgba(255,255,255,0.05)]">
                    {client.logoUrl ? (
                      <img src={client.logoUrl} alt="Logo" className="w-full h-full object-contain" />
                    ) : (
                      <Users className="w-6 h-6 text-[rgba(255,255,255,0.2)]" />
                    )}
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-lg">{client.clientName}</h3>
                    <p className="text-[rgba(255,255,255,0.4)] text-sm">{client.companyName}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => openModal(client)} className="p-2 rounded-xl bg-[rgba(255,255,255,0.05)] text-[rgba(255,255,255,0.4)] hover:text-[#00E6A8] hover:bg-[rgba(0,230,168,0.1)] transition-all">
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button onClick={() => handleDeleteClick(client.id!)} className="p-2 rounded-xl bg-[rgba(255,255,255,0.05)] text-[rgba(255,255,255,0.4)] hover:text-[#F87171] hover:bg-[rgba(248,113,113,0.1)] transition-all">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-3 mb-6">
                <div className="flex items-center gap-3 text-sm text-[rgba(255,255,255,0.6)]">
                  <MessageCircle className="w-4 h-4 text-[#00E6A8]" />
                  {formatPhoneForDisplay(client.whatsapp)}
                </div>
                <div className="flex items-center gap-3 text-sm text-[rgba(255,255,255,0.6)]">
                  <DollarSign className="w-4 h-4 text-[#10B981]" />
                  Parcela: {client.currency === 'BRL' ? 'R$' : '$'} {client.installmentValue?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </div>
                <div className="flex items-center gap-3 text-sm text-[rgba(255,255,255,0.6)]">
                  <Instagram className="w-4 h-4 text-[#00CFFF]" />
                  {client.instagram || 'Não informado'}
                </div>
                <div className="flex items-center gap-3 text-sm text-[rgba(255,255,255,0.6)]">
                  <Globe className="w-4 h-4 text-[#60A5FA]" />
                  {client.site || 'Não informado'}
                </div>
                <div className="flex items-center gap-3 text-sm text-[rgba(255,255,255,0.6)]">
                  <DollarSign className="w-4 h-4 text-[#FACC15]" />
                  Taxa Setup: {client.currency === 'BRL' ? 'R$' : '$'} {client.setupFee?.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </div>
              </div>

              {client.status === 'Pediu reuniao com a Pati' && (
                <button 
                  onClick={() => sendWhatsAppToPati(client)}
                  className="w-full mb-4 py-2 bg-[rgba(168,85,247,0.2)] text-[#A78BFA] rounded-xl text-xs font-bold flex items-center justify-center gap-2 hover:bg-[rgba(168,85,247,0.3)] transition-all"
                >
                  <MessageCircle className="w-4 h-4" />
                  Enviar Mensagem para Pati
                </button>
              )}

              <div className="pt-4 border-t border-[rgba(255,255,255,0.05)] flex items-center justify-between">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-[rgba(255,255,255,0.4)] font-bold mb-1">Status</p>
                  <span className={cn(
                    "text-[10px] uppercase tracking-wider font-bold px-3 py-1 rounded-full",
                    getStatusColor(client.status)
                  )}>
                    {client.status}
                  </span>
                </div>
                <div className="text-right">
                  <div className="flex items-center justify-end gap-2 mb-1">
                    <p className="text-[10px] uppercase tracking-wider text-[rgba(255,255,255,0.4)] font-bold">Próxima Ação</p>
                    {getUrgencyBadge(client.nextActionDate)}
                  </div>
                  <p className={cn("text-xs font-medium", getUrgencyColor(client.nextActionDate))}>
                    {client.nextActionDescription && <span className="block text-[10px] opacity-60">{client.nextActionDescription}</span>}
                    {formatDateForDisplay(client.nextActionDate)}
                  </p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-3xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-[rgba(255,255,255,0.05)] border-b border-[rgba(255,255,255,0.1)]">
                  <th className="px-6 py-4 text-xs font-bold text-[rgba(255,255,255,0.4)] uppercase tracking-wider">Lead / Empresa</th>
                  <th className="px-6 py-4 text-xs font-bold text-[rgba(255,255,255,0.4)] uppercase tracking-wider">Status Atual</th>
                  <th className="px-6 py-4 text-xs font-bold text-[rgba(255,255,255,0.4)] uppercase tracking-wider">Próxima Ação</th>
                  <th className="px-6 py-4 text-xs font-bold text-[rgba(255,255,255,0.4)] uppercase tracking-wider text-right">Ações Rápidas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(255,255,255,0.05)]">
                {filteredClients.map((client) => (
                  <tr key={client.id} className="hover:bg-[rgba(255,255,255,0.05)] transition-all group">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-[rgba(255,255,255,0.05)] flex items-center justify-center overflow-hidden mix-blend-screen">
                          {client.logoUrl ? <img src={client.logoUrl} className="w-full h-full object-contain" /> : <Users className="w-4 h-4 text-[rgba(255,255,255,0.2)]" />}
                        </div>
                        <div>
                          <p className="font-semibold text-white text-sm">{client.clientName}</p>
                          <p className="text-[10px] text-[rgba(255,255,255,0.4)] uppercase tracking-wider">{client.companyName}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={cn(
                        "text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-full",
                        getStatusColor(client.status)
                      )}>
                        {client.status}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col">
                        <div className="flex items-center gap-2">
                          <p className={cn("text-sm font-bold", getUrgencyColor(client.nextActionDate))}>
                            {formatDateForDisplay(client.nextActionDate)}
                          </p>
                          {getUrgencyBadge(client.nextActionDate)}
                        </div>
                        <p className="text-[10px] text-[#00E6A8] font-bold uppercase tracking-wider">
                          {client.nextActionDescription || 'Ação não definida'}
                        </p>
                        <p className="text-[10px] text-[rgba(255,255,255,0.4)] italic truncate max-w-[200px]">
                          {client.observations || 'Sem observações'}
                        </p>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {client.whatsapp && (
                          <a 
                            href={`https://wa.me/${client.whatsapp.replace(/\D/g, '')}`} 
                            target="_blank" 
                            className="p-2 rounded-xl bg-[rgba(0,230,168,0.1)] text-[#00E6A8] hover:bg-[rgba(0,230,168,0.2)] transition-all"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </a>
                        )}
                        <button onClick={() => openModal(client)} className="p-2 rounded-xl bg-[rgba(255,255,255,0.05)] text-[rgba(255,255,255,0.4)] hover:text-white hover:bg-[rgba(255,255,255,0.1)] transition-all">
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDeleteClick(client.id!)} className="p-2 rounded-xl bg-[rgba(255,255,255,0.05)] text-[rgba(255,255,255,0.4)] hover:text-[#F87171] hover:bg-[rgba(248,113,113,0.1)] transition-all">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {filteredClients.length === 0 && (
        <div className="text-center py-20 bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-3xl">
          <Users className="w-12 h-12 text-[rgba(255,255,255,0.1)] mx-auto mb-4" />
          <p className="text-[rgba(255,255,255,0.4)] font-medium">Nenhum lead encontrado com estes filtros.</p>
        </div>
      )}

      {/* Password Modal */}
      <AnimatePresence>
        {isPasswordModalOpen && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => {
                setIsPasswordModalOpen(false);
                setDeleteId(null);
              }}
              className="absolute inset-0 bg-[rgba(0,0,0,0.9)] backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="relative w-full max-w-sm bg-[#0A1E29] border border-[rgba(255,255,255,0.1)] rounded-3xl p-8 shadow-2xl"
            >
              <h3 className="text-xl font-bold text-white mb-4">Confirmar Exclusão</h3>
              <p className="text-[rgba(255,255,255,0.6)] text-sm mb-6">
                Esta ação é permanente. Digite a senha para excluir este lead.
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
                  onClick={() => {
                    setIsPasswordModalOpen(false);
                    setDeleteId(null);
                  }}
                  className="flex-1 px-6 py-3 rounded-2xl border border-[rgba(255,255,255,0.1)] text-white font-bold hover:bg-[rgba(255,255,255,0.05)] transition-all"
                >
                  Cancelar
                </button>
                <button 
                  onClick={confirmPasswordAction}
                  className="flex-1 px-6 py-3 rounded-2xl font-bold bg-[#EF4444] text-white hover:bg-[#DC2626] transition-all shadow-lg shadow-[rgba(239,68,68,0.2)]"
                >
                  Excluir
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Form Modal */}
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
              className="relative w-full max-w-4xl bg-[#0A1E29] border border-[rgba(255,255,255,0.1)] rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            >
              <div className="p-6 border-b border-[rgba(255,255,255,0.1)] flex items-center justify-between bg-[rgba(255,255,255,0.05)]">
                <h2 className="text-xl font-bold text-white">
                  {editingClient ? 'Editar Lead' : 'Novo Lead'}
                </h2>
                <button onClick={closeModal} className="p-2 rounded-xl hover:bg-[rgba(255,255,255,0.1)] transition-all">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-8 overflow-y-auto space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Logo Upload */}
                  <div className="md:col-span-2 flex flex-col items-center gap-4 p-6 border-2 border-dashed border-[rgba(255,255,255,0.1)] rounded-3xl bg-[rgba(255,255,255,0.05)]">
                    <div className="w-24 h-24 rounded-2xl bg-[rgba(255,255,255,0.05)] flex items-center justify-center overflow-hidden mix-blend-screen">
                      {formData.logoUrl ? (
                        <img src={formData.logoUrl} alt="Logo Preview" className="w-full h-full object-contain" />
                      ) : (
                        <Upload className="w-8 h-8 text-[rgba(255,255,255,0.2)]" />
                      )}
                    </div>
                    <div className="text-center">
                      <p className="text-sm font-bold text-white mb-1">Logo da Empresa</p>
                      <p className="text-xs text-[rgba(255,255,255,0.4)] mb-4">Clique para fazer upload da imagem</p>
                      <input 
                        type="file" 
                        accept="image/*"
                        onChange={handleLogoUpload}
                        className="hidden"
                        id="logo-upload"
                      />
                      <label 
                        htmlFor="logo-upload"
                        className="px-6 py-2 bg-[rgba(255,255,255,0.1)] rounded-xl text-xs font-bold text-white hover:bg-[rgba(255,255,255,0.2)] cursor-pointer transition-all"
                      >
                        Selecionar Arquivo
                      </label>
                    </div>
                  </div>

                  {/* Basic Info */}
                  <div className="space-y-4">
                    <h3 className="text-[#00E6A8] text-xs font-bold uppercase tracking-[0.2em]">Informações Básicas</h3>
                    <div className="space-y-2">
                      <label className="text-xs text-[rgba(255,255,255,0.4)] font-bold uppercase">Nome do Cliente</label>
                      <input 
                        type="text" 
                        required
                        value={formData.clientName}
                        onChange={e => setFormData({...formData, clientName: e.target.value})}
                        className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-2xl py-3 px-4 text-white focus:border-[#00E6A8] outline-none transition-all"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs text-[rgba(255,255,255,0.4)] font-bold uppercase">Nome da Empresa</label>
                      <input 
                        type="text" 
                        value={formData.companyName}
                        onChange={e => setFormData({...formData, companyName: e.target.value})}
                        className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-2xl py-3 px-4 text-white focus:border-[#00E6A8] outline-none transition-all"
                      />
                    </div>
                  </div>

                  {/* Contact & Social */}
                  <div className="space-y-4">
                    <h3 className="text-[#00CFFF] text-xs font-bold uppercase tracking-[0.2em]">Contato e Social</h3>
                    <div className="space-y-2">
                      <label className="text-xs text-white/40 font-bold uppercase">WhatsApp</label>
                      <div className="flex gap-2">
                        <select 
                          value={whatsappCountryCode}
                          onChange={e => setWhatsappCountryCode(e.target.value)}
                          className="bg-white/5 border border-white/10 rounded-2xl py-3 px-3 text-white focus:border-[#00E6A8] outline-none transition-all appearance-none text-sm"
                        >
                          <option value="+55" className="bg-[#0A1E29]">+55 (BR)</option>
                          <option value="+1" className="bg-[#0A1E29]">+1 (US)</option>
                        </select>
                        <input 
                          type="text" 
                          value={formData.whatsapp}
                          onChange={e => setFormData({...formData, whatsapp: formatPhoneNumber(e.target.value, whatsappCountryCode)})}
                          placeholder={whatsappCountryCode === '+55' ? "(00) 00000-0000" : "(000) 000-0000"}
                          className="flex-1 bg-white/5 border border-white/10 rounded-2xl py-3 px-4 text-white focus:border-[#00E6A8] outline-none transition-all"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs text-white/40 font-bold uppercase">Instagram</label>
                      <input 
                        type="text" 
                        value={formData.instagram}
                        onChange={e => setFormData({...formData, instagram: e.target.value})}
                        className="w-full bg-white/5 border border-white/10 rounded-2xl py-3 px-4 text-white focus:border-[#00E6A8] outline-none transition-all"
                      />
                    </div>
                  </div>

                  {/* Plan & Status */}
                  <div className="space-y-4 md:col-span-2">
                    <h3 className="text-purple-400 text-xs font-bold uppercase tracking-[0.2em]">Status e Plano</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                      <div className="space-y-2">
                        <label className="text-xs text-white/40 font-bold uppercase">Status da Venda</label>
                        <select 
                          value={formData.status}
                          onChange={e => setFormData({...formData, status: e.target.value as SalesStatus})}
                          className="w-full bg-white/5 border border-white/10 rounded-2xl py-3 px-4 text-white focus:border-[#00E6A8] outline-none transition-all appearance-none"
                        >
                          {STATUS_OPTIONS.map(opt => <option key={opt} value={opt} className="bg-[#0A1E29]">{opt}</option>)}
                        </select>
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs text-white/40 font-bold uppercase">Plano Escolhido</label>
                        <select 
                          value={formData.planType}
                          onChange={e => setFormData({...formData, planType: e.target.value as 'mensal' | 'anual'})}
                          className="w-full bg-white/5 border border-white/10 rounded-2xl py-3 px-4 text-white focus:border-[#00E6A8] outline-none transition-all appearance-none"
                        >
                          <option value="mensal" className="bg-[#0A1E29]">Mensal</option>
                          <option value="anual" className="bg-[#0A1E29]">Anual</option>
                        </select>
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs text-white/40 font-bold uppercase">Moeda</label>
                        <select 
                          value={formData.currency}
                          onChange={e => setFormData({...formData, currency: e.target.value as 'BRL' | 'USD'})}
                          className="w-full bg-white/5 border border-white/10 rounded-2xl py-3 px-4 text-white focus:border-[#00E6A8] outline-none transition-all appearance-none"
                        >
                          <option value="BRL" className="bg-[#0A1E29]">Real (BRL)</option>
                          <option value="USD" className="bg-[#0A1E29]">Dólar (USD)</option>
                        </select>
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs text-white/40 font-bold uppercase">Valor da Parcela</label>
                        <div className="relative">
                          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20 font-bold">
                            {formData.currency === 'BRL' ? 'R$' : '$'}
                          </span>
                          <input 
                            type="text" 
                            value={installmentInput}
                            onChange={e => setInstallmentInput(e.target.value.replace(/[^0-9,]/g, ''))}
                            placeholder="0,00"
                            className="w-full bg-white/5 border border-white/10 rounded-2xl py-3 pl-12 pr-4 text-white focus:border-[#00E6A8] outline-none transition-all"
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs text-white/40 font-bold uppercase">Taxa Setup</label>
                        <div className="relative">
                          <span className="absolute left-4 top-1/2 -translate-y-1/2 text-white/20 font-bold">
                            {formData.currency === 'BRL' ? 'R$' : '$'}
                          </span>
                          <input 
                            type="text" 
                            value={setupFeeInput}
                            onChange={e => setSetupFeeInput(e.target.value.replace(/[^0-9,]/g, ''))}
                            placeholder="0,00"
                            className="w-full bg-white/5 border border-white/10 rounded-2xl py-3 pl-12 pr-4 text-white focus:border-[#00E6A8] outline-none transition-all"
                          />
                        </div>
                      </div>

                      {repProfile?.role === 'admin' && (
                        <div className="space-y-2">
                          <label className="text-xs text-white/40 font-bold uppercase">Atribuir Representante</label>
                          <select 
                            value={formData.representativeId}
                            onChange={e => setFormData({...formData, representativeId: e.target.value})}
                            className="w-full bg-white/5 border border-white/10 rounded-2xl py-3 px-4 text-white focus:border-[#00E6A8] outline-none transition-all appearance-none"
                          >
                            <option value="" className="bg-[#0A1E29]">Selecione um representante</option>
                            {allRepresentatives.map(rep => (
                              <option key={rep.uid} value={rep.uid} className="bg-[#0A1E29]">{rep.fullName}</option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Dates */}
                  <div className="space-y-4 md:col-span-2">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                      <div className="space-y-2">
                        <label className="text-xs text-white/40 font-bold uppercase">Vencimento</label>
                        <input 
                          type="text" 
                          maxLength={10}
                          placeholder="DD/MM/AAAA"
                          value={isoToBR(formData.dueDate || '')}
                          onChange={e => setFormData({...formData, dueDate: dateToISO(formatInputDate(e.target.value))})}
                          className="w-full bg-white/5 border border-white/10 rounded-2xl py-3 px-4 text-white focus:border-[#00E6A8] outline-none transition-all"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs text-white/40 font-bold uppercase">Contrato</label>
                        <input 
                          type="text" 
                          maxLength={10}
                          placeholder="DD/MM/AAAA"
                          value={isoToBR(formData.contractDate || '')}
                          onChange={e => setFormData({...formData, contractDate: dateToISO(formatInputDate(e.target.value))})}
                          className="w-full bg-white/5 border border-white/10 rounded-2xl py-3 px-4 text-white focus:border-[#00E6A8] outline-none transition-all"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs text-white/40 font-bold uppercase">Próxima Ação</label>
                        <input 
                          type="text" 
                          maxLength={10}
                          placeholder="DD/MM/AAAA"
                          value={isoToBR(formData.nextActionDate || '')}
                          onChange={e => setFormData({...formData, nextActionDate: dateToISO(formatInputDate(e.target.value))})}
                          className="w-full bg-white/5 border border-white/10 rounded-2xl py-3 px-4 text-white focus:border-[#00E6A8] outline-none transition-all"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs text-white/40 font-bold uppercase">O que fazer?</label>
                        <select 
                          value={formData.nextActionDescription}
                          onChange={e => setFormData({...formData, nextActionDescription: e.target.value})}
                          className="w-full bg-white/5 border border-white/10 rounded-2xl py-3 px-4 text-white focus:border-[#00E6A8] outline-none transition-all appearance-none"
                        >
                          {ACTION_OPTIONS.map(opt => <option key={opt} value={opt} className="bg-[#0A1E29]">{opt}</option>)}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Observations */}
                  <div className="space-y-4 md:col-span-2">
                    <h3 className="text-white/40 text-xs font-bold uppercase tracking-[0.2em]">Observações</h3>
                    <div className="space-y-2">
                      <textarea 
                        value={formData.observations}
                        onChange={e => setFormData({...formData, observations: e.target.value})}
                        placeholder="Adicione notas importantes sobre este lead..."
                        className="w-full bg-white/5 border border-white/10 rounded-2xl py-3 px-4 text-white focus:border-[#00E6A8] outline-none transition-all min-h-[100px] resize-none"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-4 pt-4">
                  <button 
                    type="button"
                    onClick={closeModal}
                    className="px-8 py-3 rounded-2xl font-bold text-white/60 hover:text-white transition-all"
                  >
                    Cancelar
                  </button>
                  <button 
                    type="submit"
                    disabled={isSubmitting}
                    className="bg-[#00E6A8] text-[#0A1E29] font-bold px-12 py-3 rounded-2xl hover:opacity-90 active:scale-95 transition-all shadow-lg shadow-[#00E6A8]/20 disabled:opacity-50"
                  >
                    {isSubmitting ? 'Salvando...' : editingClient ? 'Salvar Alterações' : 'Cadastrar Lead'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
