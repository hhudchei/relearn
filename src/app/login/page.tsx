'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAppShell } from '@/components/AppShell';

export default function LoginPage() {
  const router = useRouter();
  const { showToast, setUserMode } = useAppShell();
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleGuestBypass = () => {
    setUserMode('guest');
    showToast('Entered as Guest. Data will be saved locally.', 'info');
    router.push('/');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      showToast('Please fill in all fields', 'error');
      return;
    }
    
    const { supabase } = await import('@/utils/db');
    
    if (!supabase) {
      showToast('Supabase not configured. Connecting as Guest.', 'info');
      setUserMode('guest');
      router.push('/');
      return;
    }

    setLoading(true);
    try {
      if (isSignUp) {
        const { error } = await supabase.auth.signUp({
          email,
          password,
        });
        if (error) throw error;
        showToast('Account created successfully!', 'success');
        setIsSignUp(false);
        setPassword('');
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        
        setUserMode('supabase');
        showToast('Welcome back!', 'success');
        router.push('/');
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Authentication failed';
      showToast(message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-on-background flex flex-col font-body-md overflow-x-hidden selection:bg-primary-container selection:text-on-primary-container relative">
      {/* Brand Anchor */}
      <header className="w-full px-6 py-6 flex justify-center md:justify-start lg:px-container-padding absolute top-0 z-10">
        <h1 className="font-headline-md text-2xl font-bold tracking-tight text-primary font-epilogue">Relearn</h1>
      </header>

      <main className="flex-grow flex flex-col md:flex-row w-full max-w-[1440px] mx-auto min-h-screen">
        {/* Left Side: Visuals & Bento (Hidden on mobile) */}
        <section className="hidden md:flex flex-col flex-1 bg-surface-container-low rounded-br-[4rem] relative overflow-hidden p-12 pt-24 lg:pt-32 border-r border-surface-variant">
          {/* Decorative Blur Elements */}
          <div className="absolute top-10 left-10 w-64 h-64 bg-primary-container/20 rounded-full filter blur-3xl opacity-50"></div>
          <div className="absolute bottom-20 right-10 w-72 h-72 bg-secondary-container/20 rounded-full filter blur-3xl opacity-50"></div>
          
          <div className="z-10 max-w-lg mx-auto flex flex-col h-full justify-between">
            <div>
              <h2 className="font-headline-xl text-3xl lg:text-4xl text-on-surface font-bold mb-6 leading-tight font-epilogue">
                Smart notes for smarter learning
              </h2>
              <p className="font-body-lg text-lg text-on-surface-variant mb-12">
                Build your knowledge base, master concepts with spaced repetition, and cut down your study time effortlessly.
              </p>
            </div>
            
            {/* Bento-style Feature Callouts */}
            <div className="grid grid-cols-1 gap-card-gap mt-auto mb-12">
              {/* Spaced Repetition Card */}
              <div className="bg-white/60 backdrop-blur-xl p-6 rounded-2xl border border-surface-variant shadow-[0_8px_30px_rgb(137,166,251,0.08)] transform hover:-translate-y-1 transition-transform duration-300">
                <div className="flex items-start gap-4">
                  <div className="bg-primary-fixed text-on-primary-fixed-variant p-3 rounded-xl">
                    <span className="material-symbols-outlined icon-fill">psychology</span>
                  </div>
                  <div>
                    <h3 className="font-headline-md text-base font-semibold text-on-surface mb-1 font-epilogue">Spaced Repetition</h3>
                    <p className="font-body-md text-xs text-on-surface-variant">
                      Review at the perfect time. Our algorithm ensures you never forget what you&apos;ve learned.
                    </p>
                  </div>
                </div>
                {/* Mini visual representation of spaced repetition */}
                <div className="mt-4 flex items-end gap-2 h-16 pt-2">
                  <div className="w-8 bg-secondary-fixed rounded-t-md h-full relative group cursor-pointer">
                    <div className="absolute -top-6 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity bg-inverse-surface text-inverse-on-surface text-[10px] px-2 py-1 rounded whitespace-nowrap">Day 1</div>
                  </div>
                  <div className="w-8 bg-secondary-fixed-dim rounded-t-md h-3/4 relative group cursor-pointer">
                    <div className="absolute -top-6 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity bg-inverse-surface text-inverse-on-surface text-[10px] px-2 py-1 rounded whitespace-nowrap">Day 3</div>
                  </div>
                  <div className="w-8 bg-surface-variant rounded-t-md h-1/2 relative group cursor-pointer">
                    <div className="absolute -top-6 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity bg-inverse-surface text-inverse-on-surface text-[10px] px-2 py-1 rounded whitespace-nowrap">Day 7</div>
                  </div>
                  <div className="w-8 bg-surface-container-high rounded-t-md h-1/4 relative group cursor-pointer">
                    <div className="absolute -top-6 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity bg-inverse-surface text-inverse-on-surface text-[10px] px-2 py-1 rounded whitespace-nowrap">Day 14</div>
                  </div>
                </div>
              </div>
              
              {/* Flow Card */}
              <div className="bg-white/60 backdrop-blur-xl p-6 rounded-2xl border border-surface-variant shadow-[0_8px_30px_rgb(137,166,251,0.08)] transform hover:-translate-y-1 transition-transform duration-300">
                <div className="flex items-start gap-4">
                  <div className="bg-tertiary-fixed text-on-tertiary-fixed-variant p-3 rounded-xl">
                    <span className="material-symbols-outlined icon-fill">auto_awesome</span>
                  </div>
                  <div>
                    <h3 className="font-headline-md text-base font-semibold text-on-surface mb-1 font-epilogue">Distraction-Free Canvas</h3>
                    <p className="font-body-md text-xs text-on-surface-variant">
                      A minimal environment that gets out of your way, helping you maintain deep focus.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Large Illustration */}
          <div className="absolute -right-20 -bottom-20 w-[100%] h-[50%] lg:w-[90%] lg:h-[55%] opacity-40 pointer-events-none">
            <img
              alt="Student Illustration"
              className="w-full h-full object-cover object-left-top mix-blend-darken rounded-tl-3xl opacity-75"
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuCxJeKRXqld7slIn-Who9a3-rn5RbaFS2pO7vylbnurF3q39Vik2vlv2N9Sne1WeHrm0COvDg_PfjYSWZFNUZnF6-m3Pj6PcodzkUsa-mTnI4p38aomu61LgXFBfv88qzdYfp-gbUYRlOlSYsOqf2wksE14cCmS1c0A-1LLvukz0W2SaJd3f_fse1gbcEX9gw4-MTo2pgYU_jsfMiEHosjxN6UTnjD8f2kyFNHiFnBJhBPW-Yu7AqB4wYghbJblSlUbxRs1lNFCkd_9"
            />
          </div>
        </section>

        {/* Right Side: Login / Sign Up Forms */}
        <section className="flex-1 flex flex-col justify-center items-center p-6 md:p-12 relative z-20 pt-24 md:pt-0">
          <div className="w-full max-w-md bg-white p-8 lg:p-10 rounded-[2rem] shadow-soft border border-surface-container-low">
            <div className="text-center mb-8">
              <h2 className="font-headline-lg text-2xl font-bold text-on-surface mb-2 font-epilogue">
                {isSignUp ? 'Create Account' : 'Welcome Back'}
              </h2>
              <p className="font-body-md text-sm text-on-surface-variant">
                {isSignUp ? 'Start your smart learning journey today.' : 'Continue your learning journey.'}
              </p>
            </div>
            
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Email Input */}
              <div className="space-y-2">
                <label className="font-label-md text-sm text-on-surface block pl-1 font-semibold" htmlFor="email">
                  Email address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <span className="material-symbols-outlined text-outline">mail</span>
                  </div>
                  <input
                    className="w-full pl-12 pr-4 py-3 bg-surface-container-low text-on-surface text-sm border-0 border-b-2 border-transparent focus:ring-0 focus:border-primary rounded-xl transition-colors placeholder:text-outline-variant outline-none"
                    id="email"
                    name="email"
                    type="email"
                    placeholder="student@university.edu"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              {/* Password Input */}
              <div className="space-y-2">
                <div className="flex justify-between items-center pl-1">
                  <label className="font-label-md text-sm text-on-surface block font-semibold" htmlFor="password">
                    Password
                  </label>
                  {!isSignUp && (
                    <a
                      className="font-label-md text-xs text-primary hover:text-primary-container transition-colors font-semibold"
                      href="#"
                      onClick={(e) => {
                        e.preventDefault();
                        showToast('Password reset links are disabled in demo mode', 'info');
                      }}
                    >
                      Forgot?
                    </a>
                  )}
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <span className="material-symbols-outlined text-outline">lock</span>
                  </div>
                  <input
                    className="w-full pl-12 pr-4 py-3 bg-surface-container-low text-on-surface text-sm border-0 border-b-2 border-transparent focus:ring-0 focus:border-primary rounded-xl transition-colors placeholder:text-outline-variant outline-none"
                    id="password"
                    name="password"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-4 space-y-3">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-primary hover:bg-[#143887] text-on-primary font-semibold py-3.5 rounded-full shadow-sm hover:shadow-md transition-all active:scale-[0.98] flex justify-center items-center gap-2 cursor-pointer disabled:opacity-70"
                >
                  {loading ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <span>{isSignUp ? 'Sign Up' : 'Login'}</span>
                      <span className="material-symbols-outlined text-base">arrow_forward</span>
                    </>
                  )}
                </button>

                <div className="relative flex items-center py-2">
                  <div className="flex-grow border-t border-slate-100"></div>
                  <span className="flex-shrink-0 mx-4 font-label-sm text-[10px] text-outline uppercase tracking-wider font-bold">or</span>
                  <div className="flex-grow border-t border-slate-100"></div>
                </div>

                {/* GUEST MODE BYPASS BUTTON */}
                <button
                  type="button"
                  onClick={handleGuestBypass}
                  className="w-full border border-dashed border-[#89A6FB] text-primary hover:bg-[#89A6FB]/10 font-semibold py-3.5 rounded-full transition-all active:scale-[0.98] flex justify-center items-center gap-2 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-base">rocket_launch</span>
                  <span>Continue as Guest (No Login)</span>
                </button>
              </div>
            </form>

            <p className="mt-8 text-center font-body-md text-sm text-on-surface-variant">
              {isSignUp ? 'Already have an account? ' : 'New to Relearn? '}
              <a
                className="font-label-md font-semibold text-primary hover:text-primary-container transition-colors cursor-pointer"
                onClick={() => setIsSignUp(!isSignUp)}
              >
                {isSignUp ? 'Login' : 'Sign Up'}
              </a>
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
