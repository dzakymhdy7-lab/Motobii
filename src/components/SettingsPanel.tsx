import { useEffect, useState } from 'react';
import { Bell, BellOff, Download, Info, Lock, Smartphone } from 'lucide-react';
import { removePushSubscription, upsertPushSubscription } from '../lib/api';
import {
  isIosDevice,
  isStandalonePwa,
  isWebPushSupported,
  urlBase64ToUint8Array,
} from '../lib/push';

interface SettingsPanelProps {
  onDownloadBackup: () => void;
  onLockDevice: () => void;
}

export function SettingsPanel({ onDownloadBackup, onLockDevice }: SettingsPanelProps) {
  const [pushSupported] = useState(isWebPushSupported());
  const [iosNeedsInstall] = useState(isIosDevice() && !isStandalonePwa());
  const [permission, setPermission] = useState<NotificationPermission>(
    typeof Notification !== 'undefined' ? Notification.permission : 'default',
  );
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const vapidPublicKey = (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined)?.trim() ?? '';

  useEffect(() => {
    if (!pushSupported) return;
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setSubscribed(Boolean(sub)))
      .catch(() => setSubscribed(false));
  }, [pushSupported]);

  async function enablePush() {
    if (!pushSupported) return;
    setBusy(true);
    setMessage(null);
    try {
      const perm = await Notification.requestPermission();
      setPermission(perm);
      if (perm !== 'granted') {
        setMessage('Izin notifikasi ditolak oleh browser.');
        return;
      }

      if (!vapidPublicKey) {
        setMessage('VITE_VAPID_PUBLIC_KEY belum diisi di .env (notifikasi lokal tetap aktif).');
        return;
      }

      const registration = await navigator.serviceWorker.ready;
      const existing = await registration.pushManager.getSubscription();
      const subscription =
        existing ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        }));

      await upsertPushSubscription(subscription);
      setSubscribed(true);
      setMessage('Web Push aktif di perangkat ini. Pengingat dikirim 7 hari sebelum jatuh tempo & saat lewat.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Gagal mengaktifkan Web Push.');
    } finally {
      setBusy(false);
    }
  }

  async function disablePush() {
    if (!pushSupported) return;
    setBusy(true);
    setMessage(null);
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        await removePushSubscription(subscription.endpoint);
        await subscription.unsubscribe();
      }
      setSubscribed(false);
      setMessage('Langganan Web Push dinonaktifkan untuk perangkat ini.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Gagal menonaktifkan Web Push.');
    } finally {
      setBusy(false);
    }
  }

  async function sendLocalTestNotification() {
    if (!('serviceWorker' in navigator)) return;
    try {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification('Tes Pengingat // Motobi 200 EVO', {
        body: 'Notifikasi servis berkala aktif di perangkat ini.',
        icon: '/icons/icon-192.png',
        badge: '/icons/icon-192.png',
      });
    } catch {
      setMessage('Pastikan izin notifikasi sudah diizinkan di browser.');
    }
  }

  return (
    <section className="metal-plate overflow-hidden">
      <div className="px-4 py-3 border-b border-[#2A2825] bg-[#171614] flex items-center justify-between">
        <h2 className="font-heading text-base font-bold text-[#EAE6DF]">
          SISTEM // NOTIFIKASI, BACKUP &amp; KEAMANAN
        </h2>
        <span className="font-mono-tabular text-[11px] text-[#8A857E]">[PWA.SYS]</span>
      </div>

      <div className="divide-y divide-[#2A2825]">
        {/* Web Push Section */}
        <div className="p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#E07A2E]" strokeWidth={2} />
                <h3 className="font-heading text-sm font-bold text-[#EAE6DF]">
                  NOTIFIKASI WEB PUSH PENGINGAT SERVIS
                </h3>
              </div>
              <p className="text-xs text-[#8A857E] mt-1">
                Mengirim pengingat otomatis 7 hari sebelum jatuh tempo dan saat sudah lewat jatuh tempo.
              </p>
            </div>

            <span
              className={`font-mono-tabular text-[11px] px-2 py-0.5 rounded-[3px] border ${
                subscribed
                  ? 'border-[#6B8E23] text-[#8FB935] bg-[#6B8E23]/10'
                  : 'border-[#33302D] text-[#8A857E] bg-[#0E0E0D]'
              }`}
            >
              {subscribed ? '[PUSH.AKTIF]' : `[IZIN: ${permission.toUpperCase()}]`}
            </span>
          </div>

          {/* Catatan Wajib iPhone / iOS 16.4+ */}
          <div className="rounded-[3px] bg-[#0E0E0D] border border-[#33302D] p-3 flex items-start gap-2.5">
            <Smartphone className="w-4 h-4 text-[#D4A338] shrink-0 mt-0.5" strokeWidth={2} />
            <div className="text-xs text-[#EAE6DF]/85 leading-relaxed">
              <strong className="text-[#D4A338]">Catatan khusus iPhone (iOS):</strong> Di iPhone/iPad,
              Web Push <strong>hanya berjalan jika aplikasi ini dipasang ke Layar Utama</strong>{' '}
              (buka di Safari → tekan tombol <em>Share</em> → pilih <em>Tambah ke Layar Utama / Add to Home Screen</em>)
              pada <strong>iOS 16.4 atau lebih baru</strong>.
              {iosNeedsInstall && (
                <span className="block mt-1 text-[#E07A2E] font-mono-tabular">
                  [DETEKSI iOS] Anda sedang membuka dari browser Safari. Pasang ke Layar Utama dulu untuk mengaktifkan Push.
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!pushSupported ? (
              <span className="font-mono-tabular text-xs text-[#8A857E] flex items-center gap-1.5">
                <Info className="w-4 h-4" strokeWidth={2} />
                Browser ini belum mendukung Web Push API.
              </span>
            ) : subscribed ? (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={disablePush}
                  className="mech-btn mech-btn-secondary h-10 px-3.5 font-heading text-xs font-bold flex items-center gap-1.5"
                >
                  <BellOff className="w-4 h-4" strokeWidth={2} />
                  NONAKTIFKAN PUSH
                </button>
                <button
                  type="button"
                  onClick={sendLocalTestNotification}
                  className="mech-btn mech-btn-secondary h-10 px-3.5 font-mono-tabular text-xs"
                >
                  Tes Notifikasi
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={enablePush}
                className="mech-btn mech-btn-primary h-10 px-4 font-heading text-xs font-bold flex items-center gap-1.5"
              >
                <Bell className="w-4 h-4" strokeWidth={2} />
                {busy ? 'MENGHUBUNGKAN...' : 'AKTIFKAN PENGINGAT PUSH'}
              </button>
            )}
          </div>

          {message && (
            <p className="font-mono-tabular text-xs text-[#E07A2E] bg-[#0E0E0D] border border-[#33302D] px-3 py-2 rounded-[3px]">
              {message}
            </p>
          )}
        </div>

        {/* Backup JSON & Kunci Perangkat */}
        <div className="p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-heading text-sm font-bold text-[#EAE6DF]">
              BACKUP DATA JSON &amp; KUNCI PERANGKAT
            </h3>
            <p className="text-xs text-[#8A857E] mt-0.5">
              Seluruh riwayat tersimpan permanen. Unduh salinan JSON kapan saja.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onDownloadBackup}
              className="mech-btn mech-btn-secondary h-10 px-3.5 font-heading text-xs font-bold flex items-center gap-1.5"
            >
              <Download className="w-4 h-4 text-[#E07A2E]" strokeWidth={2} />
              BACKUP JSON
            </button>

            <button
              type="button"
              onClick={onLockDevice}
              className="mech-btn mech-btn-danger h-10 px-3.5 font-heading text-xs font-bold flex items-center gap-1.5"
            >
              <Lock className="w-4 h-4" strokeWidth={2} />
              KUNCI PERANGKAT
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
