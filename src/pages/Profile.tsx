import { useEffect, useState } from 'react';
import Navbar from '@/components/Navbar';
import { useAuth } from '@/contexts/AuthContext';
import { useGame } from '@/contexts/GameContext';
import StreakHeatmap from '@/components/StreakHeatmap';
import { motion } from 'framer-motion';
import { User, Edit2, Lock, Unlink2, Check, X } from 'lucide-react';
import { apiGet, apiPost } from '@/lib/api';
import { validatePassword, PASSWORD_RULES_MESSAGE } from '@/lib/validation';

const Profile = () => {
  const { user, updateProfile, changePassword, getLinkedAccounts, unlinkAccount } = useAuth();
  const { xp, level, streak, totalSessions } = useGame();
  
  // Profile editing state
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState({
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
    studyField: user?.studyField || '',
    studyYear: user?.studyYear || '',
    university: user?.university || '',
    preferredStudyTime: user?.preferredStudyTime || '',
    studyChallenge: user?.studyChallenge || '',
    educationLevel: user?.educationLevel || '',
    institutionName: user?.institutionName || '',
    gradeLevel: user?.gradeLevel || '',
    degreeProgramme: user?.degreeProgramme || ''
  });
  
  // Password change state
  const [showPasswordChange, setShowPasswordChange] = useState(false);
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [passwordMessage, setPasswordMessage] = useState('');
  
  // Linked accounts state
  const [linkedAccounts, setLinkedAccounts] = useState<Array<{ provider: string; linkedAt: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  // 2FA state
  const [twoFAEnabled, setTwoFAEnabled] = useState(false);
  const [setupSecret, setSetupSecret] = useState<string | null>(null);
  const [setupQrCode, setSetupQrCode] = useState<string | null>(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    setEditData({
      firstName: user?.firstName || '',
      lastName: user?.lastName || '',
      studyField: user?.studyField || '',
      studyYear: user?.studyYear || '',
      university: user?.university || '',
      preferredStudyTime: user?.preferredStudyTime || '',
      studyChallenge: user?.studyChallenge || '',
      educationLevel: user?.educationLevel || '',
      institutionName: user?.institutionName || '',
      gradeLevel: user?.gradeLevel || '',
      degreeProgramme: user?.degreeProgramme || ''
    });
  }, [user]);

  useEffect(() => {
    const loadStatus = async () => {
      try {
        const res = await apiGet<{ enabled: boolean }>('2fa/status');
        if (res.success && res.data) {
          setTwoFAEnabled(Boolean(res.data.enabled));
        }
        
        const accounts = await getLinkedAccounts();
        setLinkedAccounts(accounts);
      } catch {
        // Ignore status loading errors
      }
    };
    void loadStatus();
  }, [getLinkedAccounts]);

  const handleSaveProfile = async () => {
    setError('');
    setLoading(true);
    try {
      await updateProfile({
        ...editData,
        gradeLevel: editData.gradeLevel ? Number(editData.gradeLevel) : undefined,
      });
      setIsEditing(false);
      setStatusMessage('Profile updated successfully');
      setTimeout(() => setStatusMessage(''), 3000);
    } catch (err) {
      setError((err as Error).message || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async () => {
    setPasswordMessage('');
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setPasswordMessage('Passwords do not match');
      return;
    }
    if (!validatePassword(passwordData.newPassword)) {
      setPasswordMessage(PASSWORD_RULES_MESSAGE);
      return;
    }
    
    setLoading(true);
    try {
      await changePassword(passwordData.currentPassword, passwordData.newPassword);
      setPasswordMessage('Password changed successfully');
      setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setShowPasswordChange(false);
      setTimeout(() => setPasswordMessage(''), 3000);
    } catch (err) {
      setPasswordMessage((err as Error).message || 'Failed to change password');
    } finally {
      setLoading(false);
    }
  };

  const handleUnlinkAccount = async (provider: string) => {
    if (!window.confirm(`Unlink ${provider} account?`)) return;
    
    setLoading(true);
    try {
      await unlinkAccount(provider);
      setLinkedAccounts(linkedAccounts.filter(acc => acc.provider !== provider));
      setStatusMessage(`${provider} unlinked successfully`);
      setTimeout(() => setStatusMessage(''), 3000);
    } catch (err) {
      setError((err as Error).message || `Failed to unlink ${provider}`);
    } finally {
      setLoading(false);
    }
  };

  const startTwoFASetup = async () => {
    setStatusMessage('');
    setBackupCodes([]);
    try {
      const res = await apiPost<{ secret: string; qrCode: string }>('2fa/enable', {});
      if (!res.success || !res.data) {
        setStatusMessage(res.error || 'Could not start 2FA setup.');
        return;
      }
      setSetupSecret(res.data.secret);
      setSetupQrCode(res.data.qrCode);
    } catch {
      setStatusMessage('Could not start 2FA setup.');
    }
  };

  const completeTwoFASetup = async () => {
    if (!setupSecret || !verifyCode.trim()) return;
    setStatusMessage('');
    try {
      const res = await apiPost<{ backupCodes: string[] }>('2fa/verify', {
        secret: setupSecret,
        code: verifyCode.trim()
      });

      if (!res.success || !res.data) {
        setStatusMessage(res.error || 'Invalid code.');
        return;
      }

      setTwoFAEnabled(true);
      setBackupCodes(res.data.backupCodes || []);
      setSetupSecret(null);
      setSetupQrCode(null);
      setVerifyCode('');
      setStatusMessage('2FA enabled successfully. Save your backup codes.');
    } catch {
      setStatusMessage('Invalid code.');
    }
  };

  const disableTwoFA = async () => {
    setStatusMessage('');
    try {
      const res = await apiPost<{ disabled: boolean }>('2fa/disable', {});
      if (!res.success) {
        setStatusMessage(res.error || 'Failed to disable 2FA.');
        return;
      }
      setTwoFAEnabled(false);
      setSetupSecret(null);
      setSetupQrCode(null);
      setVerifyCode('');
      setBackupCodes([]);
      setStatusMessage('2FA disabled.');
    } catch {
      setStatusMessage('Failed to disable 2FA.');
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="max-w-2xl mx-auto px-6 py-10">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-10"
        >
          <div className="w-20 h-20 bg-secondary border border-border rounded-full flex items-center justify-center mx-auto mb-4">
            <User className="w-10 h-10 text-muted-foreground" />
          </div>
          <h1 className="text-foreground" style={{ fontFamily: "'Lora', serif", fontSize: '28px', fontWeight: 500 }}>
            {user?.name || 'Student'}
          </h1>
          <p className="text-muted-foreground" style={{ fontSize: '14px' }}>{user?.email}</p>
          <div className="mt-4 flex justify-center gap-3">
            <button
              className="px-3 py-2 rounded-md bg-white text-sm border"
              onClick={async () => {
                try {
                  const res = await apiPost<{ linkToken: string }>('oauth/link/initiate', {});
                  if (res.success && res.data?.linkToken) {
                    const state = JSON.stringify({ linkToken: res.data.linkToken });
                    window.location.href = `${import.meta.env.VITE_API_BASE_URL || ''}/api/oauth/google/start?state=${encodeURIComponent(state)}`;
                  }
                } catch (e) { /* ignore */ }
              }}
            >Link Google</button>
            <button
              className="px-3 py-2 rounded-md bg-white text-sm border"
              onClick={async () => {
                try {
                  const res = await apiPost<{ linkToken: string }>('oauth/link/initiate', {});
                  if (res.success && res.data?.linkToken) {
                    const state = JSON.stringify({ linkToken: res.data.linkToken });
                    window.location.href = `${import.meta.env.VITE_API_BASE_URL || ''}/api/oauth/linkedin/start?state=${encodeURIComponent(state)}`;
                  }
                } catch (e) { }
              }}
            >Link LinkedIn</button>
            <button
              className="px-3 py-2 rounded-md bg-white text-sm border"
              onClick={async () => {
                try {
                  const res = await apiPost<{ linkToken: string }>('oauth/link/initiate', {});
                  if (res.success && res.data?.linkToken) {
                    const state = JSON.stringify({ linkToken: res.data.linkToken });
                    window.location.href = `${import.meta.env.VITE_API_BASE_URL || ''}/api/oauth/apple/start?state=${encodeURIComponent(state)}`;
                  }
                } catch (e) { }
              }}
            >Link Apple</button>
          </div>
        </motion.div>

        <div className="grid grid-cols-3 gap-4 mb-8">
          {[
            { label: 'Level', value: `${level.level} — ${level.title}` },
            { label: 'Total XP', value: xp.toLocaleString() },
            { label: 'Streak', value: `${streak} day${streak !== 1 ? 's' : ''}` },
          ].map(s => (
            <div key={s.label} className="bg-card border border-border rounded-2xl p-5 text-center">
              <div className="text-foreground" style={{ fontFamily: "'Lora', serif", fontSize: '20px', fontWeight: 500 }}>{s.value}</div>
              <div className="text-muted-foreground mt-1" style={{ fontSize: '13px' }}>{s.label}</div>
            </div>
          ))}
        </div>

        <div className="bg-card border border-border rounded-2xl p-5 mb-8 text-center">
          <div className="text-foreground" style={{ fontSize: '14px' }}>{totalSessions} focus sessions completed</div>
        </div>

        <div className="grid gap-6 mb-8">
          <div className="bg-card border border-border rounded-2xl p-5">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2 className="text-foreground" style={{ fontFamily: "'Lora', serif", fontSize: '22px', fontWeight: 500 }}>
                Profile details
              </h2>
              <button
                className="px-3 py-2 rounded-md bg-white text-sm border"
                onClick={() => setIsEditing((value) => !value)}
              >
                {isEditing ? 'Cancel' : 'Edit profile'}
              </button>
            </div>

            {isEditing ? (
              <div className="grid gap-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <input
                    value={editData.firstName}
                    onChange={(e) => setEditData({ ...editData, firstName: e.target.value })}
                    placeholder="First name"
                    className="w-full border border-border rounded-xl px-4 py-2 bg-background text-foreground"
                  />
                  <input
                    value={editData.lastName}
                    onChange={(e) => setEditData({ ...editData, lastName: e.target.value })}
                    placeholder="Last name"
                    className="w-full border border-border rounded-xl px-4 py-2 bg-background text-foreground"
                  />
                </div>
                <select
                  value={editData.educationLevel}
                  onChange={(e) => setEditData({ ...editData, educationLevel: e.target.value })}
                  className="w-full border border-border rounded-xl px-4 py-2 bg-background text-foreground"
                >
                  <option value="">Select education level</option>
                  <option value="high_school">High School</option>
                  <option value="university">University</option>
                </select>
                {editData.educationLevel === 'high_school' ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <input
                      value={editData.gradeLevel}
                      onChange={(e) => setEditData({ ...editData, gradeLevel: e.target.value })}
                      placeholder="Grade level (10, 11, 12)"
                      type="number"
                      min="8"
                      max="12"
                      className="w-full border border-border rounded-xl px-4 py-2 bg-background text-foreground"
                    />
                    <input
                      value={editData.institutionName}
                      onChange={(e) => setEditData({ ...editData, institutionName: e.target.value })}
                      placeholder="School name"
                      className="w-full border border-border rounded-xl px-4 py-2 bg-background text-foreground"
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <input
                      value={editData.studyField}
                      onChange={(e) => setEditData({ ...editData, studyField: e.target.value })}
                      placeholder="Study field"
                      className="w-full border border-border rounded-xl px-4 py-2 bg-background text-foreground"
                    />
                    <input
                      value={editData.studyYear}
                      onChange={(e) => setEditData({ ...editData, studyYear: e.target.value })}
                      placeholder="Study year"
                      className="w-full border border-border rounded-xl px-4 py-2 bg-background text-foreground"
                    />
                  </div>
                )}
                <input
                  value={editData.studyChallenge}
                  onChange={(e) => setEditData({ ...editData, studyChallenge: e.target.value })}
                  placeholder="Biggest study challenge"
                  className="w-full border border-border rounded-xl px-4 py-2 bg-background text-foreground"
                />
                <div className="flex gap-2">
                  <button className="px-3 py-2 rounded-md bg-white text-sm border" onClick={handleSaveProfile} disabled={loading}>
                    Save changes
                  </button>
                  <button
                    className="px-3 py-2 rounded-md bg-white text-sm border"
                    onClick={() => {
                      setEditData({
                        firstName: user?.firstName || '',
                        lastName: user?.lastName || '',
                        studyField: user?.studyField || '',
                        studyYear: user?.studyYear || '',
                        university: user?.university || '',
                        preferredStudyTime: user?.preferredStudyTime || '',
                        studyChallenge: user?.studyChallenge || '',
                        educationLevel: user?.educationLevel || '',
                        institutionName: user?.institutionName || '',
                        gradeLevel: user?.gradeLevel || '',
                        degreeProgramme: user?.degreeProgramme || ''
                      });
                      setIsEditing(false);
                    }}
                  >
                    Reset
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid gap-2 text-sm text-muted-foreground">
                <div><span className="text-foreground">Name:</span> {user?.firstName} {user?.lastName}</div>
                <div><span className="text-foreground">Field:</span> {user?.studyField || 'Not set'}</div>
                <div><span className="text-foreground">Year:</span> {user?.studyYear || 'Not set'}</div>
                <div><span className="text-foreground">Challenge:</span> {user?.studyChallenge || 'Not set'}</div>
              </div>
            )}

            {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
            {statusMessage && <p className="mt-3 text-sm text-muted-foreground">{statusMessage}</p>}
          </div>

          <div className="bg-card border border-border rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <Lock className="w-4 h-4 text-muted-foreground" />
              <h2 className="text-foreground" style={{ fontFamily: "'Lora', serif", fontSize: '22px', fontWeight: 500 }}>
                Security
              </h2>
            </div>

            <div className="grid gap-4">
              <div>
                <button
                  className="px-3 py-2 rounded-md bg-white text-sm border"
                  onClick={() => setShowPasswordChange((value) => !value)}
                >
                  {showPasswordChange ? 'Hide password form' : 'Change password'}
                </button>
              </div>

              {showPasswordChange && (
                <div className="grid gap-3">
                  <input
                    type="password"
                    value={passwordData.currentPassword}
                    onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                    placeholder="Current password"
                    className="w-full border border-border rounded-xl px-4 py-2 bg-background text-foreground"
                  />
                  <input
                    type="password"
                    value={passwordData.newPassword}
                    onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                    placeholder="New password"
                    className="w-full border border-border rounded-xl px-4 py-2 bg-background text-foreground"
                  />
                  <input
                    type="password"
                    value={passwordData.confirmPassword}
                    onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                    placeholder="Confirm new password"
                    className="w-full border border-border rounded-xl px-4 py-2 bg-background text-foreground"
                  />
                  <div className="flex gap-2">
                    <button className="px-3 py-2 rounded-md bg-white text-sm border" onClick={handleChangePassword} disabled={loading}>
                      Update password
                    </button>
                    <button
                      className="px-3 py-2 rounded-md bg-white text-sm border"
                      onClick={() => {
                        setShowPasswordChange(false);
                        setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
                        setPasswordMessage('');
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                  {passwordMessage && <p className="text-sm text-muted-foreground">{passwordMessage}</p>}
                </div>
              )}

              <div>
                <div className="flex items-center gap-2 mb-3">
                  <Unlink2 className="w-4 h-4 text-muted-foreground" />
                  <p className="text-foreground" style={{ fontSize: '14px', fontWeight: 500 }}>Linked accounts</p>
                </div>

                {linkedAccounts.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No linked accounts yet.</p>
                ) : (
                  <div className="grid gap-2">
                    {linkedAccounts.map((account) => (
                      <div key={account.provider} className="flex items-center justify-between gap-3 border rounded-xl px-3 py-2">
                        <div>
                          <div className="text-sm text-foreground capitalize">{account.provider}</div>
                          <div className="text-xs text-muted-foreground">
                            Linked {new Date(account.linkedAt).toLocaleDateString()}
                          </div>
                        </div>
                        <button
                          className="px-3 py-2 rounded-md bg-white text-sm border"
                          onClick={() => handleUnlinkAccount(account.provider)}
                          disabled={loading}
                        >
                          Unlink
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="bg-card border border-border rounded-2xl p-5 mb-8">
          <h2 className="text-foreground mb-2" style={{ fontFamily: "'Lora', serif", fontSize: '22px', fontWeight: 500 }}>
            Two-Factor Authentication
          </h2>
          <p className="text-muted-foreground mb-4" style={{ fontSize: '13px' }}>
            Status: {twoFAEnabled ? 'Enabled' : 'Disabled'}
          </p>

          {!twoFAEnabled && !setupQrCode && (
            <button className="px-3 py-2 rounded-md bg-white text-sm border" onClick={startTwoFASetup}>
              Set up 2FA
            </button>
          )}

          {!twoFAEnabled && setupQrCode && (
            <div className="space-y-3">
              <img src={setupQrCode} alt="2FA QR Code" className="w-44 h-44 border rounded-lg" />
              <p className="text-muted-foreground" style={{ fontSize: '12px' }}>
                Scan this QR code in your authenticator app, then enter the 6-digit code below.
              </p>
              <input
                type="text"
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value)}
                placeholder="Enter authenticator code"
                className="w-full max-w-xs border border-border rounded-xl px-4 py-2 bg-background text-foreground"
              />
              <div className="flex gap-2">
                <button className="px-3 py-2 rounded-md bg-white text-sm border" onClick={completeTwoFASetup}>
                  Verify and enable
                </button>
                <button
                  className="px-3 py-2 rounded-md bg-white text-sm border"
                  onClick={() => {
                    setSetupSecret(null);
                    setSetupQrCode(null);
                    setVerifyCode('');
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {twoFAEnabled && (
            <button className="px-3 py-2 rounded-md bg-white text-sm border" onClick={disableTwoFA}>
              Disable 2FA
            </button>
          )}

          {backupCodes.length > 0 && (
            <div className="mt-4">
              <p className="text-foreground mb-2" style={{ fontSize: '13px' }}>Backup codes (save these):</p>
              <div className="grid grid-cols-2 gap-2 max-w-sm">
                {backupCodes.map(code => (
                  <div key={code} className="border rounded-md px-2 py-1 text-xs text-center">
                    {code}
                  </div>
                ))}
              </div>
            </div>
          )}

          {statusMessage && (
            <p className="mt-3 text-sm text-muted-foreground">{statusMessage}</p>
          )}
        </div>

        <StreakHeatmap />
      </div>
    </div>
  );
};

export default Profile;
