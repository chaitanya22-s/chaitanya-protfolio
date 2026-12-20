import { useRef, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  Copy,
  Github,
  Linkedin,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send,
} from 'lucide-react';
import { api } from '../lib/api';
import { trackEvent } from '../lib/analytics';
import { safeExternalUrl } from '../lib/utils';
import type { ProfileData } from '../types';

export function Contact({ profile }: { profile: ProfileData }) {
  const formStartedAt = useRef<number>(Date.now());
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [website, setWebsite] = useState(''); // Honeypot
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [copied, setCopied] = useState<'email' | 'phone' | null>(null);

  const linkedin = safeExternalUrl(profile.linkedinUrl);
  const github = safeExternalUrl(profile.githubUrl);
  const waDigits = (profile.whatsappNumber || '').replace(/[^\d]/g, '');
  const whatsappUrl =
    waDigits.length >= 10
      ? `https://wa.me/${waDigits}?text=${encodeURIComponent(
          `Hello${profile.ownerName ? ` ${profile.ownerName}` : ''}, I visited your portfolio and would like to connect.`
        )}`
      : null;

  const copyValue = async (val: string, field: 'email' | 'phone') => {
    try {
      await navigator.clipboard.writeText(val);
      setCopied(field);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      // Clipboard fallback omitted
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (name.trim().length < 2) {
      setError('Please enter your name.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (subject.trim().length < 2) {
      setError('Please enter a subject.');
      return;
    }
    if (message.trim().length < 10) {
      setError('Message must be at least 10 characters long.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post<{ ok: boolean; message: string }>('/api/contact', {
        name: name.trim(),
        email: email.trim(),
        subject: subject.trim(),
        message: message.trim(),
        website,
        formStartedAt: formStartedAt.current,
      });
      setSuccess(res.message);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
      setWebsite('');
      formStartedAt.current = Date.now();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to send message right now.';
      if (msg.includes('(404)')) {
        setError(
          `The backend contact API is not deployed on this host yet. Please reach out directly via email (${profile.contactEmail}) or WhatsApp.`
        );
      } else {
        setError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="contact"
      className="relative overflow-hidden border-t border-[#C9A45C]/12 bg-[#0D0D0D] px-6 py-28 sm:px-10 md:py-36 lg:px-14"
    >
      <span
        aria-hidden="true"
        className="text-gold-outline-subtle pointer-events-none absolute right-6 top-10 select-none font-serif text-[clamp(7rem,16vw,15rem)] font-light leading-none md:right-14"
      >
        06
      </span>

      <div className="relative z-10 mx-auto max-w-[1320px]">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="mb-14"
        >
          <div className="mb-5 flex items-center gap-4">
            <span className="h-px w-10 bg-[#C9A45C]" />
            <span className="font-mono text-[11px] uppercase tracking-[0.32em] text-[#C9A45C]">
              Direct Correspondence
            </span>
          </div>
          <h2 className="font-serif text-[clamp(2.4rem,4.6vw,4.2rem)] font-light leading-[1.08] tracking-[0.02em] text-[#F5F0E8]">
            Let&rsquo;s Connect
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Left Column: Verified Contact Details */}
          <motion.div
            initial={{ opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col justify-between gap-10 lg:col-span-5"
          >
            <div className="space-y-6">
              <p className="text-[15px] font-light leading-[1.85] text-[#B8B2A8]">
                I welcome thoughtful conversations around computer science, data science,
                collaborative learning, and future opportunities. Reach out directly via email,
                phone, or the correspondence form.
              </p>

              <div className="space-y-4 pt-2">
                {/* Email */}
                {profile.contactEmail && (
                  <div className="luxury-card flex items-center justify-between gap-4 p-5">
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-[#C9A45C]/30 text-[#C9A45C]">
                        <Mail className="h-4 w-4 stroke-[1.6]" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-mono text-[9px] uppercase tracking-[0.26em] text-[#929292]">
                          Email
                        </p>
                        <a
                          href={`mailto:${profile.contactEmail}`}
                          className="block truncate text-sm text-[#F5F0E8] transition-colors hover:text-[#C9A45C]"
                        >
                          {profile.contactEmail}
                        </a>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyValue(profile.contactEmail, 'email')}
                      aria-label="Copy email address"
                      className="flex h-9 w-9 shrink-0 items-center justify-center border border-[#F5F0E8]/10 text-[#929292] transition-colors hover:border-[#C9A45C] hover:text-[#E8D9B5]"
                    >
                      {copied === 'email' ? (
                        <Check className="h-3.5 w-3.5 text-[#C9A45C]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                )}

                {/* Phone */}
                {profile.contactPhone && (
                  <div className="luxury-card flex items-center justify-between gap-4 p-5">
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-[#C9A45C]/30 text-[#C9A45C]">
                        <Phone className="h-4 w-4 stroke-[1.6]" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-mono text-[9px] uppercase tracking-[0.26em] text-[#929292]">
                          Phone
                        </p>
                        <a
                          href={`tel:${profile.contactPhone}`}
                          className="block text-sm text-[#F5F0E8] transition-colors hover:text-[#C9A45C]"
                        >
                          {profile.contactPhone}
                        </a>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyValue(profile.contactPhone, 'phone')}
                      aria-label="Copy phone number"
                      className="flex h-9 w-9 shrink-0 items-center justify-center border border-[#F5F0E8]/10 text-[#929292] transition-colors hover:border-[#C9A45C] hover:text-[#E8D9B5]"
                    >
                      {copied === 'phone' ? (
                        <Check className="h-3.5 w-3.5 text-[#C9A45C]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                )}

                {/* Location */}
                {profile.locationFull && (
                  <div className="luxury-card flex items-center gap-4 p-5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-[#C9A45C]/30 text-[#C9A45C]">
                      <MapPin className="h-4 w-4 stroke-[1.6]" />
                    </div>
                    <div>
                      <p className="font-mono text-[9px] uppercase tracking-[0.26em] text-[#929292]">
                        Location
                      </p>
                      <p className="text-sm text-[#F5F0E8]">{profile.locationFull}</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Action buttons + optional configured social links */}
              <div className="flex flex-wrap gap-3 pt-2">
                {profile.contactEmail && (
                  <a
                    href={`mailto:${profile.contactEmail}`}
                    className="inline-flex items-center gap-2 bg-[#C9A45C] px-5 py-3 text-[10px] font-medium uppercase tracking-[0.24em] text-[#090909] transition-colors hover:bg-[#E8D9B5]"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    Email Me
                  </a>
                )}
                {profile.contactPhone && (
                  <a
                    href={`tel:${profile.contactPhone}`}
                    className="inline-flex items-center gap-2 border border-[#C9A45C]/45 px-5 py-3 text-[10px] font-medium uppercase tracking-[0.24em] text-[#E8D9B5] transition-colors hover:border-[#C9A45C] hover:bg-[#C9A45C]/10"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    Call
                  </a>
                )}
                {whatsappUrl && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackEvent('social_click', 'whatsapp')}
                    className="inline-flex items-center gap-2 border border-[#25D366]/45 bg-[#25D366]/10 px-5 py-3 text-[10px] font-medium uppercase tracking-[0.24em] text-[#B7F4CC] transition-all hover:border-[#25D366] hover:bg-[#25D366] hover:text-[#090909]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    WhatsApp
                  </a>
                )}
                {linkedin && (
                  <a
                    href={linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackEvent('social_click', 'linkedin')}
                    className="inline-flex items-center gap-2 border border-[#F5F0E8]/15 px-4 py-3 text-[10px] font-medium uppercase tracking-[0.22em] text-[#F5F0E8] transition-colors hover:border-[#C9A45C] hover:text-[#E8D9B5]"
                  >
                    <Linkedin className="h-3.5 w-3.5" />
                    LinkedIn
                  </a>
                )}
                {github && (
                  <a
                    href={github}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackEvent('social_click', 'github')}
                    className="inline-flex items-center gap-2 border border-[#F5F0E8]/15 px-4 py-3 text-[10px] font-medium uppercase tracking-[0.22em] text-[#F5F0E8] transition-colors hover:border-[#C9A45C] hover:text-[#E8D9B5]"
                  >
                    <Github className="h-3.5 w-3.5" />
                    GitHub
                  </a>
                )}
              </div>
            </div>
          </motion.div>

          {/* Right Column: Validated, Spam-Protected Contact Form */}
          <motion.div
            initial={{ opacity: 0, y: 26 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.9, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-7"
          >
            <form onSubmit={handleSubmit} className="luxury-card relative p-8 sm:p-10" noValidate>
              <span className="pointer-events-none absolute right-0 top-0 h-px w-20 bg-[#C9A45C]" />
              <span className="pointer-events-none absolute right-0 top-0 h-20 w-px bg-[#C9A45C]" />

              <p className="mb-7 font-mono text-[10px] uppercase tracking-[0.3em] text-[#C9A45C]">
                Send a Message
              </p>

              {/* Honeypot anti-spam field — invisible to humans */}
              <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
                <label htmlFor="contact-website">Leave blank</label>
                <input
                  id="contact-website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="contact-name"
                    className="mb-2 block font-mono text-[10px] uppercase tracking-[0.22em] text-[#929292]"
                  >
                    Name *
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    maxLength={120}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your full name"
                    className="luxury-input"
                  />
                </div>
                <div>
                  <label
                    htmlFor="contact-email"
                    className="mb-2 block font-mono text-[10px] uppercase tracking-[0.22em] text-[#929292]"
                  >
                    Email *
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    maxLength={200}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="luxury-input"
                  />
                </div>
              </div>

              <div className="mt-5">
                <label
                  htmlFor="contact-subject"
                  className="mb-2 block font-mono text-[10px] uppercase tracking-[0.22em] text-[#929292]"
                >
                  Subject *
                </label>
                <input
                  id="contact-subject"
                  type="text"
                  required
                  maxLength={160}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="How can we collaborate?"
                  className="luxury-input"
                />
              </div>

              <div className="mt-5">
                <label
                  htmlFor="contact-message"
                  className="mb-2 block font-mono text-[10px] uppercase tracking-[0.22em] text-[#929292]"
                >
                  Message *
                </label>
                <textarea
                  id="contact-message"
                  required
                  rows={5}
                  maxLength={3000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Write your message here..."
                  className="luxury-input resize-y"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="mt-5 border border-red-500/35 bg-red-950/25 px-4 py-3 text-xs text-red-200"
                >
                  {error}
                </div>
              )}

              {success && (
                <div
                  role="status"
                  className="mt-5 border border-[#C9A45C]/45 bg-[#C9A45C]/10 px-4 py-3 text-xs text-[#E8D9B5]"
                >
                  {success}
                </div>
              )}

              <div className="mt-7 flex items-center justify-between gap-4">
                <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#929292]">
                  Protected against spam
                </span>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2.5 bg-[#C9A45C] px-7 py-3.5 text-[10px] font-medium uppercase tracking-[0.26em] text-[#090909] transition-all duration-300 hover:bg-[#E8D9B5] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" />
                  {submitting ? 'Sending...' : 'Send Message'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
