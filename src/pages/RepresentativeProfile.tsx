import React, { useState, useEffect } from 'react';
import { db, auth } from '../firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { Representative } from '../types';
import { Save, User, Mail, Phone, MapPin, Calendar, CreditCard, Upload, Lock, Unlock, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function RepresentativeProfile() {
  const [profile, setProfile] = useState<Representative>({
    uid: '',
    registrationDate: new Date().toISOString().split('T')[0],
    fullName: '',
    cpf: '',
    address: '',
    birthDate: '',
    pixKey: '',
    whatsapp: '',
    email: '',
    instagram: '',
    currencyPreference: 'BRL',
    role: 'representative',
    active: true
  });
  const [whatsappCountryCode, setWhatsappCountryCode] = useState('+55');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [isLocked, setIsLocked] = useState(true);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [password, setPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');

  useEffect(() => {
    if (!auth.currentUser) return;

    const fetchProfile = async () => {
      const docRef = doc(db, 'representatives', auth.currentUser!.uid);
      const docSnap = await getDoc(docRef);
      
      if (docSnap.exists()) {
        const data = docSnap.data() as Representative;
        let phone = data.whatsapp || '';
        if (phone.startsWith('+55')) {
          setWhatsappCountryCode('+55');
          phone = phone.slice(3);
        } else if (phone.startsWith('+1')) {
          setWhatsappCountryCode('+1');
          phone = phone.slice(2);
        }
        setProfile({ ...data, whatsapp: phone });
      } else {
        setProfile(prev => ({ ...prev, uid: auth.currentUser!.uid, email: auth.currentUser!.email || '' }));
      }
      setLoading(false);
    };

    fetchProfile();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    
    const dataToSave = {
      ...profile,
      whatsapp: profile.whatsapp ? `${whatsappCountryCode}${profile.whatsapp.replace(/\D/g, '')}` : ''
    };

    // Prevent double country code
    const rawCode = whatsappCountryCode.replace('+', '');
    if (dataToSave.whatsapp.startsWith(`${rawCode}${rawCode}`)) {
      dataToSave.whatsapp = dataToSave.whatsapp.replace(`${rawCode}${rawCode}`, rawCode);
    }

    try {
      await setDoc(doc(db, 'representatives', auth.currentUser!.uid), dataToSave);
      setMessage('Dados salvos com sucesso!');
      setTimeout(() => setMessage(''), 3000);
    } catch (err) {
      console.error(err);
      setMessage('Erro ao salvar dados.');
    } finally {
      setSaving(false);
    }
  };

  const formatInputDate = (value: string) => {
    // Remove non-digits
    const digits = value.replace(/\D/g, '');
    if (digits.length <= 2) return digits;
    if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
    return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4, 8)}`;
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

  const formatCPF = (value: string) => {
    const digits = value.replace(/\D/g, '');
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
    if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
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

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isLocked) return;
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setProfile({ ...profile, photoUrl: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleUnlock = () => {
    if (password === 'easy1306byz') {
      setIsLocked(false);
      setShowPasswordModal(false);
      setPassword('');
      setPasswordError('');
    } else {
      setPasswordError('Senha incorreta');
    }
  };

  if (loading) return <div className="flex items-center justify-center h-full">Carregando...</div>;

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">Dados do <span className="text-white">Representante</span></h1>
          <p className="text-white/60 mt-2">Mantenha suas informações de contato e pagamento atualizadas.</p>
        </div>
        <button
          type="button"
          onClick={() => isLocked ? setShowPasswordModal(true) : setIsLocked(true)}
          className={cn(
            "flex items-center gap-2 px-6 py-2 rounded-xl font-bold transition-all",
            isLocked 
              ? "bg-white/5 text-white/60 hover:bg-white/10" 
              : "bg-orange-500/20 text-orange-500 border border-orange-500/30"
          )}
        >
          {isLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
          {isLocked ? 'Editar Restrito' : 'Bloquear Edição'}
        </button>
      </div>

      <motion.form 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        onSubmit={handleSave} 
        className={cn(
          "bg-white/5 border border-white/10 rounded-3xl p-8 space-y-8 transition-all",
          !isLocked && "ring-2 ring-orange-500/50"
        )}
      >
        {/* Photo Upload */}
        <div className="flex flex-col items-center gap-4 p-6 border-2 border-dashed border-white/10 rounded-3xl bg-white/5">
          <div className="w-32 h-32 rounded-full bg-white/5 flex items-center justify-center overflow-hidden border-2 border-white/10">
            {profile.photoUrl ? (
              <img src={profile.photoUrl} alt="Foto do Representante" className="w-full h-full object-cover" />
            ) : (
              <User className="w-12 h-12 text-white/20" />
            )}
          </div>
          <div className="text-center">
            <p className="text-sm font-bold text-white mb-1">Foto do Representante</p>
            <p className="text-xs text-white/40 mb-4">Clique para fazer upload da sua foto</p>
            <input 
              type="file" 
              accept="image/*"
              onChange={handlePhotoUpload}
              className="hidden"
              id="photo-upload"
              disabled={isLocked}
            />
            <label 
              htmlFor={isLocked ? "" : "photo-upload"}
              className={cn(
                "px-6 py-2 bg-white/10 rounded-xl text-xs font-bold text-white transition-all inline-flex items-center gap-2",
                isLocked ? "cursor-not-allowed opacity-50" : "hover:bg-white/20 cursor-pointer"
              )}
            >
              <Upload className="w-4 h-4" />
              Selecionar Foto
            </label>
          </div>
        </div>

        <div className={cn("grid grid-cols-1 md:grid-cols-2 gap-6", isLocked && "pointer-events-none opacity-80")}>
          <div className="space-y-2">
            <label className="text-xs font-semibold text-white/40 uppercase tracking-wider ml-1">Data de Cadastro (DD/MM/AAAA)</label>
            <div className="relative">
              <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/20" />
              <input 
                type="text" 
                maxLength={10}
                placeholder="DD/MM/AAAA"
                value={isoToBR(profile.registrationDate)}
                onChange={e => setProfile({...profile, registrationDate: dateToISO(formatInputDate(e.target.value))})}
                className="w-full bg-white/5 border border-white/10 rounded-2xl py-3 pl-12 pr-4 text-white focus:outline-none focus:border-[#00E6A8] transition-all"
                disabled={isLocked}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-white/40 uppercase tracking-wider ml-1">Nome Completo</label>
            <div className="relative">
              <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/20" />
              <input 
                type="text" 
                value={profile.fullName}
                onChange={e => setProfile({...profile, fullName: e.target.value})}
                placeholder="Seu nome completo"
                className="w-full bg-white/5 border border-white/10 rounded-2xl py-3 pl-12 pr-4 text-white focus:outline-none focus:border-[#00E6A8] transition-all"
                required
                disabled={isLocked}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-white/40 uppercase tracking-wider ml-1">CPF</label>
            <div className="relative">
              <CreditCard className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/20" />
              <input 
                type="text" 
                value={formatCPF(profile.cpf)}
                onChange={e => setProfile({...profile, cpf: formatCPF(e.target.value)})}
                placeholder="000.000.000-00"
                maxLength={14}
                className="w-full bg-white/5 border border-white/10 rounded-2xl py-3 pl-12 pr-4 text-white focus:outline-none focus:border-[#00E6A8] transition-all"
                disabled={isLocked}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-white/40 uppercase tracking-wider ml-1">Data de Nascimento (DD/MM/AAAA)</label>
            <div className="relative">
              <Calendar className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/20" />
              <input 
                type="text" 
                maxLength={10}
                placeholder="DD/MM/AAAA"
                value={isoToBR(profile.birthDate)}
                onChange={e => setProfile({...profile, birthDate: dateToISO(formatInputDate(e.target.value))})}
                className="w-full bg-white/5 border border-white/10 rounded-2xl py-3 pl-12 pr-4 text-white focus:outline-none focus:border-[#00E6A8] transition-all"
                disabled={isLocked}
              />
            </div>
          </div>

          <div className="space-y-2 md:col-span-2">
            <label className="text-xs font-semibold text-white/40 uppercase tracking-wider ml-1">Endereço Completo</label>
            <div className="relative">
              <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/20" />
              <input 
                type="text" 
                value={profile.address}
                onChange={e => setProfile({...profile, address: e.target.value})}
                placeholder="Rua, número, bairro, cidade - UF"
                className="w-full bg-white/5 border border-white/10 rounded-2xl py-3 pl-12 pr-4 text-white focus:outline-none focus:border-[#00E6A8] transition-all"
                disabled={isLocked}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-white/40 uppercase tracking-wider ml-1">WhatsApp</label>
            <div className="flex gap-2">
              <select 
                value={whatsappCountryCode}
                onChange={e => setWhatsappCountryCode(e.target.value)}
                className="bg-white/5 border border-white/10 rounded-2xl py-3 px-3 text-white focus:outline-none focus:border-[#00E6A8] transition-all appearance-none text-sm"
                disabled={isLocked}
              >
                <option value="+55" className="bg-[#0A1E29]">+55 (BR)</option>
                <option value="+1" className="bg-[#0A1E29]">+1 (US)</option>
              </select>
              <div className="relative flex-1">
                <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/20" />
                <input 
                  type="text" 
                  value={profile.whatsapp}
                  onChange={e => setProfile({...profile, whatsapp: formatPhoneNumber(e.target.value, whatsappCountryCode)})}
                  placeholder={whatsappCountryCode === '+55' ? "(00) 00000-0000" : "(000) 000-0000"}
                  className="w-full bg-white/5 border border-white/10 rounded-2xl py-3 pl-12 pr-4 text-white focus:outline-none focus:border-[#00E6A8] transition-all"
                  disabled={isLocked}
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-white/40 uppercase tracking-wider ml-1">E-mail</label>
            <div className="relative">
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/20" />
              <input 
                type="email" 
                value={profile.email}
                onChange={e => setProfile({...profile, email: e.target.value})}
                placeholder="seu@email.com"
                className="w-full bg-white/5 border border-white/10 rounded-2xl py-3 pl-12 pr-4 text-white focus:outline-none focus:border-[#00E6A8] transition-all"
                required
                disabled={isLocked}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-white/40 uppercase tracking-wider ml-1">Instagram</label>
            <div className="relative">
              <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/20" />
              <input 
                type="text" 
                value={profile.instagram}
                onChange={e => setProfile({...profile, instagram: e.target.value})}
                placeholder="@seuinstagram"
                className="w-full bg-white/5 border border-white/10 rounded-2xl py-3 pl-12 pr-4 text-white focus:outline-none focus:border-[#00E6A8] transition-all"
                disabled={isLocked}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-white/40 uppercase tracking-wider ml-1">Recebimento Preferencial</label>
            <div className="relative">
              <CreditCard className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/20" />
              <select 
                value={profile.currencyPreference}
                onChange={e => setProfile({...profile, currencyPreference: e.target.value as 'BRL' | 'USD'})}
                className="w-full bg-white/5 border border-white/10 rounded-2xl py-3 pl-12 pr-4 text-white focus:outline-none focus:border-[#00E6A8] transition-all appearance-none"
                disabled={isLocked}
              >
                <option value="BRL" className="bg-[#0A1E29]">Real (BRL)</option>
                <option value="USD" className="bg-[#0A1E29]">Dólar (USD)</option>
              </select>
            </div>
          </div>

          <div className="space-y-2 md:col-span-2">
            <label className="text-xs font-semibold text-white/40 uppercase tracking-wider ml-1">Chave PIX / Zelle</label>
            <div className="relative">
              <CreditCard className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/20" />
              <input 
                type="text" 
                value={profile.pixKey}
                onChange={e => setProfile({...profile, pixKey: e.target.value})}
                placeholder="E-mail, CPF, Telefone ou Chave Aleatória"
                className="w-full bg-white/5 border border-white/10 rounded-2xl py-3 pl-12 pr-4 text-white focus:outline-none focus:border-[#00E6A8] transition-all"
                disabled={isLocked}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-4">
          {message && (
            <span className={cn(
              "text-sm font-medium",
              message.includes('sucesso') ? "text-[#00E6A8]" : "text-red-400"
            )}>
              {message}
            </span>
          )}
          {!isLocked && (
            <button
              type="submit"
              disabled={saving}
              className="bg-[#00E6A8] text-[#0A1E29] font-bold px-8 py-3 rounded-2xl flex items-center gap-2 hover:opacity-90 active:scale-95 transition-all disabled:opacity-50 ml-auto shadow-lg shadow-[#00E6A8]/20"
            >
              <Save className="w-5 h-5" />
              {saving ? 'Salvando...' : 'Salvar Alterações'}
            </button>
          )}
        </div>
      </motion.form>

      {/* Password Modal */}
      <AnimatePresence>
        {showPasswordModal && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowPasswordModal(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="relative w-full max-w-sm bg-[#0A1E29] border border-white/10 rounded-3xl p-8 shadow-2xl"
            >
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 rounded-2xl bg-orange-500/20 flex items-center justify-center text-orange-500">
                  <Lock className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white">Acesso Restrito</h3>
                  <p className="text-white/40 text-sm">Digite a senha para editar</p>
                </div>
              </div>

              <div className="space-y-4">
                <input 
                  type="password" 
                  autoFocus
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleUnlock()}
                  placeholder="Digite a senha..."
                  className="w-full bg-white/5 border border-white/10 rounded-2xl py-3 px-4 text-white focus:border-[#00E6A8] outline-none transition-all"
                />
                
                {passwordError && (
                  <div className="flex items-center gap-2 text-red-400 text-sm bg-red-400/10 p-3 rounded-xl">
                    <AlertCircle className="w-4 h-4" />
                    {passwordError}
                  </div>
                )}

                <div className="flex gap-4 pt-2">
                  <button 
                    onClick={() => setShowPasswordModal(false)}
                    className="flex-1 px-6 py-3 rounded-2xl border border-white/10 text-white font-bold hover:bg-white/5 transition-all"
                  >
                    Cancelar
                  </button>
                  <button 
                    onClick={handleUnlock}
                    className="flex-1 px-6 py-3 rounded-2xl bg-[#00E6A8] text-[#0A1E29] font-bold hover:opacity-90 transition-all"
                  >
                    Confirmar
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

import { cn } from '../lib/utils';
