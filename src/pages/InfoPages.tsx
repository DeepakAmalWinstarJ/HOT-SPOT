import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Compass, HelpCircle, Mail, MapPin, ShieldCheck, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { useToast } from '@/context/ToastContext';
import { BrandLogo } from '@/components/ui/BrandLogo';

export const AboutPage: React.FC = () => (
  <div className="min-h-screen bg-[#F7F5ED] pt-24 pb-20">
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 space-y-10">
      <div className="overflow-hidden rounded-3xl bg-[#092C25] p-8 text-white sm:p-12 relative">
        <img
          src="/images/cta-evergreen.jpg"
          alt="Misty Western Ghats landscape"
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div className="relative z-10 max-w-2xl">
          <BrandLogo variant="emblem" to="" className="h-14 w-14 rounded-full bg-white p-1" />
          <h1 className="mt-4 font-display text-3xl font-extrabold sm:text-5xl">
            There are thousands of beautiful places most people never discover.
          </h1>
          <p className="mt-4 text-base text-[#F7F5ED]/85">
            HotSpot exists to help curious travellers locate hidden waterfalls, quiet forest trails,
            mountain viewpoints, and lakes — and understand their real terrain safety before setting off.
          </p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {[
          {
            icon: Compass,
            title: 'Beyond Overcrowded Stops',
            text: 'We spotlight underrated eco-trails, lesser-known district escapes, and quiet natural corridors starting from Tamil Nadu.',
          },
          {
            icon: ShieldCheck,
            title: 'Safety First, Always',
            text: 'Every hidden place highlights terrain difficulty, water hazards, wildlife movement, mobile network coverage, and verification dates.',
          },
          {
            icon: Users,
            title: 'Admin-Verified Community',
            text: 'Explorer submissions enter a transparent verification queue before publication so fragile locations and travellers stay safe.',
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="rounded-3xl border border-[#123F32]/10 bg-white p-6 editorial-shadow">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#DCE9DF] text-[#123F32]">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 font-display text-lg font-bold text-[#123F32]">{item.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-[#75827A]">{item.text}</p>
            </div>
          );
        })}
      </div>

      <div className="rounded-3xl border border-[#123F32]/10 bg-white p-8 editorial-shadow flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#123F32]">Ready to explore beyond the ordinary?</h2>
          <p className="text-sm text-[#75827A]">Start searching near Coimbatore or open our live district map.</p>
        </div>
        <div className="flex gap-3">
          <Link to="/explore" className="rounded-full bg-[#123F32] px-6 py-2.5 text-xs font-semibold text-white">
            Explore Hidden Spots
          </Link>
          <Link to="/contact" className="rounded-full border border-[#123F32] px-6 py-2.5 text-xs font-semibold text-[#123F32]">
            Contact Team
          </Link>
        </div>
      </div>
    </div>
  </div>
);

export const ContactPage: React.FC = () => {
  const { showToast } = useToast();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState('Safety Report / Update');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.sendContact({ name, email, topic, message });
      showToast(res.message, 'success');
      setSent(true);
      setName('');
      setEmail('');
      setMessage('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to send message.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F5ED] pt-24 pb-20">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-5">
          <p className="text-xs font-bold uppercase tracking-widest text-[#21865B]">
            Support &amp; Field Feedback
          </p>
          <h1 className="font-display text-3xl font-extrabold text-[#123F32] sm:text-4xl">
            Contact &amp; Help
          </h1>
          <p className="text-sm leading-relaxed text-[#75827A]">
            Need to report a changed road condition, forest closure, or verify a new hidden spot?
            Reach our editorial and safety review team directly.
          </p>

          <div className="rounded-2xl border border-[#123F32]/10 bg-white p-5 space-y-3 text-sm">
            <p className="flex items-center gap-2 font-semibold text-[#123F32]">
              <MapPin className="h-4 w-4 text-[#21865B]" />
              Coimbatore Regional Hub, Tamil Nadu
            </p>
            <p className="flex items-center gap-2 text-[#75827A]">
              <Mail className="h-4 w-4 text-[#21865B]" />
              hello@hotspot.travel
            </p>
          </div>

          <Link
            to="/help"
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#123F32] underline"
          >
            <HelpCircle className="h-4 w-4 text-[#21865B]" />
            Browse Frequently Asked Questions →
          </Link>
        </div>

        <div className="lg:col-span-7 rounded-3xl border border-[#123F32]/10 bg-white p-6 editorial-shadow sm:p-8">
          {sent ? (
            <div className="py-10 text-center">
              <h2 className="font-display text-xl font-bold text-[#123F32]">Message Received</h2>
              <p className="mt-2 text-sm text-[#75827A]">
                Thank you for helping keep HotSpot accurate and safe.
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="mt-5 rounded-full bg-[#123F32] px-5 py-2 text-xs font-semibold text-white"
              >
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#123F32]">Your Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#123F32]">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#123F32]">Topic</label>
                <select
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3.5 py-2.5 text-sm"
                >
                  <option>Safety Report / Update</option>
                  <option>Destination Verification Query</option>
                  <option>Account or Technical Help</option>
                  <option>Partnership / Eco-Tourism</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#123F32]">Message</label>
                <textarea
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#123F32]/20 px-3.5 py-2.5 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="rounded-full bg-[#123F32] px-6 py-3 text-sm font-semibold text-white hover:bg-[#092C25]"
              >
                {busy ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

export const HelpPage: React.FC = () => (
  <div className="min-h-screen bg-[#F7F5ED] pt-24 pb-20">
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-6">
      <h1 className="font-display text-3xl font-extrabold text-[#123F32]">HotSpot Help Centre</h1>
      {[
        {
          q: 'How does HotSpot calculate Low, Medium, and High risk levels?',
          a: 'We evaluate terrain difficulty, water depth/flow, wildlife corridors, mobile signal availability, road access, and documented seasonal warnings. Even Low Risk spots require checking current weather.',
        },
        {
          q: 'Why do submitted hidden spots enter a pending verification queue?',
          a: 'To protect sensitive forest ecosystems and prevent publishing unsafe or restricted locations, every user-contributed place is inspected by an admin before becoming publicly visible.',
        },
        {
          q: 'Why does the AI Trip Planner show Sample Preview Mode when no AI key is configured?',
          a: 'HotSpot never pretends an unconfigured AI service is responding. When no external AI provider key is set on the server, our transparent sample preview builder curates verified database spots using real distances and risk filters.',
        },
        {
          q: 'How are live weather and road routes retrieved?',
          a: 'Weather uses live Open-Meteo telemetry and road routes use OpenStreetMap OSRM. If your network blocks either service, HotSpot states unavailability honestly instead of fabricating live values.',
        },
      ].map((faq) => (
        <div key={faq.q} className="rounded-2xl border border-[#123F32]/10 bg-white p-6 editorial-shadow">
          <h2 className="font-display text-base font-bold text-[#123F32]">{faq.q}</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#75827A]">{faq.a}</p>
        </div>
      ))}
    </div>
  </div>
);

export const PrivacyPage: React.FC = () => (
  <div className="min-h-screen bg-[#F7F5ED] pt-24 pb-20">
    <div className="mx-auto max-w-3xl rounded-3xl border border-[#123F32]/10 bg-white p-8 editorial-shadow space-y-4">
      <h1 className="font-display text-3xl font-extrabold text-[#123F32]">Privacy Policy</h1>
      <p className="text-sm leading-relaxed text-[#75827A]">
        HotSpot collects only the account details you provide (name, email, preferences) and content
        you choose to publish (reviews, saved places, trip plans, and destination submissions).
      </p>
      <p className="text-sm leading-relaxed text-[#75827A]">
        Passwords are stored exclusively using salted scrypt cryptographic hashes. Browser GPS
        coordinates used for nearby radius search stay in your active session preferences unless
        explicitly submitted on a hidden-spot contribution.
      </p>
    </div>
  </div>
);

export const TermsPage: React.FC = () => (
  <div className="min-h-screen bg-[#F7F5ED] pt-24 pb-20">
    <div className="mx-auto max-w-3xl rounded-3xl border border-[#123F32]/10 bg-white p-8 editorial-shadow space-y-4">
      <h1 className="font-display text-3xl font-extrabold text-[#123F32]">Terms &amp; Conditions</h1>
      <p className="text-sm leading-relaxed text-[#75827A]">
        Outdoor destinations carry inherent environmental variability. Safety assessments and sample
        demonstration data on HotSpot provide planning guidance only and do not replace official
        Forest Department permits, checkpost closures, or local weather warnings.
      </p>
      <p className="text-sm leading-relaxed text-[#75827A]">
        Explorers must respect protected wildlife zones, zero-plastic mandates, and private estate
        boundaries at all times.
      </p>
    </div>
  </div>
);
