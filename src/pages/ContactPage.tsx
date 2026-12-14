import React, { useState } from 'react';
import { Mail, Send } from 'lucide-react';

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setStatus(null);
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, subject, message }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setStatus({
          type: 'err',
          text: 'Direct form delivery is unavailable on static hosting. Please email mohammedalamrani@gmail.com directly.',
        });
        return;
      }
      const json = (await res.json()) as { message?: string; error?: string };
      if (res.ok) {
        setStatus({ type: 'ok', text: json.message || 'Your message has been sent.' });
        setName('');
        setEmail('');
        setSubject('');
        setMessage('');
      } else {
        setStatus({ type: 'err', text: json.error || 'Unable to send message.' });
      }
    } catch {
      setStatus({
        type: 'err',
        text: 'Unable to reach the server. Please email mohammedalamrani@gmail.com directly.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="space-y-2 pb-6 border-b border-[#E6E1D6]">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1C1917]">
          Contact Islam Script
        </h1>
        <p className="text-sm sm:text-base text-[#57534E]">
          Send editorial questions, scholarly suggestions, copyright inquiries, or feedback directly to the Islam Script team.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E6E1D6] rounded-xl p-6 sm:p-8 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="contact-name" className="text-xs font-medium text-[#44403C]">
              Full Name
            </label>
            <input
              id="contact-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917] focus:outline-none focus:border-[#14532D]"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="contact-email" className="text-xs font-medium text-[#44403C]">
              Email Address
            </label>
            <input
              id="contact-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917] focus:outline-none focus:border-[#14532D]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="contact-subject" className="text-xs font-medium text-[#44403C]">
            Subject
          </label>
          <input
            id="contact-subject"
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="General inquiry, scholarly resource, or rights notice"
            className="w-full px-3.5 py-2.5 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917] focus:outline-none focus:border-[#14532D]"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="contact-message" className="text-xs font-medium text-[#44403C]">
            Message
          </label>
          <textarea
            id="contact-message"
            rows={5}
            required
            minLength={10}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-md bg-[#FAF9F6] border border-[#E6E1D6] text-sm text-[#1C1917] focus:outline-none focus:border-[#14532D]"
          />
        </div>

        {status && (
          <div
            role="status"
            className={`p-3 rounded-md text-xs ${
              status.type === 'ok'
                ? 'bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46]'
                : 'bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B]'
            }`}
          >
            {status.text}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <div className="inline-flex items-center gap-2 text-xs text-[#78716C]">
            <Mail className="w-4 h-4 text-[#14532D]" />
            <span>Direct email: mohammedalamrani@gmail.com</span>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-md bg-[#14532D] text-white text-sm font-medium hover:bg-[#166534] disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            <span>{submitting ? 'Sending…' : 'Send Message'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
