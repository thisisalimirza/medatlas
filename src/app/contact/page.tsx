import type { Metadata } from 'next'
import Link from 'next/link'
import Header from '@/components/Header'
import { BreadcrumbJsonLd } from '@/components/StructuredData'

export const metadata: Metadata = {
  title: 'Contact MedStack',
  description: 'Contact MedStack at help@mymedstack.com for account support, school data corrections, and general questions about MedStack tools.',
  alternates: { canonical: 'https://mymedstack.com/contact' },
  openGraph: {
    title: 'Contact MedStack',
    description: 'Email help@mymedstack.com for support, data corrections, and general inquiries.',
    url: 'https://mymedstack.com/contact',
    type: 'website',
    siteName: 'MedStack',
  },
}

const reasons = [
  { title: 'Support', text: 'Questions about your account, login, or a MedStack Pro purchase.' },
  { title: 'Data corrections', text: 'A school’s MCAT, GPA, acceptance rate, tuition, or location looks wrong. Include the school name and, if you can, a link to the source.' },
  { title: 'General inquiries', text: 'Feedback, feature ideas, partnerships, or anything else.' },
]

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <BreadcrumbJsonLd items={[{ name: 'Home', path: '/' }, { name: 'Contact', path: '/contact' }]} />
      <div className="max-w-3xl mx-auto px-4 py-8">
        <nav className="text-sm text-gray-500 mb-6">
          <Link href="/" className="hover:text-brand-red">Home</Link>
          {' / '}
          <span className="text-gray-900">Contact</span>
        </nav>

        <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">Contact MedStack</h1>
        <p className="text-gray-700 leading-relaxed mb-6">
          Email us at{' '}
          <a href="mailto:help@mymedstack.com" className="font-semibold text-brand-red hover:underline">help@mymedstack.com</a>.
          One inbox handles every kind of request:
        </p>

        <ul className="space-y-4 mb-8">
          {reasons.map((r) => (
            <li key={r.title} className="bg-white rounded-lg border border-gray-200 p-4">
              <h2 className="font-semibold text-gray-900 mb-1">{r.title}</h2>
              <p className="text-sm text-gray-600">{r.text}</p>
            </li>
          ))}
        </ul>

        <p className="text-gray-700">
          Many common questions are answered in the <Link href="/faq" className="text-brand-red hover:underline">FAQ</Link>. To learn what data MedStack tracks, see <Link href="/about" className="text-brand-red hover:underline">About MedStack</Link>.
        </p>
      </div>
    </div>
  )
}
