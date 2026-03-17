import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, ArrowRight } from 'lucide-react';
import { motion } from 'motion/react';
import { auth } from '../firebase';
import { signInAnonymously } from 'firebase/auth';

export default function Login() {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const cleanPassword = password.trim();

    if (cleanPassword === '1309') {
      try {
        // Conecta ao Firebase de forma anônima para permitir acesso ao banco de dados
        // sem precisar cadastrar e-mails individuais.
        await signInAnonymously(auth);
        localStorage.removeItem('demo_mode'); // Garante que não estamos no modo local antigo
        navigate('/');
      } catch (err: any) {
        console.error(err);
        if (err.code === 'auth/operation-not-allowed') {
          setError('O login anônimo não está ativado no Firebase. Por favor, ative-o no Console do Firebase (Authentication > Sign-in method).');
        } else {
          setError(`Erro ao conectar: ${err.message}`);
        }
        setLoading(false);
      }
    } else {
      setError('Senha incorreta.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0A1E29] flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Background Glow */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-[rgba(0,230,168,0.1)] blur-[120px] rounded-full" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-[rgba(0,207,255,0.1)] blur-[120px] rounded-full" />

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-[rgba(255,255,255,0.05)] backdrop-blur-xl p-8 rounded-3xl border border-[rgba(255,255,255,0.1)] shadow-[0_25px_50px_-12px_rgba(0,0,0,0.25)] relative z-10"
      >
        <div className="flex flex-col items-center mb-8">
          <div className="w-24 h-24 mb-4 flex items-center justify-center overflow-hidden">
            <img 
              src="https://i.ibb.co/DPkNRS3Y/patitour-2026-03-04-T125131-374.png" 
              alt="Logo" 
              className="w-full h-full object-contain mix-blend-screen filter brightness-125 contrast-125"
              referrerPolicy="no-referrer"
            />
          </div>
          <h1 className="text-3xl font-bold text-white tracking-tight">EASY <span className="text-white">LEADS</span></h1>
          <p className="text-[#666666] text-sm mt-2">Gestão de Representantes e Comissões</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-6">
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#999999] uppercase tracking-wider mb-2 ml-1">
                Senha de Acesso
              </label>
              <div className="relative group">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#4D4D4D] group-focus-within:text-[#00E6A8] transition-colors" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Digite a senha 1309"
                  className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-2xl py-4 pl-12 pr-12 text-white placeholder:text-[#333333] focus:outline-none focus:border-[#00E6A8] focus:ring-1 focus:ring-[#00E6A8] transition-all"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-[#4D4D4D] hover:text-[#00E6A8] transition-colors"
                >
                  {showPassword ? (
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.52 13.52 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>
                  ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>
                  )}
                </button>
              </div>
            </div>
          </div>

          {error && (
            <motion.p 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-[#F87171] text-sm text-center font-medium"
            >
              {error}
            </motion.p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#00E6A8] text-[#0A1E29] font-bold py-4 rounded-2xl flex items-center justify-center gap-2 hover:opacity-90 active:scale-[0.98] transition-all disabled:opacity-50 shadow-[0_10px_15px_-3px_rgba(0,230,168,0.2)]"
          >
            {loading ? 'Acessando...' : 'Entrar no Sistema'}
            <ArrowRight className="w-5 h-5" />
          </button>
        </form>
      </motion.div>
    </div>
  );
}
