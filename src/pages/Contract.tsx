import React, { useState, useEffect, useRef } from 'react';
import { db, auth } from '../firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { Representative } from '../types';
import { FileText, Download, Lock, Unlock, AlertCircle, Image as ImageIcon } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { toPng } from 'html-to-image';

export default function Contract() {
  const [profile, setProfile] = useState<Representative | null>(null);
  const [loading, setLoading] = useState(true);
  const [isLocked, setIsLocked] = useState(true);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const contractRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchProfile = async () => {
      const isDemo = localStorage.getItem('demo_mode') === 'true';
      
      if (isDemo) {
        const savedProfile = localStorage.getItem('demo_profile');
        if (savedProfile) {
          const data = JSON.parse(savedProfile);
          setProfile(data);
          setIsLocked(data.isSigned || false);
        } else {
          setProfile({
            uid: 'demo-user',
            registrationDate: new Date().toISOString().split('T')[0],
            fullName: 'Representante Demo',
            cpf: '000.000.000-00',
            address: 'Rua Demo, 123 - São Paulo - SP',
            birthDate: '1990-01-01',
            pixKey: 'demo@pix.com',
            whatsapp: '(11) 99999-9999',
            email: 'demo@example.com',
            instagram: '@demo_rep',
            currencyPreference: 'BRL',
            role: 'representative',
            active: true
          });
          setIsLocked(false);
        }
        setLoading(false);
        return;
      }

      if (!auth.currentUser) return;
      const docRef = doc(db, 'representatives', auth.currentUser.uid);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = docSnap.data() as Representative;
        setProfile(data);
        // If already signed, ensure it's locked. If not signed, allow editing.
        setIsLocked(data.isSigned || false);
      } else {
        setIsLocked(false);
      }
      setLoading(false);
    };

    fetchProfile();
  }, []);

  const handleSave = async () => {
    if (!profile) return;
    setSaving(true);
    const isDemo = localStorage.getItem('demo_mode') === 'true';

    if (isDemo) {
      localStorage.setItem('demo_profile', JSON.stringify(profile));
      setTimeout(() => {
        setMessage('Dados salvos com sucesso (Modo Demo)!');
        setSaving(false);
        setIsLocked(true);
        setTimeout(() => setMessage(''), 3000);
      }, 500);
      return;
    }

    try {
      await setDoc(doc(db, 'representatives', auth.currentUser!.uid), profile);
      setMessage('Dados salvos com sucesso!');
      setIsLocked(true);
      setTimeout(() => setMessage(''), 3000);
    } catch (err) {
      console.error(err);
      setMessage('Erro ao salvar dados.');
    } finally {
      setSaving(false);
    }
  };

  const handleSign = async () => {
    if (!profile) return;
    
    if (!profile.fullName || profile.fullName.trim() === '') {
      setMessage('Por favor, preencha seu nome completo antes de assinar.');
      setTimeout(() => setMessage(''), 3000);
      return;
    }

    setSaving(true);
    const isDemo = localStorage.getItem('demo_mode') === 'true';
    
    const updatedProfile = { 
      ...profile, 
      isSigned: true, 
      signedAt: new Date().toISOString(),
      signatureUrl: '' // No longer using signature pad URL
    };

    if (isDemo) {
      localStorage.setItem('demo_profile', JSON.stringify(updatedProfile));
      setProfile(updatedProfile);
      setTimeout(() => {
        setMessage('Contrato assinado com sucesso (Modo Demo)!');
        setSaving(false);
        setIsLocked(true);
        setTimeout(() => setMessage(''), 3000);
      }, 500);
      return;
    }

    try {
      await setDoc(doc(db, 'representatives', auth.currentUser!.uid), updatedProfile);
      setProfile(updatedProfile);
      setMessage('Contrato assinado com sucesso!');
      setIsLocked(true);
      setTimeout(() => setMessage(''), 3000);
    } catch (err) {
      console.error(err);
      setMessage('Erro ao assinar contrato.');
    } finally {
      setSaving(false);
    }
  };

  const handleClearSignature = () => {
    if (!profile) return;
    
    const updatedProfile = {
      ...profile,
      isSigned: false,
      signedAt: undefined,
      signatureUrl: undefined
    };

    setProfile(updatedProfile);
    if (localStorage.getItem('demo_mode') === 'true') {
      localStorage.setItem('demo_profile', JSON.stringify(updatedProfile));
    }
    setIsLocked(false);
    setMessage('Assinatura removida. Você pode editar os dados agora.');
    setTimeout(() => setMessage(''), 3000);
  };

  const formatDateBR = (dateStr: string) => {
    if (!dateStr) return '';
    if (dateStr.includes('-')) {
      const [year, month, day] = dateStr.split('-');
      return `${day}/${month}/${year}`;
    }
    return dateStr;
  };

  const getCityFromAddress = (address: string) => {
    if (!address) return 'São Paulo';
    // Split by common separators in Brazilian addresses: " - ", " , ", " / "
    const parts = address.split(/[-|,/]/).map(p => p.trim()).filter(p => p.length > 0);
    
    if (parts.length >= 2) {
      // Logic for common Brazilian address patterns:
      // 1. "Cidade - UF" -> parts[0] is city
      // 2. "Rua, nº - Bairro - Cidade - UF" -> parts[parts.length - 2] is city
      
      const lastPart = parts[parts.length - 1].toUpperCase();
      const isState = lastPart.length === 2 && /^[A-Z]{2}$/.test(lastPart);
      
      if (isState && parts.length >= 2) {
        return parts[parts.length - 2];
      }
      
      // If no state abbreviation at the end, maybe the last part is the city
      return parts[parts.length - 1];
    }
    return address.trim() || 'São Paulo';
  };

  const formatCPF = (value: string) => {
    if (!value) return '';
    const digits = value.replace(/\D/g, '');
    if (digits.length <= 3) return digits;
    if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
    if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
  };

  const formatPhone = (value: string) => {
    if (!value) return '';
    const digits = value.replace(/\D/g, '');
    if (digits.length <= 11) {
      if (digits.length <= 2) return digits;
      if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
      return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
    }
    if (digits.startsWith('55')) {
      const rest = digits.slice(2);
      if (rest.length <= 2) return `+55 ${rest}`;
      if (rest.length <= 7) return `+55 (${rest.slice(0, 2)}) ${rest.slice(2)}`;
      return `+55 (${rest.slice(0, 2)}) ${rest.slice(2, 7)}-${rest.slice(7, 11)}`;
    }
    return value;
  };

  const handleDownload = async () => {
    if (!contractRef.current) {
      setMessage('Erro: Conteúdo não encontrado.');
      return;
    }
    
    setSaving(true);
    setMessage('Preparando imagem...');
    
    try {
      // Garantir que o scroll esteja no topo para captura completa
      window.scrollTo(0, 0);
      await new Promise(resolve => setTimeout(resolve, 300));

      const element = contractRef.current;
      
      // Capturar como PNG com alta qualidade (2x pixel ratio para nitidez)
      const dataUrl = await toPng(element, {
        cacheBust: true,
        backgroundColor: '#ffffff',
        pixelRatio: 2,
        style: {
          borderRadius: '0',
          boxShadow: 'none'
        }
      });
      
      // Criar link para download
      const link = document.createElement('a');
      link.download = `Contrato_Parceria_${profile?.fullName?.replace(/\s+/g, '_') || 'Representante'}.png`;
      link.href = dataUrl;
      link.click();
      
      setMessage('Contrato baixado com sucesso!');
    } catch (err) {
      console.error('Erro ao gerar imagem:', err);
      setMessage('Erro ao baixar. Tente novamente.');
    } finally {
      setSaving(false);
      setTimeout(() => setMessage(''), 3000);
    }
  };

  const handleUnlock = () => {
    if (password === 'easy1306byz') {
      setIsLocked(false);
      setShowPasswordModal(false);
      setPassword('');
      setError('');
      // If signed, we might want to clear it to allow editing
      if (profile?.isSigned) {
        handleClearSignature();
      }
    } else {
      setError('Senha incorreta');
    }
  };

  if (loading) return <div className="flex items-center justify-center h-full text-[rgba(255,255,255,0.6)]">Carregando contrato...</div>;

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">Contrato do <span className="text-white">Representante</span></h1>
          <p className="text-[rgba(255,255,255,0.6)] mt-2">Visualize e baixe seu contrato de parceria comercial.</p>
        </div>
        <div className="flex items-center gap-3">
          {message && (
            <span className={cn(
              "text-sm font-medium mr-4",
              message.includes('sucesso') ? "text-[#00E6A8]" : "text-[#F87171]"
            )}>
              {message}
            </span>
          )}
          
          <button
            onClick={handleDownload}
            disabled={saving}
            className="flex items-center gap-2 px-6 py-2 bg-[#00E6A8] text-[#0A1E29] rounded-xl font-bold hover:bg-[#00CFFF] transition-all shadow-[0_10px_15px_-3px_rgba(0,230,168,0.2)] disabled:opacity-50"
          >
            <ImageIcon className="w-4 h-4" />
            {saving && message.includes('imagem') ? 'Gerando...' : 'Baixar Contrato'}
          </button>

          <div className="h-8 w-px bg-[rgba(255,255,255,0.1)] mx-2" />

          {!isLocked ? (
            <div className="flex items-center gap-2">
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-2 px-4 py-2 bg-[#00E6A8] text-[#0A1E29] rounded-xl font-bold hover:bg-[#00CFFF] transition-all disabled:opacity-50"
              >
                <FileText className="w-4 h-4" />
                Salvar
              </button>
              <button
                onClick={() => setIsLocked(true)}
                className="flex items-center gap-2 px-4 py-2 bg-[rgba(255,255,255,0.05)] text-[#999999] rounded-xl font-bold hover:bg-[rgba(255,255,255,0.1)] transition-all"
              >
                <Lock className="w-4 h-4" />
                Bloquear
              </button>
            </div>
          ) : (
            <button
              onClick={() => setShowPasswordModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-[rgba(255,255,255,0.05)] text-[#999999] rounded-xl font-bold hover:bg-[rgba(255,255,255,0.1)] transition-all"
            >
              <Unlock className="w-4 h-4" />
              Editar
            </button>
          )}
        </div>
      </div>

      <div className="relative">
        <div 
          ref={contractRef}
          id="contract-content"
          className={cn(
            "bg-[#FFFFFF] text-[#000000] p-12 rounded-3xl shadow-[0_25px_50px_-12px_rgba(0,0,0,0.25)] font-serif leading-relaxed text-sm md:text-base transition-all contract-pdf-content",
            !isLocked && "ring-2 ring-[rgba(249,115,22,0.5)]"
          )}
        >
          <div className="flex flex-col items-center mb-10">
            <style dangerouslySetInnerHTML={{ __html: `
              @media print {
                .no-print { display: none !important; }
              }
            `}} />
            <img 
              src="https://i.ibb.co/DPkNRS3Y/patitour-2026-03-04-T125131-374.png" 
              alt="Logo Easy Byz" 
              className="h-20 object-contain mb-4"
              referrerPolicy="no-referrer"
              crossOrigin="anonymous"
            />
            <div className="w-full text-center border-b-2 border-[#00E6A8] pb-2">
              <h2 className="text-2xl font-black uppercase tracking-tight">CONTRATO DE PRESTAÇÃO DE SERVIÇOS - EASY MENU</h2>
            </div>
          </div>

          <div className="space-y-6">
            <p>Pelo presente instrumento particular, de um lado:</p>
            
            <div className="space-y-1">
              <p><strong>CONTRATANTE:</strong></p>
              <p>Nome: <span className="font-semibold">Patricia Guimarães</span></p>
              <p>CPF: <span className="font-semibold">286.202.078-81</span></p>
              <p>Data de nascimento: <span className="font-semibold">26/10/1980</span></p>
              <p>Cidade/Estado: <span className="font-semibold">Santa Ana, California, USA</span></p>
            </div>

            <p>E de outro lado:</p>

            <div className="space-y-1" style={{ pageBreakInside: 'avoid' }}>
              <p><strong>PARCEIRO COMERCIAL / CONTRATADO:</strong></p>
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span>Nome:</span>
                {(!isLocked && !profile?.isSigned) ? (
                  <input type="text" value={profile?.fullName || ''} onChange={e => setProfile({...profile!, fullName: e.target.value})} className="outline-none bg-transparent border-b border-gray-200 focus:border-[#00E6A8] min-w-[300px] flex-1" />
                ) : (
                  <span className="font-semibold">{profile?.fullName || ''}</span>
                )}
              </div>
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span>CPF:</span>
                {(!isLocked && !profile?.isSigned) ? (
                  <input type="text" value={profile?.cpf || ''} onChange={e => setProfile({...profile!, cpf: e.target.value})} className="outline-none bg-transparent border-b border-gray-200 focus:border-[#00E6A8] min-w-[150px] flex-1" />
                ) : (
                  <span className="font-semibold">{formatCPF(profile?.cpf || '')}</span>
                )}
              </div>
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span>Data de nascimento:</span>
                {(!isLocked && !profile?.isSigned) ? (
                  <input type="text" value={profile?.birthDate || ''} onChange={e => setProfile({...profile!, birthDate: e.target.value})} className="outline-none bg-transparent border-b border-gray-200 focus:border-[#00E6A8] min-w-[120px] flex-1" />
                ) : (
                  <span className="font-semibold">{formatDateBR(profile?.birthDate || '')}</span>
                )}
              </div>
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span>Telefone / WhatsApp:</span>
                {(!isLocked && !profile?.isSigned) ? (
                  <input type="text" value={profile?.whatsapp || ''} onChange={e => setProfile({...profile!, whatsapp: e.target.value})} className="outline-none bg-transparent border-b border-gray-200 focus:border-[#00E6A8] min-w-[150px] flex-1" />
                ) : (
                  <span className="font-semibold">{formatPhone(profile?.whatsapp || '')}</span>
                )}
              </div>
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span>Endereço completo:</span>
                {(!isLocked && !profile?.isSigned) ? (
                  <input type="text" value={profile?.address || ''} onChange={e => setProfile({...profile!, address: e.target.value})} className="outline-none bg-transparent border-b border-gray-200 focus:border-[#00E6A8] min-w-[300px] flex-1" />
                ) : (
                  <span className="font-semibold">{profile?.address || ''}</span>
                )}
              </div>
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span>Email:</span>
                {(!isLocked && !profile?.isSigned) ? (
                  <input type="text" value={profile?.email || ''} onChange={e => setProfile({...profile!, email: e.target.value})} className="outline-none bg-transparent border-b border-gray-200 focus:border-[#00E6A8] min-w-[200px] flex-1" />
                ) : (
                  <span className="font-semibold">{profile?.email || ''}</span>
                )}
              </div>
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span>PIX:</span>
                {(!isLocked && !profile?.isSigned) ? (
                  <input type="text" value={profile?.pixKey || ''} onChange={e => setProfile({...profile!, pixKey: e.target.value})} className="outline-none bg-transparent border-b border-gray-200 focus:border-[#00E6A8] min-w-[150px] flex-1" />
                ) : (
                  <span className="font-semibold">{profile?.pixKey || ''}</span>
                )}
              </div>
            </div>

            <p>As partes acima identificadas resolvem celebrar o presente <strong>Contrato de Parceria Comercial para Intermediação de Vendas</strong>, que será regido pelas cláusulas e condições seguintes:</p>

            <div className="space-y-4">
              <h3 className="font-bold text-lg border-b border-[#E5E7EB] pb-1">CLÁUSULA 1 – OBJETO DO CONTRATO</h3>
              <p>O presente contrato tem como objeto a parceria comercial para <strong>prospecção, apresentação e intermediação de vendas</strong> dos aplicativos e soluções digitais oferecidos pela marca <strong>Easy Byz Creator</strong>. Os principais produtos atualmente comercializados incluem, mas não se limitam a:</p>
              <ul className="list-disc ml-8 space-y-1">
                <li>Aplicativos de cardápio digital personalizados</li>
                <li>Aplicativos de agendamento de serviços</li>
                <li>Outras soluções digitais que venham a ser oferecidas pela Easy Byz Creator</li>
              </ul>
              <p>O PARCEIRO atuará na <strong>prospecção de clientes, apresentação inicial dos serviços e eventual fechamento de vendas</strong>, podendo, quando necessário, encaminhar o cliente para apresentação detalhada realizada pela CONTRATANTE.</p>
            </div>

            <div className="space-y-4">
              <h3 className="font-bold text-lg border-b border-[#E5E7EB] pb-1">CLÁUSULA 2 – NATUREZA DA RELAÇÃO</h3>
              <p>Este contrato estabelece uma <strong>parceria comercial independente</strong>, não configurando em hipótese alguma:</p>
              <ul className="list-disc ml-8 space-y-1">
                <li>vínculo empregatício</li>
                <li>sociedade empresarial</li>
                <li>representação comercial exclusiva</li>
                <li>relação de trabalho regida pela CLT</li>
              </ul>
              <p>O PARCEIRO atuará com <strong>total autonomia</strong>, organizando seus próprios horários, métodos e estratégias de prospecção.</p>
              <p>O PARCEIRO declara estar ciente de que <strong>não existe salário fixo, ajuda de custo, reembolso de despesas ou qualquer garantia de remuneração</strong>, sendo os ganhos exclusivamente provenientes de comissões sobre vendas efetivamente realizadas e pagas pelos clientes.</p>
            </div>

            <div className="space-y-4">
              <h3 className="font-bold text-lg border-b border-[#E5E7EB] pb-1">CLÁUSULA 3 – ATIVIDADES DO PARCEIRO</h3>
              <p>O PARCEIRO compromete-se a:</p>
              <ul className="list-disc ml-8 space-y-1">
                <li>Prospectar novos clientes interessados nas soluções da Easy Byz Creator</li>
                <li>Realizar o primeiro contato e apresentação inicial dos aplicativos</li>
                <li>Enviar materiais e links de demonstração fornecidos pela CONTRATANTE</li>
                <li>Encaminhar clientes interessados para apresentação final, quando necessário</li>
                <li>Manter postura profissional no contato com potenciais clientes</li>
              </ul>
              <p>A CONTRATANTE poderá fornecer, quando disponível, <strong>listas iniciais de contatos ou grupos para prospecção</strong>, como forma de apoio ao início das atividades, não sendo esta obrigação contínua.</p>
            </div>

            <div className="space-y-4">
              <h3 className="font-bold text-lg border-b border-[#E5E7EB] pb-1">CLÁUSULA 4 – MODELO DE COMISSIONAMENTO (PRIMEIRA VENDA)</h3>
              <p>O PARCEIRO receberá comissão sobre cada aplicativo vendido a clientes por ele prospectados e que efetivamente realizarem a contratação do serviço.</p>
              <p>A comissão referente à primeira venda corresponderá ao <strong>valor da primeira parcela do aplicativo vendido</strong>.</p>
              <p>Para fins de cálculo interno, considera-se que o valor da comissão corresponde ao <strong>valor da parcela do plano em dólar multiplicado por cinco (x5)</strong>, sendo este o valor final da comissão a ser paga ao PARCEIRO.</p>
              <p>Exemplo ilustrativo: Caso o valor da parcela do aplicativo seja <strong>US$ 35,90</strong>, o valor da comissão será: 35,90 x 5 = 179,50</p>
              <p>O pagamento desta comissão será realizado em <strong>duas partes iguais</strong>, da seguinte forma:</p>
              <ul className="list-disc ml-8 space-y-1">
                <li><strong>50% da comissão</strong> em até <strong>2 dias úteis</strong> após o recebimento da primeira parcela paga pelo cliente</li>
                <li><strong>50% da comissão</strong> em até <strong>2 dias úteis</strong> após o recebimento da segunda parcela paga pelo cliente</li>
              </ul>
              <p>Os pagamentos ao PARCEIRO serão realizados <strong>exclusivamente em moeda brasileira (Reais)</strong>.</p>
            </div>

            <div className="space-y-4">
              <h3 className="font-bold text-lg border-b border-[#E5E7EB] pb-1">CLÁUSULA 5 – COMISSÃO SOBRE RENOVAÇÕES</h3>
              <p>Caso o cliente realize a <strong>renovação anual do serviço</strong>, o PARCEIRO terá direito a uma comissão recorrente equivalente a:</p>
              <p><strong>10% do valor de cada parcela paga pelo cliente.</strong></p>
              <p>Os valores referentes às renovações serão:</p>
              <ul className="list-disc ml-8 space-y-1">
                <li>Somados mensalmente considerando todos os clientes ativos indicados pelo PARCEIRO</li>
                <li>Pagos <strong>todo dia 15 de cada mês</strong></li>
              </ul>
              <p>Desde que o cliente permaneça ativo e realizando os pagamentos.</p>
            </div>

            <div className="space-y-4">
              <h3 className="font-bold text-lg border-b border-[#E5E7EB] pb-1">CLÁUSULA 6 – BONIFICAÇÃO POR META</h3>
              <p>Como incentivo adicional de desempenho, o PARCEIRO receberá uma <strong>bonificação extra de US$ 200 (duzentos dólares)</strong> caso realize a venda de <strong>20 (vinte) aplicativos no mesmo mês</strong>.</p>
              <p>Esta bonificação será paga juntamente com as comissões correspondentes ao período.</p>
            </div>

            <div className="space-y-4">
              <h3 className="font-bold text-lg border-b border-[#E5E7EB] pb-1">CLÁUSULA 7 – FORMA DE PAGAMENTO</h3>
              <p>Todos os pagamentos de comissão serão realizados via <strong>transferência bancária ou meio eletrônico equivalente</strong>, para conta indicada pelo PARCEIRO.</p>
              <p>O PARCEIRO deverá fornecer seus dados bancários corretamente para recebimento dos valores.</p>
            </div>

            <div className="space-y-4">
              <h3 className="font-bold text-lg border-b border-[#E5E7EB] pb-1">CLÁUSULA 8 – RESPONSABILIDADES DA CONTRATANTE</h3>
              <p>Compete à CONTRATANTE:</p>
              <ul className="list-disc ml-8 space-y-1">
                <li>Desenvolver, manter e operar os aplicativos comercializados</li>
                <li>Definir preços, planos e condições comerciais</li>
                <li>Realizar a configuração e entrega dos aplicativos aos clientes</li>
                <li>Prestar suporte técnico aos clientes</li>
                <li>Controlar os pagamentos realizados pelos clientes</li>
                <li>Efetuar o pagamento das comissões devidas ao PARCEIRO conforme este contrato</li>
              </ul>
            </div>

            <div className="space-y-4">
              <h3 className="font-bold text-lg border-b border-[#E5E7EB] pb-1">CLÁUSULA 9 – RESPONSABILIDADES DO PARCEIRO</h3>
              <p>Compete ao PARCEIRO:</p>
              <ul className="list-disc ml-8 space-y-1">
                <li>Prospectar novos clientes</li>
                <li>Apresentar os serviços de forma ética e transparente</li>
                <li>Não prometer funcionalidades ou condições não oferecidas oficialmente pela Easy Byz Creator</li>
                <li>Manter postura profissional no relacionamento com os clientes</li>
                <li>Informar corretamente à CONTRATANTE os clientes prospectados</li>
              </ul>
            </div>

            <div className="space-y-4">
              <h3 className="font-bold text-lg border-b border-[#E5E7EB] pb-1">CLÁUSULA 10 – CLIENTES CONSIDERADOS PARA COMISSÃO</h3>
              <p>Serão considerados clientes do PARCEIRO aqueles que:</p>
              <ul className="list-disc ml-8 space-y-1">
                <li>Forem indicados diretamente por ele</li>
                <li>Forem devidamente identificados antes do fechamento da venda</li>
                <li>Efetivamente realizarem pagamento pelo serviço contratado</li>
              </ul>
            </div>

            <div className="space-y-4">
              <h3 className="font-bold text-lg border-b border-[#E5E7EB] pb-1">CLÁUSULA 11 – PRAZO E RESCISÃO</h3>
              <p>Este contrato tem prazo <strong>indeterminado</strong>, podendo ser rescindido por qualquer uma das partes a qualquer momento, mediante simples comunicação.</p>
              <p>Em caso de encerramento da parceria:</p>
              <ul className="list-disc ml-8 space-y-1">
                <li>As comissões referentes a vendas já realizadas continuarão sendo pagas conforme as regras estabelecidas neste contrato.</li>
              </ul>
            </div>

            <div className="space-y-4">
              <h3 className="font-bold text-lg border-b border-[#E5E7EB] pb-1">CLÁUSULA 12 – DISPOSIÇÕES GERAIS</h3>
              <p>Este contrato representa o entendimento integral entre as partes, substituindo qualquer acordo verbal anterior.</p>
              <p>Qualquer alteração nas condições aqui estabelecidas deverá ser realizada por escrito e acordada entre ambas as partes.</p>
            </div>

            <div className="space-y-4">
              <h3 className="font-bold text-lg border-b border-[#E5E7EB] pb-1">CLÁUSULA 13 – FORO</h3>
              <p>Fica eleito o foro da comarca de São Paulo - SP para dirimir quaisquer dúvidas ou conflitos oriundos deste contrato.</p>
            </div>

            <div className="space-y-4">
              <h3 className="font-bold text-lg border-b border-[#E5E7EB] pb-1">CLÁUSULA 14 – CONFIDENCIALIDADE</h3>
              <p>O PARCEIRO compromete-se a manter total confidencialidade sobre todas as informações comerciais, estratégicas, técnicas e operacionais relacionadas à Easy Byz Creator, incluindo, mas não se limitando a:</p>
              <ul className="list-disc ml-8 space-y-1">
                <li>Estrutura dos aplicativos</li>
                <li>Estratégias comerciais</li>
                <li>Lista de clientes e leads</li>
                <li>Modelos de negócio</li>
                <li>Materiais de vendas</li>
                <li>Informações financeiras e operacionais</li>
              </ul>
              <p>Tais informações não poderão ser compartilhadas, divulgadas, copiadas ou utilizadas para benefício próprio ou de terceiros sem autorização expressa da CONTRATANTE.</p>
              <p>Esta obrigação de confidencialidade permanece válida <strong>mesmo após o encerramento deste contrato</strong>.</p>
            </div>

            <div className="space-y-4">
              <h3 className="font-bold text-lg border-b border-[#E5E7EB] pb-1">CLÁUSULA 15 – NÃO DESVIO DE CLIENTES</h3>
              <p>O PARCEIRO compromete-se a não desviar, captar ou tentar captar para si ou para terceiros quaisquer clientes, leads ou contatos comerciais que tenham sido apresentados, atendidos ou prospectados no âmbito desta parceria.</p>
              <p>Fica expressamente vedado ao PARCEIRO:</p>
              <ul className="list-disc ml-8 space-y-1">
                <li>Oferecer serviços semelhantes diretamente aos clientes da Easy Byz Creator</li>
                <li>Intermediar serviços concorrentes para os mesmos clientes</li>
                <li>Utilizar informações obtidas durante a parceria para fins comerciais próprios</li>
              </ul>
              <p>Esta restrição permanece válida durante a vigência do contrato e pelo prazo de <strong>24 meses após seu encerramento</strong>.</p>
            </div>

            <div className="space-y-4">
              <h3 className="font-bold text-lg border-b border-[#E5E7EB] pb-1">CLÁUSULA 16 – NÃO CONCORRÊNCIA</h3>
              <p>Durante a vigência deste contrato e pelo período de <strong>24 meses após seu encerramento</strong>, o PARCEIRO compromete-se a não desenvolver, comercializar ou participar, direta ou indiretamente, de negócios que ofereçam:</p>
              <ul className="list-disc ml-8 space-y-1">
                <li>aplicativos de cardápio digital</li>
                <li>aplicativos de agendamento</li>
                <li>ou soluções tecnológicas semelhantes às oferecidas pela Easy Byz Creator</li>
              </ul>
              <p>que possam competir diretamente com os produtos comercializados pela CONTRATANTE.</p>
              <p>Caso haja descumprimento desta cláusula, a CONTRATANTE poderá adotar as medidas legais cabíveis para proteção de seus interesses comerciais.</p>
            </div>

            <div className="space-y-4">
              <h3 className="font-bold text-lg border-b border-[#E5E7EB] pb-1">CLÁUSULA 17 – DIREITO DE COMISSÃO SOBRE CLIENTES INDICADOS</h3>
              <p>Os clientes prospectados e indicados pelo PARCEIRO durante a vigência deste contrato serão considerados <strong>clientes vinculados à sua indicação</strong>, garantindo ao PARCEIRO o direito às comissões previstas neste contrato enquanto tais clientes permanecerem ativos e realizando pagamentos pelos serviços contratados.</p>
              <p>Caso a parceria entre as partes seja encerrada, o PARCEIRO continuará tendo direito às comissões recorrentes referentes aos clientes por ele indicados, desde que tais clientes permaneçam ativos.</p>
              <p>Entretanto, caso o cliente:</p>
              <ul className="list-disc ml-8 space-y-1">
                <li>cancele o serviço, ou</li>
                <li>permaneça inativo por período superior a <strong>90 (noventa) dias</strong>,</li>
              </ul>
              <p>e posteriormente volte a contratar os serviços da CONTRATANTE sem nova intermediação do PARCEIRO, <strong>não haverá obrigatoriedade de retomada do pagamento das comissões anteriores</strong>.</p>
              <p>Da mesma forma, caso o cliente retorne através de <strong>nova prospecção ou negociação realizada diretamente pela CONTRATANTE ou por outro parceiro</strong>, o vínculo de comissão anteriormente existente será considerado encerrado.</p>
            </div>

              <div className="pt-10 space-y-10">
                <p>E por estarem de pleno acordo, as partes assinam o presente contrato.</p>
                
                <p>Local e data: {getCityFromAddress(profile?.address || '')}, {profile?.signedAt ? new Date(profile.signedAt).toLocaleDateString('pt-BR') : new Date().toLocaleDateString('pt-BR')}</p>
  
                <div className="flex flex-row justify-between items-end gap-10 pt-20 w-full">
                  <div className="flex-1 flex flex-col items-center text-center max-w-[45%]">
                    <div className="flex flex-col items-center justify-center mb-2 h-[100px] w-full">
                      <div className="h-16 flex items-center justify-center">
                        <img 
                          src="https://i.ibb.co/JWhcJNvp/Gemini-Generated-Image-j5dz7zj5dz7zj5dz.png" 
                          alt="Assinatura Contratante" 
                          className="h-full object-contain"
                          referrerPolicy="no-referrer"
                          crossOrigin="anonymous"
                        />
                      </div>
                    </div>
                    <div className="border-t border-black pt-2 w-full">
                      <p className="font-bold">CONTRATANTE:</p>
                      <p>Patricia Guimarães</p>
                    </div>
                  </div>
                  <div className="flex-1 flex flex-col items-center text-center max-w-[45%]">
                    <div className="flex flex-col items-center justify-center mb-2 h-[100px] w-full">
                      {profile?.isSigned ? (
                        <div className="flex flex-col items-center justify-center animate-in fade-in zoom-in duration-500">
                          <span className="font-signature text-[32px] text-black py-1 leading-none capitalize">
                            {profile.fullName.toLowerCase()}
                          </span>
                        </div>
                      ) : (
                        <div className="w-full max-w-[400px] py-4 no-print">
                          <button
                            onClick={handleSign}
                            disabled={saving}
                            className="w-full py-4 bg-[#00E6A8] text-[#0A1E29] rounded-xl text-xs font-black uppercase tracking-widest hover:scale-[1.02] active:scale-[0.98] transition-all shadow-[0_10px_15px_-3px_rgba(0,230,168,0.2)] disabled:opacity-50"
                          >
                            {saving ? 'Processando...' : 'estou de acordo e ciente. assino agora o contrato'}
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="border-t border-black pt-2 w-full">
                      <p className="font-bold">PARCEIRO:</p>
                      <p className="capitalize">{profile?.fullName.toLowerCase() || '____________________'}</p>
                    </div>
                  </div>
                </div>
              </div>
          </div>
        </div>
      </div>

      {/* Password Modal */}
      <AnimatePresence>
        {showPasswordModal && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowPasswordModal(false)}
              className="absolute inset-0 bg-[rgba(0,0,0,0.8)] backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="relative w-full max-w-sm bg-[#0A1E29] border border-[rgba(255,255,255,0.1)] rounded-3xl p-8 shadow-[0_25px_50px_-12px_rgba(0,0,0,0.25)]"
            >
              <div className="flex items-center gap-3 mb-6">
                <div className="w-12 h-12 rounded-2xl bg-[rgba(249,115,22,0.2)] flex items-center justify-center text-[#F97316]">
                  <Lock className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white">Acesso Restrito</h3>
                  <p className="text-[#666666] text-sm">Digite a senha para editar</p>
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
                  className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-2xl py-3 px-4 text-white focus:border-[#00E6A8] outline-none transition-all"
                />
                
                {error && (
                  <div className="flex items-center gap-2 text-[#F87171] text-sm bg-[rgba(248,113,113,0.1)] p-3 rounded-xl">
                    <AlertCircle className="w-4 h-4" />
                    {error}
                  </div>
                )}

                <div className="flex gap-4 pt-2">
                  <button 
                    onClick={() => setShowPasswordModal(false)}
                    className="flex-1 px-6 py-3 rounded-2xl border border-[rgba(255,255,255,0.1)] text-white font-bold hover:bg-[rgba(255,255,255,0.05)] transition-all"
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
