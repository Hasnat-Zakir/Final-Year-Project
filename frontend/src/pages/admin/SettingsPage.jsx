import { useEffect, useState } from 'react'
import client from '../../api/client'
import { useSettings } from '../../context/SettingsContext'
import Input from '../../components/ui/Input'
import Button from '../../components/ui/Button'
import ImagePicker from '../../components/cms/ImagePicker'
import ListEditor from '../../components/cms/ListEditor'
import { useToast } from '../../components/ui/Toast'

const TABS = ['Branding', 'Contact & social', 'Navigation & footer', 'SEO']
const Area = ({ label, ...p }) => (
  <div><label className="mb-1 block text-sm font-medium">{label}</label>
    <textarea rows={3} {...p} className="w-full rounded-lg border border-sand bg-white px-3 py-2 text-sm" /></div>
)

export default function SettingsPage() {
  const { settings, reload } = useSettings()
  const toast = useToast()
  const [tab, setTab] = useState(0)
  const [f, setF] = useState(null)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  useEffect(() => { setF((cur) => cur || structuredClone(settings)) }, [settings])
  if (!f) return null

  const top = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const nested = (g, k) => (e) => setF({ ...f, [g]: { ...f[g], [k]: e.target.value } })
  const err = (path) => errors[path]

  const save = async (e) => {
    e.preventDefault(); setSaving(true); setErrors({})
    const body = {
      siteName: f.siteName, slogan: f.slogan, description: f.description, logo: f.logo || '', favicon: f.favicon || '',
      colors: f.colors, contact: { ...f.contact, phones: (f.contact?.phones || []).filter(Boolean) },
      social: f.social, footer: { text: f.footer?.text || '', links: f.footer?.links || [] },
      nav: (f.nav || []).map((n, i) => ({ label: n.label, path: n.path, visible: n.visible !== false, group: (n.group || '').trim(), order: i })),
      seo: f.seo,
    }
    try { await client.patch('/settings', body); await reload(); toast('Settings saved') } catch (er) {
      toast(er.message, 'error')
      if (er.details) setErrors(Object.fromEntries(er.details.map((d) => [d.field, d.message])))
    } finally { setSaving(false) }
  }

  return (
    <form onSubmit={save} className="max-w-3xl space-y-6">
      <h1 className="text-2xl">Website settings</h1>
      <div role="tablist" className="flex flex-wrap gap-2 border-b border-sand">
        {TABS.map((t, i) => (
          <button type="button" role="tab" aria-selected={tab === i} key={t} onClick={() => setTab(i)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${tab === i ? 'border-primary font-semibold text-primary' : 'border-transparent'}`}>{t}</button>
        ))}
      </div>

      {tab === 0 && (
        <div className="space-y-4">
          <Input label="Website name" value={f.siteName || ''} onChange={top('siteName')} error={err('siteName')} />
          <Input label="Slogan" value={f.slogan || ''} onChange={top('slogan')} error={err('slogan')} />
          <Area label="Description" value={f.description || ''} onChange={top('description')} />
          <div className="grid gap-4 sm:grid-cols-2"><ImagePicker label="Logo" value={f.logo} onChange={(v) => setF({ ...f, logo: v })} folder="site" /><ImagePicker label="Favicon" value={f.favicon} onChange={(v) => setF({ ...f, favicon: v })} folder="site" /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            {['primary', 'secondary'].map((k) => (
              <div key={k}><label className="mb-1 block text-sm font-medium capitalize" htmlFor={`c-${k}`}>{k} colour</label>
                <div className="flex items-center gap-2">
                  <input id={`c-${k}`} type="color" value={f.colors?.[k] || '#000000'} onChange={nested('colors', k)} className="h-10 w-14 rounded border border-sand" />
                  <code className="text-sm">{f.colors?.[k]}</code></div></div>
            ))}
          </div>
        </div>
      )}

      {tab === 1 && (
        <div className="space-y-4">
          <Input label="Email" type="email" value={f.contact?.email || ''} onChange={nested('contact', 'email')} error={err('contact.email')} />
          <Input label="Phone numbers (comma separated)" value={(f.contact?.phones || []).join(', ')}
            onChange={(e) => setF({ ...f, contact: { ...f.contact, phones: e.target.value.split(',').map((s) => s.trim()) } })} />
          <Input label="Address" value={f.contact?.address || ''} onChange={nested('contact', 'address')} />
          <Input label="Opening hours" value={f.contact?.hours || ''} onChange={nested('contact', 'hours')} />
          <Input label="Map link (URL)" value={f.contact?.mapLink || ''} onChange={nested('contact', 'mapLink')} error={err('contact.mapLink')} />
          <h2 className="pt-2 text-lg">Social links</h2>
          {['facebook', 'instagram', 'twitter', 'youtube'].map((k) => (
            <Input key={k} label={`${k[0].toUpperCase()}${k.slice(1)} URL`} value={f.social?.[k] || ''} onChange={nested('social', k)} error={err(`social.${k}`)} />
          ))}
          <Input label="WhatsApp number" value={f.social?.whatsapp || ''} onChange={nested('social', 'whatsapp')} />
        </div>
      )}

      {tab === 2 && (
        <div className="space-y-6">
          <section><h2 className="mb-2 text-lg">Header navigation</h2>
            <ListEditor items={f.nav || []} onChange={(nav) => setF({ ...f, nav })} addLabel="Add menu item" max={12} blank={() => ({ label: '', path: '/', visible: true })}
              render={(it, up) => (<>
                <Input label="Label" value={it.label} onChange={(e) => up({ label: e.target.value })} />
                <Input label="Path or URL" value={it.path} onChange={(e) => up({ path: e.target.value })} />
                <Input label="Dropdown group (optional - items with the same name share one menu, e.g. Travel)" value={it.group || ''} onChange={(e) => up({ group: e.target.value })} />
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={it.visible !== false} onChange={(e) => up({ visible: e.target.checked })} /> Visible</label>
              </>)} /></section>
          <section><h2 className="mb-2 text-lg">Footer</h2>
            <Area label="Footer text (blank = copyright line)" value={f.footer?.text || ''} onChange={(e) => setF({ ...f, footer: { ...f.footer, text: e.target.value } })} />
            <div className="mt-3"><ListEditor items={f.footer?.links || []} onChange={(links) => setF({ ...f, footer: { ...f.footer, links } })} addLabel="Add footer link" max={12} blank={() => ({ label: '', path: '/' })}
              render={(it, up) => (<>
                <Input label="Label" value={it.label} onChange={(e) => up({ label: e.target.value })} />
                <Input label="Path or URL" value={it.path} onChange={(e) => up({ path: e.target.value })} />
              </>)} /></div></section>
        </div>
      )}

      {tab === 3 && (
        <div className="space-y-4">
          <Input label="SEO title" value={f.seo?.title || ''} onChange={nested('seo', 'title')} />
          <Area label="Meta description" value={f.seo?.description || ''} onChange={nested('seo', 'description')} />
          <Input label="Keywords" value={f.seo?.keywords || ''} onChange={nested('seo', 'keywords')} />
          <ImagePicker label="Social sharing image" value={f.seo?.ogImage} onChange={(v) => setF({ ...f, seo: { ...f.seo, ogImage: v } })} folder="site" />
        </div>
      )}

      <Button type="submit" loading={saving}>Save settings</Button>
    </form>
  )
}
