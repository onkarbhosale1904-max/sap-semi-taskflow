import React, { useEffect, useState } from 'react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function Notifications() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [settings, setSettings] = useState(null);
  const [savedMsg, setSavedMsg] = useState('');

  const load = async () => {
    const res = await apiRequest('/notifications');
    setItems(res.notifications || []);
    if (user.role === 'Admin') {
      const sRes = await apiRequest('/notifications/settings');
      setSettings(sRes.settings);
    }
  };

  useEffect(() => { load(); }, []);

  const markAllRead = async () => {
    await apiRequest('/notifications/mark-all-read', { method: 'POST' });
    load();
  };

  const saveSettings = async (e) => {
    e.preventDefault();
    const res = await apiRequest('/notifications/settings', { method: 'PUT', body: JSON.stringify(settings) });
    setSettings(res.settings);
    setSavedMsg('Notification settings saved.');
    setTimeout(() => setSavedMsg(''), 3000);
  };

  return (
    <div>
      <div className="card-header">
        <h2 style={{ fontSize: 20, fontWeight: 800 }}>Notifications</h2>
        <button className="btn btn-sm" onClick={markAllRead}>Mark All as Read</button>
      </div>

      {user.role === 'Admin' && settings && (
        <div className="card">
          <div className="card-title" style={{ marginBottom: 12 }}>Global Notification Channels & Rules (Admin)</div>
          {savedMsg && <div style={{ color: '#16a34a', marginBottom: 8, fontWeight: 600 }}>{savedMsg}</div>}
          <form onSubmit={saveSettings}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, marginBottom: 12 }}>
              {[
                ['in_app_enabled', 'In-App Alerts'],
                ['email_enabled', 'Email (SMTP)'],
                ['whatsapp_enabled', 'WhatsApp Cloud API'],
                ['notify_on_assign', 'On Assignment'],
                ['notify_on_status_change', 'On Status Change'],
                ['notify_on_submit', 'On Submission'],
                ['notify_on_review', 'On Approval/Rejection'],
                ['notify_on_overdue', 'On Overdue']
              ].map(([key, label]) => (
                <label key={key} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                  <input type="checkbox" checked={Boolean(settings[key])} onChange={(e) => setSettings({ ...settings, [key]: e.target.checked })} />
                  {label}
                </label>
              ))}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <label style={{ fontSize: 13 }}>Reminder Hours Before Due:</label>
              <input type="number" className="input" style={{ width: 80 }} min={1} max={48} value={settings.reminder_hours_before} onChange={(e) => setSettings({ ...settings, reminder_hours_before: Number(e.target.value) })} />
              <button className="btn btn-primary btn-sm" type="submit">Save Settings</button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        {items.length === 0 ? (
          <div style={{ color: 'var(--text-muted)' }}>No notifications yet.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {items.map((n) => (
              <div key={n.id} style={{ padding: 12, borderRadius: 8, border: '1px solid var(--border-color)', background: n.is_read ? 'transparent' : 'var(--bg-subtle)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <strong>{n.title}</strong>
                  <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{new Date(n.created_at).toLocaleString()}</span>
                </div>
                <div style={{ marginTop: 4, color: 'var(--text-secondary)', fontSize: 13 }}>{n.message}</div>
                <div style={{ marginTop: 6, fontSize: 11, color: 'var(--text-muted)' }}>
                  Channels: In-App ✓ {n.email_sent ? '· Email ✓' : ''} {n.whatsapp_sent ? '· WhatsApp ✓' : ''}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
