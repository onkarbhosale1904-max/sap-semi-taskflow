import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

export default function Profile() {
  const { user, refreshUser } = useAuth();
  const [profile, setProfile] = useState({ full_name: user?.full_name || '', phone: user?.phone || '', designation: user?.designation || '' });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [msg, setMsg] = useState('');

  const saveProfile = async (e) => {
    e.preventDefault();
    await apiRequest('/auth/profile', { method: 'PUT', body: JSON.stringify(profile) });
    await refreshUser();
    setMsg('Profile updated successfully.');
  };

  const changePassword = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/auth/change-password', { method: 'POST', body: JSON.stringify(pw) });
      setMsg(res.message);
      setPw({ currentPassword: '', newPassword: '' });
    } catch (err) {
      setMsg(err.message);
    }
  };

  return (
    <div style={{ maxWidth: 680 }}>
      <h2 style={{ fontSize: 20, fontWeight: 800, marginBottom: 16 }}>My Profile & Security</h2>
      {msg && <div className="card" style={{ padding: 12, color: '#15803d', fontWeight: 600 }}>{msg}</div>}

      <div className="card">
        <div className="card-title" style={{ marginBottom: 12 }}>Account Information</div>
        <form onSubmit={saveProfile}>
          <div className="form-group"><label className="form-label">Full Name</label><input className="input" value={profile.full_name} onChange={(e) => setProfile({ ...profile, full_name: e.target.value })} /></div>
          <div className="form-group"><label className="form-label">WhatsApp Phone (E.164)</label><input className="input" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} /></div>
          <div className="form-group"><label className="form-label">Designation</label><input className="input" value={profile.designation} onChange={(e) => setProfile({ ...profile, designation: e.target.value })} /></div>
          <button className="btn btn-primary" type="submit">Update Profile</button>
        </form>
      </div>

      <div className="card">
        <div className="card-title" style={{ marginBottom: 12 }}>Change Password</div>
        <form onSubmit={changePassword}>
          <div className="form-group"><label className="form-label">Current Password</label><input className="input" type="password" required value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} /></div>
          <div className="form-group"><label className="form-label">New Password (8+ chars)</label><input className="input" type="password" required minLength={8} value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} /></div>
          <button className="btn btn-primary" type="submit">Update Password</button>
        </form>
      </div>
    </div>
  );
}
