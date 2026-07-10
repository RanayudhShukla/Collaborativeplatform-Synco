'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { 
  FileText, MessageSquare, ShieldCheck, Zap, 
  ArrowRight, Users, Sparkles, Code
} from 'lucide-react';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#07090e] text-slate-100 flex flex-col justify-between overflow-x-hidden relative font-sans">
      {/* Decorative gradients */}
      <div className="absolute top-[-20%] left-[-10%] w-[60%] h-[60%] rounded-full bg-emerald-500/10 blur-[130px] pointer-events-none"></div>
      <div className="absolute top-[40%] right-[-10%] w-[50%] h-[50%] rounded-full bg-purple-500/10 blur-[130px] pointer-events-none"></div>

      {/* Header */}
      <header className="max-w-7xl w-full mx-auto px-6 py-6 flex items-center justify-between z-10">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 font-bold text-base">
            SC
          </div>
          <span className="font-extrabold tracking-tight text-white text-lg">
            SynCo
          </span>
        </div>
        <Link
          href="/login"
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm rounded-xl transition-all shadow-lg shadow-emerald-600/15"
        >
          Sign In
        </Link>
      </header>

      {/* Hero Section */}
      <main className="flex-1 flex flex-col items-center justify-center text-center max-w-5xl mx-auto px-6 py-20 z-10 space-y-12">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="space-y-4"
        >
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold tracking-wide uppercase">
            <Sparkles className="h-3 w-3" /> Real-Time Collaboration Hub
          </div>
          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white leading-tight">
            Collaborate on documents <br />
            <span className="bg-gradient-to-r from-emerald-400 to-purple-400 bg-clip-text text-transparent">
              without conflicts
            </span>
          </h1>
          <p className="max-w-2xl mx-auto text-slate-400 text-base sm:text-lg leading-relaxed">
            A premium real-time collaboration workspace. Edit documents simultaneously with fractional-indexing CRDT syncing, chat with your team, and track activity seamlessly.
          </p>
        </motion.div>

        {/* CTA Buttons */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="flex flex-col sm:flex-row items-center gap-4"
        >
          <Link
            href="/login"
            className="w-full sm:w-auto px-8 py-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-base rounded-2xl transition-all shadow-xl shadow-emerald-600/20 flex items-center justify-center gap-2 group cursor-pointer"
          >
            Get Started for Free
            <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
          </Link>
        </motion.div>

        {/* Feature Cards Grid */}
        <motion.section
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full pt-16 text-left"
        >
          <div className="glass-card rounded-2xl p-6 border border-slate-900/60">
            <div className="p-3 bg-emerald-500/10 rounded-xl border border-emerald-500/20 text-emerald-400 inline-block mb-4">
              <FileText className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-white mb-2">Real-Time Sync</h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              Experience instant typing sync across all connected users with a custom-engineered, conflict-free fractional indexing CRDT engine.
            </p>
          </div>

          <div className="glass-card rounded-2xl p-6 border border-slate-900/60">
            <div className="p-3 bg-purple-500/10 rounded-xl border border-purple-500/20 text-purple-400 inline-block mb-4">
              <MessageSquare className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-white mb-2">Workspace Channels</h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              Chat in real-time, upload file attachments, share quick emojis, and view read receipts without leaving your document workspace.
            </p>
          </div>

          <div className="glass-card rounded-2xl p-6 border border-slate-900/60">
            <div className="p-3 bg-green-500/10 rounded-xl border border-green-500/20 text-green-400 inline-block mb-4">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-bold text-white mb-2">Security First</h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              Protected by military-grade bcrypt password hashing, token-rotation JWT session guards, and Helmet request security headers.
            </p>
          </div>
        </motion.section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 px-6 py-6 z-10 text-center text-xs text-slate-500 max-w-7xl w-full mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
        <span>&copy; {new Date().getFullYear()} SynCo. All rights reserved.</span>
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1">
            <Code className="h-3.5 w-3.5" /> Built for Production
          </span>
          <span className="flex items-center gap-1">
            <Zap className="h-3.5 w-3.5 text-amber-500" /> Powered by Socket.IO
          </span>
        </div>
      </footer>
    </div>
  );
}
