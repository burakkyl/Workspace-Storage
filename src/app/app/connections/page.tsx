'use client';

import {
  ClipboardList,
  GitBranch,
  Hexagon,
  LayoutGrid,
  StickyNote,
  Target,
} from 'lucide-react';
import { PageHeader, Section } from '@/components/ui';
import { TokenCard } from '@/components/integrations/card';
import {
  AsanaPanel,
  GitHubPanel,
  JiraPanel,
  LinearPanel,
  NotionPanel,
  TrelloPanel,
} from '@/components/integrations/panels';
import {
  AdobeCard,
  DesktopAppsCard,
  EInvoiceCard,
  GoogleCard,
} from '@/components/integrations/misc-cards';
import { MicrosoftCard } from '@/components/microsoft-drive';
import type { Creds } from '@/lib/integrations/store';
import { ghTest } from '@/lib/integrations/github';
import { jiraMe, type JiraCreds } from '@/lib/integrations/jira';
import { trelloMe, type TrelloCreds } from '@/lib/integrations/trello';
import { asanaMe, type AsanaCreds } from '@/lib/integrations/asana';
import { linearMe, type LinearCreds } from '@/lib/integrations/linear';
import { ntSearch } from '@/lib/integrations/notion';

const helpLink = (href: string, text: string) => (
  <a
    href={href}
    target="_blank"
    rel="noreferrer"
    className="text-[11px] font-bold text-indigo-600 underline"
  >
    {text}
  </a>
);

export default function ConnectionsPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-7">
      <PageHeader
        title="Entegrasyonlar"
        description="Ofis, kod, proje, takvim ve muhasebe araçları — hepsi bu sayfadan bağlanır, uygulama üzerinden yönetilir."
      />

      {/* ===== OFİS & DOSYA ===== */}
      <Section
        title="Ofis & dosya"
        action={
          <span className="text-xs font-semibold text-slate-400">
            OneDrive + uygulama içi önizleme
          </span>
        }
      >
        <MicrosoftCard />
      </Section>

      {/* ===== KOD & PROJE ARAÇLARI ===== */}
      <Section
        title="Kod & proje araçları"
        action={
          <span className="text-xs font-semibold text-slate-400">
            Token’ı yapıştır → hemen bağlan
          </span>
        }
      >
        <div className="space-y-3">
          <TokenCard
            id="github"
            name="GitHub"
            icon={<GitBranch size={20} />}
            tone="bg-slate-900 text-white"
            desc="Depoları, açık issue’ları gör; issue oluştur. PAT ile bağlanır."
            fields={[
              {
                key: 'token',
                label: 'Personal Access Token',
                placeholder: 'ghp_… veya github_pat_…',
              },
            ]}
            test={async (c: Creds) => {
              const me = await ghTest(c.token);
              return `@${me.login} bağlandı`;
            }}
            help={helpLink(
              'https://github.com/settings/tokens',
              'Token oluştur (repo + read:org)',
            )}
          >
            {({ creds }) => <GitHubPanel creds={creds} />}
          </TokenCard>

          <TokenCard
            id="jira"
            name="Jira & Confluence"
            icon={<ClipboardList size={20} />}
            tone="bg-blue-50 text-blue-600"
            desc="Atlassian işlerini gör, durum değiştir, iş aç; Confluence sayfalarını listele."
            fields={[
              { key: 'site', label: 'Site adresi', placeholder: 'sirket.atlassian.net' },
              { key: 'email', label: 'Atlassian e-postası', placeholder: 'ad@sirket.com' },
              { key: 'token', label: 'API token', placeholder: '••••••••' },
            ]}
            test={async (c: Creds) => {
              const me = await jiraMe(c as unknown as JiraCreds);
              return `${me.displayName} bağlandı`;
            }}
            help={helpLink(
              'https://id.atlassian.com/manage-profile/security/api-tokens',
              'API token nasıl alınır',
            )}
          >
            {({ creds }) => <JiraPanel creds={creds} />}
          </TokenCard>

          <TokenCard
            id="trello"
            name="Trello"
            icon={<LayoutGrid size={20} />}
            tone="bg-sky-50 text-sky-600"
            desc="Panoları, listeleri ve kartları gör; yeni kart aç."
            fields={[
              { key: 'key', label: 'API Key', placeholder: '32 karakter' },
              { key: 'token', label: 'API Token', placeholder: '••••••••' },
            ]}
            test={async (c: Creds) => {
              const me = await trelloMe(c as unknown as TrelloCreds);
              return `@${me.username} bağlandı`;
            }}
            help={helpLink(
              'https://trello.com/power/admin',
              'Key & Token al',
            )}
          >
            {({ creds }) => <TrelloPanel creds={creds} />}
          </TokenCard>

          <TokenCard
            id="asana"
            name="Asana"
            icon={<Target size={20} />}
            tone="bg-pink-50 text-pink-600"
            desc="Projeleri ve görevleri gör; görev oluştur."
            fields={[
              {
                key: 'token',
                label: 'Personal Access Token',
                placeholder: '0/… Asana PAT',
              },
            ]}
            test={async (c: Creds) => {
              const me = await asanaMe(c as unknown as AsanaCreds);
              return `${me.name} bağlandı`;
            }}
            help={helpLink(
              'https://app.asana.com/0/developer-console',
              'Developer Console → PAT',
            )}
          >
            {({ creds }) => <AsanaPanel creds={creds} />}
          </TokenCard>

          <TokenCard
            id="linear"
            name="Linear"
            icon={<Hexagon size={20} />}
            tone="bg-violet-50 text-violet-600"
            desc="Ekipteki işleri gör; yeni iş (issue) oluştur."
            fields={[
              {
                key: 'key',
                label: 'Personal API anahtarı',
                placeholder: 'lin_…',
              },
            ]}
            test={async (c: Creds) => {
              const me = await linearMe(c as unknown as LinearCreds);
              return `${me.viewer.name} bağlandı`;
            }}
            help={helpLink(
              'https://linear.app/settings/api',
              'Personal API keys',
            )}
          >
            {({ creds }) => <LinearPanel creds={creds} />}
          </TokenCard>

          <TokenCard
            id="notion"
            name="Notion"
            icon={<StickyNote size={20} />}
            tone="bg-slate-100 text-slate-800"
            desc="Sayfaları/veritabanlarını ara ve oku; veritabanına sayfa oluştur."
            fields={[
              {
                key: 'token',
                label: 'Internal integration token',
                placeholder: 'ntn_…',
              },
            ]}
            test={async (c: Creds) => {
              const res = await ntSearch(c.token);
              return `Token geçerli · ${res.length} öğe`;
            }}
            help={helpLink(
              'https://www.notion.so/my-integrations',
              'Yeni entegrasyon → token',
            )}
          >
            {({ creds }) => <NotionPanel creds={creds} />}
          </TokenCard>
        </div>
      </Section>

      {/* ===== GOOGLE ===== */}
      <Section
        title="Google"
        action={
          <span className="text-xs font-semibold text-slate-400">
            Takvim · Drive · Slaytlar
          </span>
        }
      >
        <GoogleCard />
      </Section>

      {/* ===== TASARIM & MASAÜSTÜ ===== */}
      <Section
        title="Tasarım & masaüstü"
        action={
          <span className="text-xs font-semibold text-slate-400">
            dürüst sınırlar
          </span>
        }
      >
        <div className="space-y-3">
          <AdobeCard />
          <DesktopAppsCard />
        </div>
      </Section>

      {/* ===== E-FATURA ===== */}
      <Section
        title="E-Fatura & muhasebe"
        action={
          <span className="text-xs font-semibold text-slate-400">
            API’si olan her platform
          </span>
        }
      >
        <EInvoiceCard />
      </Section>
    </div>
  );
}
