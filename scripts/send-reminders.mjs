import { createClient } from '@supabase/supabase-js';
import webpush from 'web-push';

function getTodayWibDate() {
  // Gunakan zona waktu Asia/Jakarta (WIB) agar jadwal harian sesuai Indonesia
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year').value;
  const m = parts.find((p) => p.type === 'month').value;
  const d = parts.find((p) => p.type === 'day').value;
  return `${y}-${m}-${d}`;
}

function addMonths(dateStr, months) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const total = y * 12 + (m - 1) + months;
  const ty = Math.floor(total / 12);
  const tm = (total % 12) + 1;
  const maxDay = new Date(Date.UTC(ty, tm, 0)).getUTCDate();
  return `${ty}-${String(tm).padStart(2, '0')}-${String(Math.min(d, maxDay)).padStart(2, '0')}`;
}

function diffDays(target, ref) {
  const [ty, tm, td] = target.split('-').map(Number);
  const [ry, rm, rd] = ref.split('-').map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(ry, rm - 1, rd)) / 86_400_000);
}

export async function runReminderCheck() {
  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const vapidPublicKey = process.env.VAPID_PUBLIC_KEY;
  const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;
  const vapidSubject = process.env.VAPID_SUBJECT || 'mailto:owner@motobi200.app';

  if (!supabaseUrl || !serviceRoleKey || !vapidPublicKey || !vapidPrivateKey) {
    throw new Error('Missing SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, or VAPID keys.');
  }

  webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
  const supabase = createClient(supabaseUrl, serviceRoleKey);

  const today = getTodayWibDate();

  const { data: items, error: itemsErr } = await supabase.from('service_items').select('*');
  if (itemsErr) throw itemsErr;

  const { data: subs, error: subsErr } = await supabase.from('push_subscriptions').select('*');
  if (subsErr) throw subsErr;

  if (!subs || subs.length === 0) {
    return { today, sent: 0, reason: 'no_subscriptions' };
  }

  let totalSent = 0;

  for (const item of items || []) {
    if (!item.last_changed_at) continue;
    const dueDate = addMonths(item.last_changed_at, item.interval_months);
    const remaining = diffDays(dueDate, today);

    let notification = null;
    let updateCol = null;

    if (remaining < 0 && item.notified_overdue_due !== dueDate) {
      notification = {
        title: `LEWAT JATUH TEMPO: ${item.name} (Motobi 200 EVO)`,
        body: `Servis ${item.name} sudah lewat ${Math.abs(remaining)} hari (jatuh tempo ${dueDate}). Segera ganti!`,
        tag: `motobi-overdue-${item.id}`,
        url: '/',
      };
      updateCol = { notified_overdue_due: dueDate };
    } else if (remaining >= 0 && remaining <= 7 && item.notified_warning_due !== dueDate) {
      notification = {
        title: `Pengingat Servis: ${item.name} (Motobi 200 EVO)`,
        body:
          remaining === 0
            ? `Hari ini jatuh tempo servis ${item.name}!`
            : `${remaining} hari lagi menuju jatuh tempo servis ${item.name} (${dueDate}).`,
        tag: `motobi-warning-${item.id}`,
        url: '/',
      };
      updateCol = { notified_warning_due: dueDate };
    }

    if (!notification || !updateCol) continue;

    let sentForItem = 0;
    for (const sub of subs) {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          JSON.stringify(notification),
        );
        sentForItem += 1;
        totalSent += 1;
      } catch (err) {
        if (err && (err.statusCode === 404 || err.statusCode === 410)) {
          await supabase.from('push_subscriptions').delete().eq('id', sub.id);
        } else {
          console.error('Gagal kirim push:', err?.message || err);
        }
      }
    }

    if (sentForItem > 0) {
      await supabase.from('service_items').update(updateCol).eq('id', item.id);
    }
  }

  return { today, sent: totalSent };
}

// Izinkan dijalankan langsung via CLI (`node scripts/send-reminders.mjs`)
if (import.meta.url === `file://${process.argv[1]}`) {
  runReminderCheck()
    .then((res) => {
      console.log('Reminder check result:', JSON.stringify(res));
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
