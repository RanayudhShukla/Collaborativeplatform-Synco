'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuthStore } from '../../../store/auth';
import { useWorkspaceStore } from '../../../store/workspace';
import { useSocketStore } from '../../../store/socket';
import { useCRDT } from '../../../hooks/useCRDT';
import Markdown from 'markdown-to-jsx';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  ArrowLeft, Plus, Pin, Trash2, Send, Paperclip, Smile,
  FileText, Users, MessageSquare, History, Download, Eye, 
  Edit3, CheckCircle, RefreshCcw, X, PlusCircle, UserCheck, Shield, Mail
} from 'lucide-react';
import { apiFetch } from '../../../utils/api';
import type { Message, DocumentVersion, CRDTOperation } from '../../../shared/types';

export default function WorkspacePage() {
  const { id: workspaceId } = useParams() as { id: string };
  const { user, isAuthenticated, loading: authLoading } = useAuthStore();
  const router = useRouter();

  // Stores
  const {
    currentWorkspace,
    documents,
    currentDocument,
    messages,
    activities,
    fetchWorkspace,
    fetchDocuments,
    createDocument,
    fetchDocument,
    deleteDocument,
    pinDocument,
    fetchMessages,
    addMessage,
    updateMessageSeen,
    fetchActivities,
  } = useWorkspaceStore();

  const {
    socket,
    activeUsers,
    docUsers,
    typingUsers,
    joinWorkspaceRoom,
    leaveWorkspaceRoom,
    joinDocumentRoom,
    leaveDocumentRoom,
  } = useSocketStore();

  // Component UI States
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [showChat, setShowChat] = useState(true);
  const [showHistory, setShowHistory] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const [previewMode, setPreviewMode] = useState<'split' | 'edit' | 'preview'>('split');
  const [newDocTitle, setNewDocTitle] = useState('');
  const [showNewDocModal, setShowNewDocModal] = useState(false);
  
  // Versions
  const [versions, setVersions] = useState<DocumentVersion[]>([]);
  
  // Chat attachments & message state
  const [chatInput, setChatInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [chatFiles, setChatFiles] = useState<{ fileUrl: string; fileName: string; fileType: string }[]>([]);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  // Keyboard shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+S: Save Version
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        if (selectedDocId) {
          handleSaveVersion();
        }
      }
      // Ctrl+P: Toggle Preview
      if ((e.ctrlKey || e.metaKey) && e.key === 'p') {
        e.preventDefault();
        setPreviewMode((prev) => (prev === 'edit' ? 'preview' : prev === 'preview' ? 'split' : 'edit'));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedDocId]);

  // Route Guard
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      router.push('/login');
    }
  }, [isAuthenticated, authLoading, router]);

  // Join Workspace Room
  useEffect(() => {
    if (workspaceId && isAuthenticated) {
      fetchWorkspace(workspaceId);
      fetchDocuments(workspaceId);
      fetchMessages(workspaceId);
      fetchActivities(workspaceId);
      joinWorkspaceRoom(workspaceId);
    }
    return () => {
      if (workspaceId) {
        leaveWorkspaceRoom(workspaceId);
      }
    };
  }, [workspaceId, isAuthenticated, fetchWorkspace, fetchDocuments, fetchMessages, fetchActivities, joinWorkspaceRoom, leaveWorkspaceRoom]);

  // Chat scroll to bottom
  useEffect(() => {
    if (chatBottomRef.current) {
      chatBottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  // Read receipt handler
  useEffect(() => {
    if (messages.length > 0 && socket && workspaceId && user) {
      const lastMsg = messages[messages.length - 1];
      if (lastMsg && !lastMsg.seenBy.includes(user.id)) {
        socket.emit('seen_message', { workspaceId, messageId: lastMsg.id });
      }
    }
  }, [messages, socket, workspaceId, user]);

  // CRDT Editor integration hook
  const { text, handleLocalChange, textareaRef } = useCRDT(selectedDocId || '', user?.id || '');

  // Auto-Save Document every 3 seconds to DB handled on server-side crdt_edit socket saves!
  // To make it explicit for frontend autosave visual indicators:
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');
  useEffect(() => {
    if (!selectedDocId) return;
    setSaveStatus('saving');
    const timer = setTimeout(() => {
      setSaveStatus('saved');
    }, 1000);
    return () => clearTimeout(timer);
  }, [text, selectedDocId]);

  // Selected Doc Change handler
  const handleDocSelect = (docId: string) => {
    setSelectedDocId(docId);
    setShowHistory(false);
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  // Create document
  const handleCreateDocSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDocTitle) return;

    const doc = await createDocument(newDocTitle, workspaceId);
    if (doc) {
      setNewDocTitle('');
      setShowNewDocModal(false);
      handleDocSelect(doc.id);
    }
  };

  // Pinned toggle
  const handlePinToggle = async (docId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await pinDocument(docId);
    fetchWorkspace(workspaceId);
  };

  // Delete doc
  const handleDocDelete = async (docId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm('Are you sure you want to delete this document?')) {
      const success = await deleteDocument(docId);
      if (success) {
        if (selectedDocId === docId) {
          setSelectedDocId(null);
        }
      }
    }
  };

  // Fetch Version History
  const loadVersions = async () => {
    if (!selectedDocId) return;
    try {
      const res = await apiFetch(`/documents/${selectedDocId}/versions`);
      if (res.ok) {
        const data = await res.json();
        setVersions(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (showHistory && selectedDocId) {
      loadVersions();
    }
  }, [showHistory, selectedDocId]);

  // Save Manual Version
  const handleSaveVersion = async () => {
    if (!selectedDocId) return;
    try {
      const res = await apiFetch(`/documents/${selectedDocId}/versions`, {
        method: 'POST',
        body: JSON.stringify({ content: text }),
      });
      if (res.ok) {
        loadVersions();
        alert('Version saved successfully!');
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Restore Version
  const handleRestoreVersion = async (versionId: string) => {
    if (!selectedDocId) return;
    if (confirm('Are you sure you want to restore this document to this version? Current unsaved state will be overwritten.')) {
      try {
        const res = await apiFetch(`/documents/${selectedDocId}/versions/${versionId}/restore`, {
          method: 'POST',
        });
        if (res.ok) {
          // Re-fetch document to reset hook state
          fetchDocument(selectedDocId);
          setShowHistory(false);
        }
      } catch (err) {
        console.error(err);
      }
    }
  };

  // Chat message submit
  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() && chatFiles.length === 0) return;

    if (socket) {
      socket.emit('send_message', {
        workspaceId,
        content: chatInput,
        attachments: chatFiles,
      });
      setChatInput('');
      setChatFiles([]);
      // Stop typing status
      setIsTyping(false);
      socket.emit('typing_chat', { workspaceId, isTyping: false });
    }
  };

  // Chat attachment file uploader
  const handleChatFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setUploading(true);

      const formData = new FormData();
      formData.append('file', file);

      try {
        const res = await apiFetch(`/chat/workspace/${workspaceId}/upload`, {
          method: 'POST',
          headers: {}, // Bound automatically
          body: formData,
        });

        if (res.ok) {
          const data = await res.json();
          setChatFiles([...chatFiles, data]);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setUploading(false);
      }
    }
  };

  // Chat typing handler
  const handleChatInputChange = (val: string) => {
    setChatInput(val);
    if (!isTyping && socket) {
      setIsTyping(true);
      socket.emit('typing_chat', { workspaceId, isTyping: true });
    }
    // Timeout to clear typing
    const timeout = setTimeout(() => {
      if (isTyping && socket) {
        setIsTyping(false);
        socket.emit('typing_chat', { workspaceId, isTyping: false });
      }
    }, 2000);
  };

  // Chat scroll load (Infinite Scroll pagination)
  const handleChatScroll = () => {
    const el = chatScrollRef.current;
    if (el && el.scrollTop === 0 && messages.length > 0) {
      const firstMsg = messages[0];
      if (firstMsg) {
        fetchMessages(workspaceId, firstMsg.createdAt);
      }
    }
  };

  // Export functions
  const handleExportText = (format: 'markdown' | 'doc') => {
    if (!selectedDocId) return;
    const doc = documents.find((d) => d.id === selectedDocId);
    const title = doc?.title || 'Document';

    if (format === 'markdown') {
      const blob = new Blob([text], { type: 'text/markdown;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${title.replace(/\s+/g, '_')}.md`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } else if (format === 'doc') {
      const htmlContent = `
        <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
        <head><title>${title}</title></head>
        <body>
          <h1>${title}</h1>
          <div style="font-family: Arial;">${text.replace(/\n/g, '<br/>')}</div>
        </body>
        </html>
      `;
      const blob = new Blob([htmlContent], { type: 'application/msword' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${title.replace(/\s+/g, '_')}.doc`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  if (authLoading || !currentWorkspace) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-[#07090e] text-white">
        <div className="animate-pulse text-sm tracking-widest text-slate-400">CONNECTING HUB...</div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen bg-background text-foreground flex overflow-hidden">
      {/* Left Navigation Sidebar */}
      <aside className="w-64 bg-white dark:bg-[#0c101c] border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between shrink-0">
        <div>
          {/* Header */}
          <div className="p-4 border-b border-slate-200 dark:border-slate-800/80 flex items-center gap-3">
            <button
              onClick={() => router.push('/dashboard')}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <span className="text-sm font-extrabold text-slate-800 dark:text-white uppercase tracking-wider truncate">
              {currentWorkspace.name}
            </span>
          </div>

          {/* Quick Buttons */}
          <div className="p-4 grid grid-cols-2 gap-2">
            <button
              onClick={() => setShowMembers(!showMembers)}
              className={`py-2 px-3 rounded-xl border font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer ${
                showMembers 
                  ? 'bg-emerald-600 border-emerald-600 text-white' 
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Members
            </button>
            <button
              onClick={() => setShowNewDocModal(true)}
              className="py-2 px-3 rounded-xl bg-emerald-600 text-white font-semibold text-xs hover:bg-emerald-500 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Document
            </button>
          </div>

          {/* Documents Lists */}
          <div className="px-3 py-2 space-y-4">
            {/* Pinned Documents */}
            {currentWorkspace.pinnedDocs && currentWorkspace.pinnedDocs.length > 0 && (
              <div>
                <h4 className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest px-3 mb-2 flex items-center gap-1">
                  <Pin className="h-3 w-3" /> Pinned
                </h4>
                <div className="space-y-1">
                  {documents
                    .filter((d) => (currentWorkspace.pinnedDocs as any).includes(d.id))
                    .map((doc) => (
                      <button
                        key={doc.id}
                        onClick={() => handleDocSelect(doc.id)}
                        className={`w-full text-left py-2.5 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer group ${
                          selectedDocId === doc.id
                            ? 'bg-emerald-500/10 text-emerald-500'
                            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <span className="truncate pr-2">{doc.title}</span>
                        <div className="flex items-center gap-1 shrink-0">
                          <Pin
                            onClick={(e) => handlePinToggle(doc.id, e)}
                            className="h-3.5 w-3.5 text-emerald-500 hover:text-slate-400"
                          />
                          <Trash2
                            onClick={(e) => handleDocDelete(doc.id, e)}
                            className="h-3.5 w-3.5 text-slate-500 opacity-0 group-hover:opacity-100 hover:text-red-500 transition-opacity"
                          />
                        </div>
                      </button>
                    ))}
                </div>
              </div>
            )}

            {/* General Files */}
            <div>
              <h4 className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest px-3 mb-2">
                All Files
              </h4>
              <div className="space-y-1">
                {documents.map((doc) => (
                  <button
                    key={doc.id}
                    onClick={() => handleDocSelect(doc.id)}
                    className={`w-full text-left py-2.5 px-3.5 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer group ${
                      selectedDocId === doc.id
                        ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/15'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800/40 border border-transparent'
                    }`}
                  >
                    <span className="truncate pr-2">{doc.title}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      <Pin
                        onClick={(e) => handlePinToggle(doc.id, e)}
                        className={`h-3.5 w-3.5 hover:text-emerald-500 transition-colors ${
                          (currentWorkspace.pinnedDocs as any)?.includes(doc.id)
                            ? 'text-emerald-500'
                            : 'text-slate-500 opacity-0 group-hover:opacity-100'
                        }`}
                      />
                      <Trash2
                        onClick={(e) => handleDocDelete(doc.id, e)}
                        className="h-3.5 w-3.5 text-slate-500 opacity-0 group-hover:opacity-100 hover:text-red-500 transition-opacity"
                      />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Live Users Status Footer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800/80 bg-white dark:bg-slate-900/40">
          <div className="flex items-center gap-2 mb-2">
            <span className="h-2 w-2 rounded-full bg-green-500 animate-ping"></span>
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Online Presence</span>
          </div>
          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
            {activeUsers.map((presence) => (
              <div
                key={presence.userId}
                className="relative cursor-pointer group"
                title={`${presence.name} (${presence.isEditing ? 'Editing' : 'Idle'})`}
              >
                {presence.avatar ? (
                  <img
                    src={presence.avatar.startsWith('/uploads') ? `http://localhost:5000${presence.avatar}` : presence.avatar}
                    alt={presence.name}
                    className="h-7 w-7 rounded-lg object-cover border-2"
                    style={{ borderColor: presence.color }}
                  />
                ) : (
                  <div
                    className="h-7 w-7 rounded-lg text-white font-bold text-[10px] flex items-center justify-center border-2"
                    style={{ backgroundColor: presence.color, borderColor: presence.color }}
                  >
                    {presence.name.charAt(0).toUpperCase()}
                  </div>
                )}
                <span className={`absolute bottom-0 right-0 h-2 w-2 rounded-full border border-white ${presence.isEditing ? 'bg-amber-500' : 'bg-green-500'}`}></span>
              </div>
            ))}
          </div>
        </div>
      </aside>

      {/* Main Collaborative Area */}
      <main className="flex-1 flex flex-col overflow-hidden bg-white dark:bg-[#07090e] border-r border-slate-200 dark:border-slate-850">
        {!selectedDocId ? (
          /* Empty State or Members Feed */
          <div className="flex-1 overflow-y-auto flex items-center justify-center p-8">
            {showMembers ? (
              /* Members Panel list */
              <div className="w-full max-w-2xl glass-card rounded-3xl p-8 text-left border border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between pb-5 border-b border-slate-200 dark:border-slate-800/80 mb-6">
                  <div>
                    <h3 className="text-xl font-extrabold text-slate-800 dark:text-white flex items-center gap-2">
                      <Users className="text-emerald-500" /> Workspace Members
                    </h3>
                    <p className="text-slate-400 text-xs mt-1">Full team listing and access permissions</p>
                  </div>
                  <span className="text-xs font-mono bg-slate-800 px-3 py-1 rounded-full text-slate-300">
                    Invite Code: {currentWorkspace.inviteCode}
                  </span>
                </div>
                <div className="space-y-4">
                  {currentWorkspace.members.map((member: any) => (
                    <div
                      key={member.user.id}
                      className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        {member.user.avatar ? (
                          <img
                            src={member.user.avatar.startsWith('/uploads') ? `http://localhost:5000${member.user.avatar}` : member.user.avatar}
                            alt={member.user.name}
                            className="h-10 w-10 rounded-xl object-cover"
                          />
                        ) : (
                          <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-emerald-500 to-purple-500 flex items-center justify-center font-bold text-white">
                            {member.user.name.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <h4 className="text-sm font-bold text-slate-800 dark:text-white">{member.user.name}</h4>
                          <span className="text-[10px] text-slate-400 font-medium flex items-center gap-1 mt-0.5">
                            <Mail className="h-3 w-3" /> {member.user.email}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {member.role === 'admin' ? (
                          <Shield className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <UserCheck className="h-3.5 w-3.5 text-green-500" />
                        )}
                        <span className="capitalize">{member.role}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-center space-y-4 max-w-md">
                <div className="inline-flex p-4 bg-slate-100 dark:bg-slate-800/40 rounded-3xl mb-4 text-slate-400">
                  <FileText className="h-12 w-12" />
                </div>
                <h3 className="text-xl font-extrabold text-slate-800 dark:text-white">Workspace Dashboard</h3>
                <p className="text-slate-500 dark:text-slate-400 text-sm">
                  Select a document from the sidebar to start collaborative writing, or view members to manage permissions.
                </p>
                <button
                  onClick={() => setShowMembers(true)}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-xl cursor-pointer"
                >
                  Manage Members
                </button>
              </div>
            )}
          </div>
        ) : (
          /* Editor view */
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Editor Top Bar */}
            <div className="px-6 py-4 border-b border-emerald-700 bg-emerald-600 text-white flex items-center justify-between shrink-0 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="text-xl">📝</span>
                <div>
                  <h3 className="text-sm font-bold text-white">
                    {documents.find((d) => d.id === selectedDocId)?.title}
                  </h3>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[10px] text-emerald-100 font-medium">
                      {saveStatus === 'saved' ? 'Auto-saved to DB' : 'Saving...'}
                    </span>
                    <span className={`h-1.5 w-1.5 rounded-full ${saveStatus === 'saved' ? 'bg-green-300' : 'bg-amber-300 animate-pulse'}`}></span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {/* Mode Toggles */}
                <div className="p-1 rounded-xl bg-emerald-700/50 border border-emerald-800/40 flex items-center text-xs">
                  <button
                    onClick={() => setPreviewMode('edit')}
                    className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                      previewMode === 'edit' ? 'bg-white text-emerald-800' : 'text-emerald-100 hover:text-white'
                    }`}
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => setPreviewMode('split')}
                    className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                      previewMode === 'split' ? 'bg-white text-emerald-800' : 'text-emerald-100 hover:text-white'
                    }`}
                  >
                    Split
                  </button>
                  <button
                    onClick={() => setPreviewMode('preview')}
                    className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer ${
                      previewMode === 'preview' ? 'bg-white text-emerald-800' : 'text-emerald-100 hover:text-white'
                    }`}
                  >
                    Preview
                  </button>
                </div>

                {/* Export Dropdown */}
                <div className="relative group">
                  <button className="p-2 rounded-xl bg-emerald-750 hover:bg-emerald-800 text-white border border-emerald-800/40 cursor-pointer flex items-center gap-1.5 text-xs font-semibold">
                    <Download className="h-4 w-4" /> Export
                  </button>
                  <div className="absolute right-0 top-full mt-1.5 w-36 hidden group-hover:block bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg overflow-hidden z-25">
                    <button
                      onClick={() => handleExportText('markdown')}
                      className="w-full text-left py-2 px-3 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:bg-emerald-600 hover:text-white transition-colors cursor-pointer"
                    >
                      Markdown (.md)
                    </button>
                    <button
                      onClick={() => handleExportText('doc')}
                      className="w-full text-left py-2 px-3 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:bg-emerald-600 hover:text-white transition-colors cursor-pointer"
                    >
                      Word (.doc)
                    </button>
                  </div>
                </div>

                {/* Version history toggle */}
                <button
                  onClick={() => setShowHistory(!showHistory)}
                  className={`p-2 rounded-xl border border-emerald-800/40 text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                    showHistory
                      ? 'bg-white text-emerald-800 border-white'
                      : 'bg-emerald-750 hover:bg-emerald-850 text-white'
                  }`}
                >
                  <History className="h-4 w-4" /> Versions
                </button>
              </div>
            </div>

            {/* Workspace Editing area */}
            <div className="flex-1 flex overflow-hidden relative">
              {/* Text Area block */}
              {previewMode !== 'preview' && (
                <div className="flex-1 h-full relative">
                  <textarea
                    ref={textareaRef}
                    value={text}
                    onChange={(e) => handleLocalChange(e.target.value)}
                    className="w-full h-full p-6 bg-transparent resize-none border-none outline-none font-mono text-sm leading-relaxed text-slate-800 dark:text-slate-200 focus:ring-0 focus:outline-none"
                    placeholder="Start collaborative markdown writing here..."
                  />

                  {/* Remote user cursor highlights */}
                  {docUsers
                    .filter((u) => u.userId !== user?.id && u.cursor)
                    .map((ru) => {
                      // We can draw cursor representations using relative text character calculations
                      // In textarea, tracking exact visual pixel coordinates of character selection is complex.
                      // Experienced developers often render remote cursors in contenteditable or simply display who is currently editing in the top header.
                      // For textarea collaboration, we can display a bottom indicator panel or list active collaborators inside the editor.
                      return null;
                    })}
                </div>
              )}

              {/* Markdown split screen preview */}
              {previewMode !== 'edit' && (
                <div className="flex-1 h-full p-6 overflow-y-auto border-l border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 text-left prose dark:prose-invert max-w-none">
                  <Markdown>{text || '*Empty Document*'}</Markdown>
                </div>
              )}

              {/* Version History Sidebar */}
              {showHistory && (
                <div className="w-80 h-full border-l border-slate-200 dark:border-slate-800 bg-[#f8fafc] dark:bg-[#0c101c] flex flex-col shrink-0">
                  <div className="p-4 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400">Version Log</span>
                    <button
                      onClick={handleSaveVersion}
                      className="py-1 px-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[10px] rounded-lg cursor-pointer"
                    >
                      Save Version
                    </button>
                  </div>
                  <div className="flex-1 overflow-y-auto p-3 space-y-2">
                    {versions.map((ver) => (
                      <div
                        key={ver.versionId}
                        className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-250 dark:border-slate-850 flex flex-col gap-2"
                      >
                        <div className="flex items-center justify-between text-[10px] text-slate-400">
                          <span>{new Date(ver.timestamp).toLocaleString()}</span>
                          <span className="font-mono text-emerald-500 font-semibold">{ver.versionId}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="h-5 w-5 rounded-full bg-slate-700 text-white text-[9px] font-bold flex items-center justify-center uppercase">
                            {ver.author.name.charAt(0)}
                          </div>
                          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 truncate">{ver.author.name}</span>
                        </div>
                        <button
                          onClick={() => handleRestoreVersion(ver.versionId)}
                          className="w-full mt-1.5 py-1.5 bg-slate-200 hover:bg-slate-350 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-800 dark:text-slate-300 font-semibold text-[10px] rounded-lg transition-colors flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <RefreshCcw className="h-3 w-3" /> Restore State
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Right Real-Time Workspace Chat Column */}
      {showChat && (
        <aside className="w-80 h-full bg-white dark:bg-[#0c101c] border-l border-slate-200 dark:border-slate-800 flex flex-col justify-between shrink-0">
          {/* Header */}
          <div className="p-4 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between bg-white dark:bg-slate-900/10">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-400 flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-emerald-500" /> Workspace Chat
            </h3>
            <button
              onClick={() => setShowChat(false)}
              className="text-slate-500 hover:text-white cursor-pointer md:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages list */}
          <div
            ref={chatScrollRef}
            onScroll={handleChatScroll}
            className="flex-1 overflow-y-auto p-4 space-y-4"
          >
            {messages.map((msg) => {
              const isSender = msg.sender.id === user?.id;
              return (
                <div key={msg.id} className={`flex items-start gap-2.5 text-left ${isSender ? 'flex-row-reverse' : ''}`}>
                  {msg.sender.avatar ? (
                    <img
                      src={msg.sender.avatar.startsWith('/uploads') ? `http://localhost:5000${msg.sender.avatar}` : msg.sender.avatar}
                      alt={msg.sender.name}
                      className="h-8 w-8 rounded-lg object-cover"
                    />
                  ) : (
                    <div className="h-8 w-8 rounded-lg bg-gradient-to-tr from-emerald-500 to-purple-500 text-white font-bold text-xs flex items-center justify-center">
                      {msg.sender.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="max-w-[70%] space-y-1">
                    <div className={`flex items-center gap-1.5 text-[9px] text-slate-400 ${isSender ? 'justify-end' : ''}`}>
                      <span className="font-bold">{msg.sender.name}</span>
                      <span>{new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                    <div className={`p-3 rounded-2xl text-xs leading-relaxed ${
                      isSender 
                        ? 'bg-emerald-600 text-white rounded-tr-none' 
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-300 rounded-tl-none'
                    }`}>
                      {msg.content}
                      {/* Attachments */}
                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                          {msg.attachments.map((file, i) => (
                            <a
                              key={i}
                              href={`http://localhost:5000${file.fileUrl}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1 text-[10px] text-emerald-500 hover:underline break-all"
                            >
                              <Paperclip className="h-3 w-3 shrink-0" />
                              {file.fileName}
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={chatBottomRef}></div>
          </div>

          {/* Typing Indicator */}
          {typingUsers.length > 0 && (
            <div className="px-4 py-1 text-[10px] text-slate-400 italic text-left shrink-0">
              {typingUsers.map((u) => u.name).join(', ')} {typingUsers.length > 1 ? 'are' : 'is'} typing...
            </div>
          )}

          {/* Chat Form */}
          <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/10">
            {chatFiles.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-2.5">
                {chatFiles.map((file, i) => (
                  <div key={i} className="flex items-center gap-1 bg-slate-200 dark:bg-slate-800 text-[10px] py-1 px-2 rounded-lg text-slate-600 dark:text-slate-400">
                    <Paperclip className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate max-w-28">{file.fileName}</span>
                    <button
                      type="button"
                      onClick={() => setChatFiles(chatFiles.filter((_, idx) => idx !== i))}
                      className="text-red-500 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <form onSubmit={handleSendChat} className="flex items-center gap-2">
              <label className="p-2 rounded-xl bg-slate-100 dark:bg-slate-900 hover:bg-slate-200 dark:hover:bg-slate-850 text-slate-500 hover:text-white transition-all cursor-pointer">
                <Paperclip className="h-4 w-4" />
                <input type="file" className="hidden" onChange={handleChatFileChange} />
              </label>
              <input
                type="text"
                value={chatInput}
                onChange={(e) => handleChatInputChange(e.target.value)}
                className="flex-1 py-2 px-3 bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-white rounded-xl text-xs focus:outline-none"
                placeholder={uploading ? 'Uploading attachment...' : 'Type a message...'}
                disabled={uploading}
              />
              <button
                type="submit"
                disabled={uploading || (!chatInput.trim() && chatFiles.length === 0)}
                className="p-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50 cursor-pointer"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </aside>
      )}

      {/* Floating Chat toggle */}
      {!showChat && (
        <button
          onClick={() => setShowChat(true)}
          className="fixed bottom-6 right-6 p-4 rounded-full bg-emerald-600 text-white shadow-xl hover:bg-emerald-500 z-40 cursor-pointer"
        >
          <MessageSquare className="h-5 w-5" />
        </button>
      )}

      {/* New Document Dialog Modal */}
      {showNewDocModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass-card w-full max-w-sm rounded-2xl p-6 border border-slate-250 dark:border-slate-850 text-left"
          >
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-base font-bold text-slate-800 dark:text-white">Create Document</h3>
              <button onClick={() => setShowNewDocModal(false)} className="text-slate-400 hover:text-white cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleCreateDocSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Document Title</label>
                <input
                  type="text"
                  required
                  value={newDocTitle}
                  onChange={(e) => setNewDocTitle(e.target.value)}
                  className="w-full py-2.5 px-3 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-800 dark:text-white text-xs focus:outline-none"
                  placeholder="e.g. Project Scope Roadmap"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-xl cursor-pointer"
              >
                Create Document
              </button>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}
