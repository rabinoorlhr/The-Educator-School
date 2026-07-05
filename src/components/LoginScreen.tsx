import React, { useState } from 'react';
import { Smartphone, Lock, User } from 'lucide-react';

interface LoginScreenProps {
  onLogin: () => void;
}

export default function LoginScreen({ onLogin }: LoginScreenProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    setTimeout(() => {
      if (username.trim().toLowerCase() === 'admin' && password === '123') {
        onLogin();
      } else {
        setError('Incorrect username or password!');
      }
      setLoading(false);
    }, 600);
  };

  return (
    <div className="flex items-center justify-center min-h-full p-6 bg-slate-900/95 font-sans relative overflow-hidden">
      {/* Decorative ambient blobs */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-emerald-600/10 rounded-full blur-3xl"></div>
      <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl"></div>

      <div className="w-full max-w-sm bg-slate-800/80 backdrop-blur-md p-8 rounded-3xl border border-slate-700/50 shadow-2xl z-10">
        <div className="text-center mb-8">
          <div className="bg-emerald-600 w-16 h-16 rounded-2xl flex items-center justify-center text-white text-3xl font-black italic mx-auto mb-4 shadow-lg shadow-emerald-600/30">
            E
          </div>
          <h1 className="text-2xl font-black tracking-tight text-white uppercase">Educators Portal</h1>
          <p className="text-[10px] font-bold text-slate-400 mt-1 uppercase tracking-widest">Android Client System</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1.5 pl-1">Username</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-4 text-slate-400">
                <User size={16} />
              </span>
              <input
                type="text"
                placeholder="E.G. ADMIN"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full pl-11 pr-4 py-3.5 bg-slate-900/60 border border-slate-700/60 rounded-xl font-bold text-sm text-white outline-none focus:ring-2 focus:ring-emerald-500/50 transition-all placeholder-slate-500 uppercase"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1.5 pl-1">Password</label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-4 text-slate-400">
                <Lock size={16} />
              </span>
              <input
                type="password"
                placeholder="••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-11 pr-4 py-3.5 bg-slate-900/60 border border-slate-700/60 rounded-xl font-bold text-sm text-white outline-none focus:ring-2 focus:ring-emerald-500/50 transition-all placeholder-slate-500"
                required
              />
            </div>
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-3 rounded-xl text-xs font-bold text-center uppercase">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-4 rounded-xl font-black uppercase tracking-wider text-xs shadow-lg shadow-emerald-600/20 transition-all flex items-center justify-center gap-2"
          >
            {loading ? (
              <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
            ) : (
              <>
                <Smartphone size={16} />
                Access Applet
              </>
            )}
          </button>
        </form>

        <div className="text-center mt-6">
          <p className="text-[9px] text-slate-500 uppercase font-bold">Authorized Personnel Only</p>
        </div>
      </div>
    </div>
  );
}
