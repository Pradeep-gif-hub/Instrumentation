import { Linkedin } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { COMPANY_PREP_PROFILES } from '@/data/industryPrepData';
import { ICE_CORE_PLACEMENTS, type PlacedSenior } from '@/data/icePlacementSeniors';

const LOGO_DOMAIN: Record<string, string> = {
  'reliance-industries-limited': 'ril.com',
  'hindustan-petroleum-hpcl': 'hindustanpetroleum.com',
  'sun-pharma': 'sunpharma.com',
  'siemens-energy': 'siemens-energy.com',
  'aditya-birla-group': 'adityabirla.com',
  'jindal-stainless': 'jindalstainless.com',
  'kuantum-papers': 'kuantumpapers.com',
  'vedanta': 'vedantalimited.com',
  'engineers-india-limited-eil': 'engineersindia.com',
  'hpcl-mittal-energy-hmel': 'hmel.in',
  'inox-air-products': 'inoxairproducts.com',
  'iol-chemicals-and-pharmaceuticals': 'iolcp.com',
  'jindal-steel': 'jindalsteel.com',
  'nayara-energy': 'nayaraenergy.com',
  'occl': 'occlindia.com',
  'technip-energies': 'ten.com',
  'tetra-pak': 'tetrapak.com',
  'bharat-petroleum-bpcl': 'bharatpetroleum.in',
  'dcm-shriram': 'dcmshriram.com',
  'havells': 'havells.com',
  honeywell: 'honeywell.com',
  'iit-kanpur': 'iitk.ac.in',
  'nestl-india': 'nestle.in',
  'shree-cement': 'shreecement.com',
};

const SHORT_NAME: Record<string, string> = {
  'reliance-industries-limited': 'Reliance',
  'hindustan-petroleum-hpcl': 'HPCL',
  'sun-pharma': 'Sun Pharma',
  'siemens-energy': 'Siemens Energy',
  'aditya-birla-group': 'Aditya Birla',
  'jindal-stainless': 'Jindal Stainless',
  'kuantum-papers': 'Kuantum',
  vedanta: 'Vedanta',
  'engineers-india-limited-eil': 'EIL',
  'hpcl-mittal-energy-hmel': 'HMEL',
  'inox-air-products': 'INOX Air',
  'iol-chemicals-and-pharmaceuticals': 'IOL Chem',
  'jindal-steel': 'Jindal Steel',
  'nayara-energy': 'Nayara',
  occl: 'OCCL',
  'technip-energies': 'Technip',
  'tetra-pak': 'Tetra Pak',
  'bharat-petroleum-bpcl': 'BPCL',
  'dcm-shriram': 'DCM Shriram',
  havells: 'Havells',
  honeywell: 'Honeywell',
  'iit-kanpur': 'IIT Kanpur',
  'nestl-india': 'Nestlé',
  'shree-cement': 'Shree Cement',
};

function logoUrl(id: string): string {
  const domain = LOGO_DOMAIN[id];
  return domain ? `https://www.google.com/s2/favicons?domain=${domain}&sz=64` : '';
}

function linkedinSlug(url: string): string {
  const match = url.match(/linkedin\.com\/in\/([^/?#]+)/i);
  if (!match?.[1]) return '';
  try {
    return decodeURIComponent(match[1]).replace(/\/+$/, '');
  } catch {
    return match[1].replace(/\/+$/, '');
  }
}

function portraitFile(url: string): string {
  const slug = linkedinSlug(url);
  return slug ? `/seniors/${slug}.jpg` : '';
}

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() ?? '').join('') || '?';
}

const PORTRAIT_COLORS = ['#24577A', '#1F5C57', '#8C6A2F', '#6B3A4B', '#3D4F7C', '#5C4A2F'];

function colorFor(name: string): string {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return PORTRAIT_COLORS[hash % PORTRAIT_COLORS.length];
}

function CompanyMark({ id, name, size = 28 }: { id: string; name: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  const src = logoUrl(id);
  if (!src || failed) {
    return (
      <span
        className="inline-flex items-center justify-center rounded-md bg-[var(--st-3)] font-semibold text-[var(--st-accent-text)]"
        style={{ width: size, height: size, fontSize: size * 0.38 }}
      >
        {name.slice(0, 1)}
      </span>
    );
  }
  return (
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      className="rounded-md bg-white object-contain p-0.5"
      onError={() => setFailed(true)}
    />
  );
}

function SeniorPhoto({ senior }: { senior: PlacedSenior }) {
  const src = portraitFile(senior.linkedin);
  const [failed, setFailed] = useState(!src);
  if (!src || failed) {
    return (
      <span
        className="mx-auto flex size-28 items-center justify-center rounded-full text-[22px] font-semibold text-white ring-1 ring-[var(--st-line)]"
        style={{ background: colorFor(senior.name) }}
        aria-hidden="true"
      >
        {initialsFor(senior.name)}
      </span>
    );
  }
  return (
    <img
      src={src}
      alt=""
      loading="lazy"
      className="mx-auto size-28 rounded-full object-cover ring-1 ring-[var(--st-line)]"
      onError={() => setFailed(true)}
    />
  );
}

type ChartRow = {
  id: string;
  name: string;
  short: string;
  placed: number;
};

function AxisTick({
  x = 0,
  y = 0,
  payload,
}: {
  x?: number;
  y?: number;
  payload?: { value?: string };
}) {
  const short = payload?.value ?? '';
  const row = ICE_CORE_PLACEMENTS.find((company) => (SHORT_NAME[company.id] ?? company.name) === short);
  const src = row ? logoUrl(row.id) : '';
  return (
    <g transform={`translate(${x},${y})`}>
      {src ? <image href={src} x={-9} y={6} width={18} height={18} /> : null}
      <text
        y={src ? 40 : 16}
        textAnchor="end"
        transform="rotate(-50)"
        fill="var(--st-on-var)"
        fontSize={11}
      >
        {short}
      </text>
    </g>
  );
}

export function CompaniesPage() {
  const rows = useMemo<ChartRow[]>(
    () =>
      [...ICE_CORE_PLACEMENTS]
        .map((company) => ({
          id: company.id,
          name: company.name,
          short: SHORT_NAME[company.id] ?? company.name,
          placed: company.seniors.length,
        }))
        .sort((a, b) => b.placed - a.placed || a.short.localeCompare(b.short)),
    [],
  );

  const [selectedId, setSelectedId] = useState(rows[0]?.id ?? '');
  const [showStats, setShowStats] = useState(false);
  const [showQuestions, setShowQuestions] = useState(false);

  const selected = ICE_CORE_PLACEMENTS.find((company) => company.id === selectedId) ?? ICE_CORE_PLACEMENTS[0];
  const prep = selected?.prepId
    ? COMPANY_PREP_PROFILES.find((profile) => profile.id === selected.prepId)
    : undefined;
  const totalPlaced = rows.reduce((sum, row) => sum + row.placed, 0);

  const selectCompany = (id: string) => {
    setSelectedId(id);
    setShowQuestions(false);
  };

  return (
    <div className="mx-auto flex max-w-[1440px] flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">NITJ ICE · batches 2026 and 2027</p>
          <h1 className="text-[28px] font-semibold text-[var(--st-on)]">Core industry placements</h1>
          <p className="muted mt-1 max-w-[68ch] text-[16px]">
            How many Instrumentation and Control students each core employer hired, then the people
            and the questions for the company you select.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[
            ['Companies', String(rows.length)],
            ['Placed', String(totalPlaced)],
            ['Largest', rows[0] ? `${rows[0].short} · ${rows[0].placed}` : '—'],
          ].map(([label, value]) => (
            <div key={label} className="glass px-4 py-3">
              <p className="eyebrow">{label}</p>
              <p className="mt-1 text-[20px] font-semibold text-[var(--st-on)]">{value}</p>
            </div>
          ))}
        </div>
      </header>

      <section className="glass p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="eyebrow">Placements</p>
            <h2 className="text-[18px] font-semibold text-[var(--st-on)]">Students placed, by company</h2>
          </div>
          <p className="text-[13px] text-[var(--st-on-var)]">Select a bar to open that company.</p>
        </div>
        <div className="overflow-x-auto">
          <div className="h-[380px] min-w-[1080px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 78 }}>
                <CartesianGrid stroke="var(--st-line)" vertical={false} />
                <XAxis
                  dataKey="short"
                  interval={0}
                  tick={<AxisTick />}
                  tickLine={false}
                  axisLine={{ stroke: 'var(--st-line)' }}
                  height={78}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: 'var(--st-on-var)', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={32}
                />
                <Tooltip
                  cursor={{ fill: 'color-mix(in srgb, var(--st-accent) 12%, transparent)' }}
                  contentStyle={{
                    background: 'var(--st-2)',
                    border: '1px solid var(--st-line)',
                    borderRadius: 12,
                    color: 'var(--st-on)',
                  }}
                  formatter={(value) => [String(value), 'Placed']}
                />
                <Bar
                  dataKey="placed"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={36}
                  onClick={(bar) => {
                    const row = bar as { id?: string; payload?: { id?: string } };
                    const id = row.payload?.id ?? row.id;
                    if (id) selectCompany(id);
                  }}
                >
                  {rows.map((row) => (
                    <Cell
                      key={row.id}
                      fill={row.id === selected?.id ? 'var(--st-accent)' : 'color-mix(in srgb, var(--st-accent) 45%, var(--st-on-var))'}
                      className="cursor-pointer"
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {selected && (
        <section className="glass p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--st-line)] pb-4">
            <div className="flex min-w-0 items-start gap-3">
              <CompanyMark id={selected.id} name={selected.name} size={44} />
              <div>
                <p className="eyebrow">Selected company</p>
                <h2 className="text-[22px] font-semibold text-[var(--st-on)]">{selected.name}</h2>
                <p className="mt-1 text-[14px] text-[var(--st-on-var)]">
                  {selected.seniors.length} placed
                  {prep ? ` · ${prep.roleFocus}` : ' · interview set not written for this employer yet'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={showStats ? 'btn primary' : 'btn'}
                aria-expanded={showStats}
                onClick={() => setShowStats((open) => !open)}
              >
                {showStats ? 'Hide stats' : 'See the stats'}
              </button>
              <button
                type="button"
                className={showQuestions ? 'btn primary' : 'btn'}
                aria-expanded={showQuestions}
                disabled={!prep}
                onClick={() => setShowQuestions((open) => !open)}
              >
                Company questions
              </button>
            </div>
          </div>

          {showStats && (
            <div className="pt-5">
              <p className="eyebrow">Seniors placed</p>
              <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {selected.seniors.map((senior) => (
                  <li
                    key={`${senior.name}-${senior.batch}-${senior.profile}-${senior.linkedin}`}
                    className="text-center"
                  >
                    <SeniorPhoto senior={senior} />
                    <p className="mt-3 text-[15px] font-semibold text-[var(--st-on)]">{senior.name}</p>
                    <p className="text-[13px] text-[var(--st-accent-text)]">
                      {senior.profile || senior.placementType}
                    </p>
                    <p className="text-[12px] text-[var(--st-on-var)]">Batch {senior.batch}</p>
                    {senior.linkedin ? (
                      <a
                        href={senior.linkedin}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--st-accent-text)] hover:underline"
                      >
                        <Linkedin className="size-3.5" aria-hidden="true" />
                        LinkedIn
                      </a>
                    ) : (
                      <p className="mt-1 text-[12px] text-[var(--st-outline)]">No LinkedIn listed</p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {showQuestions && prep && (
            <div className="space-y-3 pt-5">
              <p className="eyebrow">Questions for {prep.name}</p>
              <p className="text-[15px] leading-relaxed text-[var(--st-on)]">{prep.publiclyKnownFocus}</p>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="sub space-y-1.5 p-4 text-[14px]">
                  <p className="eyebrow">Technologies</p>
                  {prep.coreTechnologies.map((item) => (
                    <p key={item}>• {item}</p>
                  ))}
                </div>
                <div className="sub space-y-1.5 p-4 text-[14px]">
                  <p className="eyebrow">Subjects</p>
                  {prep.keySubjects.map((item) => (
                    <p key={item}>• {item}</p>
                  ))}
                </div>
              </div>
              {prep.practiceQuestions.map((item) => (
                <article key={item.question} className="sub space-y-1.5 p-4 text-[14px]">
                  <span className="pill">{item.topic}</span>
                  <p className="font-semibold text-[var(--st-on)]">{item.question}</p>
                  <p className="text-[var(--st-on-var)]">
                    <strong className="text-[var(--st-accent-text)]">Guideline answer: </strong>
                    {item.guidelineAnswer}
                  </p>
                </article>
              ))}
              <p className="text-[12px] text-[var(--st-outline)]">{prep.sourceDisclosure}</p>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
