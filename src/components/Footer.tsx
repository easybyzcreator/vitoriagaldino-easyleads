import { motion } from 'motion/react';

export default function Footer() {
  const logoUrl = "https://i.ibb.co/Xf0T4snH/patitour-2026-01-27-T112542-860.png";

  return (
    <footer className="w-full py-12 flex flex-col items-center justify-center gap-4 bg-gradient-to-t from-[rgba(0,0,0,0.4)] to-transparent">
      <span className="text-[10px] uppercase tracking-[0.4em] text-[rgba(255,255,255,0.3)] font-medium">
        Desenvolvido por
      </span>
      <a 
        href="https://www.easybyzcreator.com" 
        target="_blank" 
        rel="noopener noreferrer"
        className="group active:scale-95 transition-all duration-700"
      >
        <div className="w-28 flex items-center justify-center mix-blend-screen overflow-hidden">
          <img 
            src={logoUrl}
            alt="Easy Byz Creator" 
            className="w-full h-auto grayscale opacity-40 group-hover:grayscale-0 group-hover:opacity-100 transition-all duration-700 filter brightness-110"
            referrerPolicy="no-referrer"
          />
        </div>
      </a>
    </footer>
  );
}
