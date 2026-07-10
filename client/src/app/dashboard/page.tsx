'use client';

import React, { useEffect, useState } from 'react';
import { useAuthStore } from '../../store/auth';
import { useWorkspaceStore } from '../../store/workspace';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  LogOut, Plus, LogIn, Settings, FolderPlus, Compass, 
  User, Mail, Sun, Moon, Bell, BellOff, X, Camera, CheckCircle
} from 'lucide-react';

export default function DashboardPage() {
  const { user, logout, updateProfile, updateSettings, isAuthenticated, loading: authLoading } = useAuthStore();
  const { workspaces, fetchWorkspaces, createWorkspace, joinWorkspace, deleteWorkspace } = useWorkspaceStore();
  const router = useRouter();

  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);

  // Form states
  const [wsName, setWsName] = useState('');
  const [wsDesc, setWsDesc] = useState('');
  const [wsIcon, setWsIcon] = useState('💼');
  const [joinCode, setJoinCode] = useState('');

  // Profile Edit states
  const [profName, setProfName] = useState('');
  const [profEmail, setProfEmail] = useState('');
  const [profPass, setProfPass] = useState('');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState('');
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Route guard
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push('/login');
    }
  }, [isAuthenticated, authLoading, router]);

  // Load workspaces
  useEffect(() => {
    if (isAuthenticated) {
      fetchWorkspaces();
    }
  }, [isAuthenticated, fetchWorkspaces]);

  // Initialize profile values when settings opens
  useEffect(() => {
    if (user) {
      setProfName(user.name);
      setProfEmail(user.email);
      setAvatarPreview(user.avatar || '');
    }
  }, [user, showSettingsModal]);

  if (authLoading || !user) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-[#07090e] text-white">
        <div className="animate-pulse text-sm tracking-widest text-slate-400">LOADING WORKSPACES...</div>
      </div>
    );
  }

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wsName) return;

    const ws = await createWorkspace(wsName, wsDesc, wsIcon);
    if (ws) {
      setWsName('');
      setWsDesc('');
      setWsIcon('💼');
      setShowCreateModal(false);
      // Navigate to the newly created workspace
      router.push(`/workspace/${ws.id}`);
    }
  };

  const handleJoinWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode) return;

    const success = await joinWorkspace(joinCode);
    if (success) {
      setJoinCode('');
      setShowJoinModal(false);
      fetchWorkspaces();
    } else {
      alert('Failed to join workspace. Please check the invite code.');
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('name', profName);
    formData.append('email', profEmail);
    if (profPass) {
      formData.append('password', profPass);
    }
    if (avatarFile) {
      formData.append('avatar', avatarFile);
    }

    const success = await updateProfile(formData);
    if (success) {
      setProfPass('');
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    }
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setAvatarFile(file);
      setAvatarPreview(URL.createObjectURL(file));
    }
  };

  const toggleTheme = () => {
    const nextTheme = user.settings?.theme === 'light' ? 'dark' : 'light';
    updateSettings({ theme: nextTheme });
  };

  const toggleNotifications = () => {
    const nextNotifs = !user.settings?.notifications;
    updateSettings({ notifications: nextNotifs });
  };

  return (
    <div className="min-h-screen bg-background text-foreground transition-colors duration-300">
      {/* Navbar */}
      <header className="sticky top-0 z-40 bg-emerald-600 border-b border-emerald-700/60 px-6 py-4 flex items-center justify-between shadow-md">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-white/10 border border-white/20 text-white font-bold text-lg">
            SC
          </div>
          <span className="font-extrabold tracking-tight text-white text-lg">
            SynCo
          </span>
        </div>
        <div className="flex items-center gap-4">
          <button
            onClick={() => setShowSettingsModal(true)}
            className="p-2 rounded-xl text-emerald-100 hover:text-white hover:bg-white/10 transition-all cursor-pointer"
          >
            <Settings className="h-5 w-5" />
          </button>
          <div className="h-6 w-px bg-emerald-700"></div>
          <div className="flex items-center gap-3">
            {user.avatar ? (
              <img
                src={user.avatar.startsWith('/uploads') ? `http://localhost:5000${user.avatar}` : user.avatar}
                alt={user.name}
                className="h-9 w-9 rounded-xl object-cover border border-emerald-750"
              />
            ) : (
              <div className="h-9 w-9 rounded-xl bg-white/15 flex items-center justify-center font-bold text-white text-sm">
                {user.name.charAt(0).toUpperCase()}
              </div>
            )}
            <span className="text-sm font-semibold text-white hidden md:block">{user.name}</span>
          </div>
          <button
            onClick={() => logout()}
            className="p-2 rounded-xl text-emerald-100 hover:text-white hover:bg-white/10 transition-all cursor-pointer"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-6 py-10 space-y-10">
        {/* Welcome Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight text-emerald-600 dark:text-emerald-400">
              Workspaces
            </h2>
            <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
              Select an existing workspace or create/join a new one to start working.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowJoinModal(true)}
              className="px-4 py-2.5 bg-slate-200 hover:bg-slate-300 dark:bg-slate-800/80 dark:hover:bg-slate-800 text-slate-800 dark:text-white font-semibold text-sm rounded-xl transition-all cursor-pointer flex items-center gap-2 border border-slate-300/30"
            >
              <LogIn className="h-4 w-4" />
              Join Workspace
            </button>
            <button
              onClick={() => setShowCreateModal(true)}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-semibold text-sm rounded-xl transition-all cursor-pointer flex items-center gap-2 shadow-lg shadow-emerald-600/10"
            >
              <Plus className="h-4 w-4" />
              New Workspace
            </button>
          </div>
        </div>

        {/* Workspaces List */}
        {workspaces.length === 0 ? (
          <div className="glass-card rounded-3xl p-12 text-center border border-dashed border-slate-300 dark:border-slate-800">
            <div className="inline-flex p-4 bg-slate-100 dark:bg-slate-800/40 rounded-2xl mb-4 text-slate-400">
              <Compass className="h-8 w-8" />
            </div>
            <h3 className="text-lg font-bold text-emerald-600 dark:text-emerald-400 mb-1">No Workspaces Found</h3>
            <p className="text-slate-500 dark:text-slate-400 text-sm max-w-sm mx-auto mb-6">
              You aren't a member of any workspace yet. Create a new workspace or ask your team for an invite code.
            </p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-xl transition-all cursor-pointer"
            >
              Create Workspace
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {workspaces.map((ws) => (
              <motion.div
                key={ws.id}
                whileHover={{ y: -4 }}
                onClick={() => router.push(`/workspace/${ws.id}`)}
                className="glass-card rounded-2xl p-6 border border-slate-200 dark:border-slate-800/80 cursor-pointer flex flex-col justify-between hover:shadow-xl dark:hover:shadow-slate-900/50 transition-all group"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-3xl">{ws.icon || '💼'}</span>
                    <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400">
                      {ws.members.length} member{ws.members.length > 1 ? 's' : ''}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-2 group-hover:text-emerald-500 transition-colors">
                    {ws.name}
                  </h3>
                  <p className="text-slate-500 dark:text-slate-400 text-sm line-clamp-2">
                    {ws.description || 'No description provided.'}
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800/50 flex items-center justify-between text-xs text-slate-400 dark:text-slate-500">
                  <span>Code: <span className="font-mono text-slate-700 dark:text-slate-300 font-semibold">{ws.inviteCode}</span></span>
                  <span>Owner: {ws.owner === user.id ? 'You' : 'Member'}</span>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </main>

      {/* Modals & Dialogs (AnimatePresence) */}
      <AnimatePresence>
        {/* Create Workspace Modal */}
        {showCreateModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowCreateModal(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            ></motion.div>
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="glass-card w-full max-w-md rounded-2xl p-6 border border-slate-200 dark:border-slate-800 z-10 text-left"
            >
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400">Create Workspace</h3>
                <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-white cursor-pointer"><X className="h-5 w-5" /></button>
              </div>
              <form onSubmit={handleCreateWorkspace} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Workspace Emoji</label>
                  <select
                    value={wsIcon}
                    onChange={(e) => setWsIcon(e.target.value)}
                    className="w-full py-2.5 px-3 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-800 dark:text-white"
                  >
                    <option value="💼">💼 Workspace</option>
                    <option value="🚀">🚀 Launch</option>
                    <option value="⚡">⚡ Speed</option>
                    <option value="🎨">🎨 Creative</option>
                    <option value="🛠️">🛠️ Dev</option>
                    <option value="📈">📈 Growth</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Workspace Name</label>
                  <input
                    type="text"
                    required
                    value={wsName}
                    onChange={(e) => setWsName(e.target.value)}
                    className="w-full py-2.5 px-3 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-800 dark:text-white text-sm focus:outline-none focus:border-emerald-500"
                    placeholder="e.g. Acme Corporation"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Description</label>
                  <textarea
                    value={wsDesc}
                    onChange={(e) => setWsDesc(e.target.value)}
                    className="w-full py-2.5 px-3 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-800 dark:text-white text-sm focus:outline-none focus:border-emerald-500 h-20 resize-none"
                    placeholder="Brief details about team operations"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white text-sm font-semibold rounded-xl cursor-pointer"
                >
                  Create
                </button>
              </form>
            </motion.div>
          </div>
        )}

        {/* Join Workspace Modal */}
        {showJoinModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowJoinModal(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            ></motion.div>
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="glass-card w-full max-w-sm rounded-2xl p-6 border border-slate-200 dark:border-slate-800 z-10 text-left"
            >
              <div className="flex items-center justify-between mb-5">
                <h3 className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400">Join Workspace</h3>
                <button onClick={() => setShowJoinModal(false)} className="text-slate-400 hover:text-white cursor-pointer"><X className="h-5 w-5" /></button>
              </div>
              <form onSubmit={handleJoinWorkspace} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Invite Code</label>
                  <input
                    type="text"
                    required
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value)}
                    className="w-full py-2.5 px-3 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-800 dark:text-white text-sm font-mono focus:outline-none focus:border-emerald-500 uppercase"
                    placeholder="e.g. A9B8C7D6"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white text-sm font-semibold rounded-xl cursor-pointer"
                >
                  Join
                </button>
              </form>
            </motion.div>
          </div>
        )}

        {/* Settings Modal */}
        {showSettingsModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowSettingsModal(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            ></motion.div>
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="glass-card w-full max-w-lg rounded-2xl p-8 border border-slate-200 dark:border-slate-800 z-10 text-left overflow-y-auto max-h-[85vh]"
            >
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400">Profile Settings</h3>
                <button onClick={() => setShowSettingsModal(false)} className="text-slate-400 hover:text-white cursor-pointer"><X className="h-5 w-5" /></button>
              </div>

              {/* Preferences Toggles */}
              <div className="grid grid-cols-2 gap-4 mb-8">
                <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {user.settings?.theme === 'dark' ? <Moon className="text-emerald-400" /> : <Sun className="text-amber-500" />}
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Dark Mode</span>
                  </div>
                  <button
                    onClick={toggleTheme}
                    className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer ${
                      user.settings?.theme === 'dark' ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-800'
                    }`}
                  >
                    <span
                      className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
                        user.settings?.theme === 'dark' ? 'translate-x-5' : ''
                      }`}
                    ></span>
                  </button>
                </div>
                <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {user.settings?.notifications ? <Bell className="text-green-500" /> : <BellOff className="text-slate-400" />}
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 font-medium">Notifications</span>
                  </div>
                  <button
                    onClick={toggleNotifications}
                    className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer ${
                      user.settings?.notifications ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-800'
                    }`}
                  >
                    <span
                      className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
                        user.settings?.notifications ? 'translate-x-5' : ''
                      }`}
                    ></span>
                  </button>
                </div>
              </div>

              {/* Profile details form */}
              <form onSubmit={handleProfileSave} className="space-y-5">
                {saveSuccess && (
                  <div className="p-3 bg-green-500/10 border border-green-500/20 text-green-400 text-xs rounded-xl flex items-center gap-2">
                    <CheckCircle className="h-4 w-4" />
                    Profile changes saved successfully.
                  </div>
                )}
                {/* Avatar uploader */}
                <div className="flex items-center gap-5">
                  <div className="relative group">
                    {avatarPreview ? (
                      <img
                        src={avatarPreview.startsWith('blob') || avatarPreview.startsWith('/uploads') ? (avatarPreview.startsWith('blob') ? avatarPreview : `http://localhost:5000${avatarPreview}`) : avatarPreview}
                        alt="Profile avatar"
                        className="h-20 w-20 rounded-2xl object-cover border-2 border-emerald-500/50"
                      />
                    ) : (
                      <div className="h-20 w-20 rounded-2xl bg-gradient-to-tr from-emerald-500 to-purple-500 flex items-center justify-center font-bold text-white text-2xl">
                        {user.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <label className="absolute inset-0 flex items-center justify-center bg-black/60 opacity-0 group-hover:opacity-100 rounded-2xl transition-opacity cursor-pointer">
                      <Camera className="text-white h-5 w-5" />
                      <input type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
                    </label>
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-slate-800 dark:text-white">Profile Avatar</h4>
                    <p className="text-xs text-slate-500 mt-1">PNG, JPG, or GIF up to 5MB.</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Full Name</label>
                    <input
                      type="text"
                      required
                      value={profName}
                      onChange={(e) => setProfName(e.target.value)}
                      className="w-full py-2.5 px-3 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-800 dark:text-white text-sm focus:outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Email Address</label>
                    <input
                      type="email"
                      required
                      value={profEmail}
                      onChange={(e) => setProfEmail(e.target.value)}
                      className="w-full py-2.5 px-3 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-800 dark:text-white text-sm focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">New Password (leave empty to keep current)</label>
                  <input
                    type="password"
                    value={profPass}
                    onChange={(e) => setProfPass(e.target.value)}
                    className="w-full py-2.5 px-3 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-800 dark:text-white text-sm focus:outline-none"
                    placeholder="••••••••"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm rounded-xl cursor-pointer"
                >
                  Save Changes
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
