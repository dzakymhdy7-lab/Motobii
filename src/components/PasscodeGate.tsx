import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, KeyRound, ShieldAlert, Wrench } from 'lucide-react';
import { isSupabaseConfigured, OWNER_EMAIL, supabase } from '../lib/supabase';

interface PasscodeGateProps {
  onUnlocked: () => void;
}

export function PasscodeGate({ onUnlocked }: PasscodeGateProps) {
  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleUnlock(e: FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    if (passcode.trim().length < 6) {
      setErrorMsg('Passcode minimal 6 karakter.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: OWNER_EMAIL,
        password: passcode,
      });
      if (error) {
        setErrorMsg('Passcode salah atau akun pemilik belum dibuat di Supabase.');
        return;
      }
      setPasscode('');
      onUnlocked();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memverifikasi passcode.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10 industrial-noise">
      <div className="w-full max-w-md metal-plate p-6 relative z-10">
        <div className="flex items-center justify-between border-b border-[#2A2825] pb-4 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[3px] bg-[#0E0E0D] border border-[#363330] flex items-center justify-center text-[#E07A2E]">
              <Wrench className="w-4 h-4" strokeWidth={2} />
            </div>
            <div>
              <p className="font-mono-tabular text-[11px] text-[#8A857E]">GARAGE TELEMETRY // 01</p>
              <h1 className="font-heading text-xl font-bold text-[#EAE6DF]">
                BENELLI MOTOBI 200 EVO
              </h1>
            </div>
          </div>
          <span className="font-mono-tabular text-[11px] px-2 py-0.5 rounded-[3px] bg-[#0E0E0D] border border-[#363330] text-[#E07A2E]">
            [LOCKED]
          </span>
        </div>

        {!isSupabaseConfigured ? (
          <div className="bg-[#261816] border border-[#C04A3A] rounded-[3px] p-4 space-y-2">
            <div className="flex items-center gap-2 text-[#E57A6C]">
              <ShieldAlert className="w-4 h-4 shrink-0" strokeWidth={2} />
              <span className="font-heading text-sm font-bold">[ENV.MISSING] KONFIGURASI BELUM DIISI</span>
            </div>
            <p className="text-xs text-[#EAE6DF]/85 leading-relaxed">
              Salin file <code className="font-mono-tabular text-[#E07A2E]">.env.example</code> menjadi{' '}
              <code className="font-mono-tabular text-[#E07A2E]">.env</code> lalu isi{' '}
              <code className="font-mono-tabular">VITE_SUPABASE_URL</code> dan{' '}
              <code className="font-mono-tabular">VITE_SUPABASE_ANON_KEY</code>.
            </p>
          </div>
        ) : (
          <form onSubmit={handleUnlock} className="space-y-4">
            <p className="text-xs text-[#8A857E] leading-relaxed">
              Akses pribadi satu pengguna. Masukkan passcode perangkat sekali untuk menyinkronkan data
              antara HP dan laptop.
            </p>

            <div>
              <label
                htmlFor="garage-passcode"
                className="block font-heading text-xs font-semibold text-[#8A857E] mb-1.5"
              >
                PASSCODE BENGKEL
              </label>
              <div className="relative">
                <input
                  id="garage-passcode"
                  type={showPasscode ? 'text' : 'password'}
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  className="sump-input w-full h-11 pl-3.5 pr-11 font-mono-tabular text-sm"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPasscode((v) => !v)}
                  aria-label={showPasscode ? 'Sembunyikan passcode' : 'Tampilkan passcode'}
                  className="absolute right-1.5 top-1.5 w-8 h-8 flex items-center justify-center text-[#8A857E] hover:text-[#EAE6DF] rounded-[3px]"
                >
                  {showPasscode ? (
                    <EyeOff className="w-4 h-4" strokeWidth={2} />
                  ) : (
                    <Eye className="w-4 h-4" strokeWidth={2} />
                  )}
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="bg-[#2A1816] border border-[#C04A3A] rounded-[3px] px-3 py-2 text-xs text-[#E57A6C] font-mono-tabular">
                [ERR] {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mech-btn mech-btn-primary w-full h-11 font-heading text-sm font-bold flex items-center justify-center gap-2"
            >
              <KeyRound className="w-4 h-4" strokeWidth={2} />
              {loading ? 'MEMVERIFIKASI...' : 'BUKA LOG MOTOR'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
