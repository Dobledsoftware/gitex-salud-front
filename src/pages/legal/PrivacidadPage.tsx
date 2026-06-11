import { Link } from 'react-router-dom'
import { Shield, Lock, FileText, Mail, ChevronLeft } from 'lucide-react'
import { APP_NAME } from '@/config/constants'
import { useT } from '@/i18n/LangContext'

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-gray-900 border-b border-gray-100 pb-2">{title}</h2>
      <div className="text-sm text-gray-600 space-y-2 leading-relaxed">{children}</div>
    </section>
  )
}

export default function PrivacidadPage() {
  const t = useT()

  const badges = [
    { icon: FileText, label: t('privacidad.badges.law'),        sub: t('privacidad.badges.lawSub') },
    { icon: Lock,     label: t('privacidad.badges.encryption'), sub: t('privacidad.badges.encryptionSub') },
    { icon: Shield,   label: t('privacidad.badges.dnpdp'),      sub: t('privacidad.badges.dnpdpSub') },
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-3xl mx-auto px-6 py-4 flex items-center gap-4">
          <Link
            to="/login"
            className="flex items-center gap-1 text-sm text-gray-500 hover:text-blue-600 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            {t('privacidad.back')}
          </Link>
          <span className="text-gray-300">|</span>
          <span className="font-semibold text-gray-800">{APP_NAME}</span>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-6 py-10 space-y-10">

        <div className="text-center space-y-3">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-blue-600 mb-2">
            <Shield className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900">{t('privacidad.title')}</h1>
          <p className="text-gray-500 text-sm">{t('privacidad.updated')}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {badges.map(({ icon: Icon, label, sub }) => (
            <div key={label} className="bg-white rounded-xl border border-gray-200 p-4 flex items-start gap-3">
              <div className="p-2 rounded-lg bg-blue-50 shrink-0">
                <Icon className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <p className="font-semibold text-gray-800 text-sm">{label}</p>
                <p className="text-xs text-gray-500">{sub}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-2xl border border-gray-200 p-8 space-y-8">

          <Section title={t('privacidad.s1.title')}>
            <p><strong>{APP_NAME}</strong>{' '}{t('privacidad.s1.p1')}</p>
            <p>{t('privacidad.s1.p2')}</p>
          </Section>

          <Section title={t('privacidad.s2.title')}>
            <p>{t('privacidad.s2.p1')}</p>
            <ul className="list-disc list-inside space-y-1 ml-2">
              <li>{t('privacidad.s2.item1')}</li>
              <li>{t('privacidad.s2.item2')}</li>
              <li>{t('privacidad.s2.item3')}</li>
              <li>{t('privacidad.s2.item4')}</li>
            </ul>
            <p>{t('privacidad.s2.p2')}</p>
          </Section>

          <Section title={t('privacidad.s3.title')}>
            <p>{t('privacidad.s3.p1')}</p>
            <p>{t('privacidad.s3.p2')}</p>
          </Section>

          <Section title={t('privacidad.s4.title')}>
            <p>{t('privacidad.s4.p1')}</p>
            <ul className="list-disc list-inside space-y-1 ml-2">
              <li>{t('privacidad.s4.item1')}</li>
              <li>{t('privacidad.s4.item2')}</li>
              <li>{t('privacidad.s4.item3')}</li>
              <li>{t('privacidad.s4.item4')}</li>
              <li>{t('privacidad.s4.item5')}</li>
            </ul>
          </Section>

          <Section title={t('privacidad.s5.title')}>
            <p>{t('privacidad.s5.p1')}</p>
            <ul className="list-disc list-inside space-y-1 ml-2">
              <li>{t('privacidad.s5.item1')}</li>
              <li>{t('privacidad.s5.item2')}</li>
              <li>{t('privacidad.s5.item3')}</li>
              <li>{t('privacidad.s5.item4')}</li>
            </ul>
            <p>{t('privacidad.s5.p2')}</p>
          </Section>

          <Section title={t('privacidad.s6.title')}>
            <p>{t('privacidad.s6.p1')}</p>
          </Section>

          <Section title={t('privacidad.s7.title')}>
            <p>{t('privacidad.s7.p1')}</p>
          </Section>

          <Section title={t('privacidad.s8.title')}>
            <p>{t('privacidad.s8.p1')}</p>
            <a
              href="mailto:privacidad@dobledsoftware.com"
              className="inline-flex items-center gap-2 mt-1 text-blue-600 hover:text-blue-700 font-medium"
            >
              <Mail className="w-4 h-4" />
              privacidad@dobledsoftware.com
            </a>
            <p className="mt-3 text-xs text-gray-400">{t('privacidad.s8.dnpdp')}</p>
          </Section>

        </div>

        <p className="text-center text-xs text-gray-400 pb-6">
          © {new Date().getFullYear()} {APP_NAME} — {t('privacidad.footer')}
        </p>

      </div>
    </div>
  )
}
