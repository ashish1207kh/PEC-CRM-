'use client';
import { useState, useEffect } from 'react';
import { apiFetch } from '../../lib/api';
import type { Brand } from '../CollegeBrand';

const blank = { name: '', code: '', color: '#981A1E', logo: '', admin: '', email: '' };
type Row = Brand & { active: boolean };

export function Colleges() {
  const [rows, list] = useState<Row[]>([]);
  const [d, set] = useState(blank);
  const [mode, open] = useState('');
  const [busy, wait] = useState(false);
  const [msg, say] = useState('');
  const [token, show] = useState('');

  async function load() {
    try {
      list(await apiFetch<Row[]>('/colleges'));
    } catch {
      say('College directory unavailable. Check the platform owner configuration.');
    }
  }
  useEffect(() => {
    void load();
  }, []);
  useEffect(() => {
    if (!token) return;
    const t = setTimeout(() => show(''), 120000);
    return () => clearTimeout(t);
  }, [token]);

  function field(k: 'name' | 'code' | 'admin' | 'email', label: string) {
    return (
      <label>
        {label}
        <input
          className="mt-1 block w-full rounded-lg border p-3"
          required
          type={k === 'email' ? 'email' : 'text'}
          maxLength={k === 'code' ? 20 : 120}
          pattern={k === 'code' ? '[A-Z0-9][A-Z0-9\\-]{1,19}' : undefined}
          disabled={mode === 'edit' && k === 'code'}
          value={d[k]}
          onChange={(e) => set({ ...d, [k]: k === 'code' ? e.target.value.toUpperCase() : e.target.value })}
        />
      </label>
    );
  }

  return (
    <section className="mb-6 space-y-4 rounded-xl border bg-white p-5 text-sm text-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Colleges · {rows.length}</h2>
        <button
          type="button"
          disabled={busy}
          className="rounded-[10px] bg-[#981A1E] px-4 py-3 text-white"
          onClick={() => {
            set(blank);
            open('new');
            say('');
            show('');
          }}
        >
          + Add college
        </button>
      </div>
      <p role="status">{msg}</p>
      {token && (
        <div className="rounded-lg bg-orange-50 p-4">
          Send the administrator their college code and this single-use code privately. Use /activate within 24 hours.
          Hidden here after two minutes.
          <code className="my-2 block break-all">{token}</code>
          <button type="button" className="underline" onClick={() => show('')}>
            Hide code
          </button>
        </div>
      )}
      {mode && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            wait(true);
            say('');
            try {
              const res = await apiFetch<{ token?: string }>('/colleges' + (mode === 'edit' ? '/' + d.code : ''), {
                method: mode === 'edit' ? 'PATCH' : 'POST',
                body: JSON.stringify(d),
              });
              show(res.token || '');
              open('');
              say(d.code + ' saved.');
              await load();
            } catch (err) {
              say((err as Error).message);
            } finally {
              wait(false);
            }
          }}
        >
          <fieldset disabled={busy} className="grid gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
            {field('name', 'College name')}
            {field('code', 'Unique college code')}
            {mode === 'new' && (
              <>
                {field('admin', 'First administrator')}
                {field('email', 'Administrator email')}
              </>
            )}
            <label>
              Accent colour
              <input
                type="color"
                className="block h-10 w-full"
                value={d.color}
                onChange={(e) => set({ ...d, color: e.target.value })}
              />
            </label>
            <label>
              College logo · PNG, JPEG or WebP · 60 KB max
              <input
                className="block max-w-full"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  if (f.size > 61440) {
                    say('Choose a logo under 60 KB.');
                    e.target.value = '';
                    return;
                  }
                  const reader = new FileReader();
                  reader.onload = () => set((prev) => ({ ...prev, logo: String(reader.result) }));
                  reader.readAsDataURL(f);
                }}
              />
            </label>
            <div className="flex items-center gap-3 border-l-4 pl-3" style={{ borderColor: d.color }}>
              {d.logo && <img src={d.logo} alt="Logo preview" width="44" />}
              {d.name}
            </div>
            <div className="flex gap-4">
              <button type="submit" className="rounded-lg bg-slate-900 p-3 text-white">
                {busy ? 'Saving…' : 'Save college'}
              </button>
              <button type="button" onClick={() => open('')}>
                Cancel
              </button>
            </div>
          </fieldset>
        </form>
      )}
      {rows.map((r) => (
        <div key={r.code} className="flex flex-wrap items-center gap-3 border-t pt-4">
          <strong className="mr-auto border-l-4 pl-3" style={{ borderColor: r.color }}>
            {r.name}
            <small className="block text-slate-500">
              {r.code} · {r.active ? 'Active' : 'Inactive'}
            </small>
          </strong>
          {r.active && (
            <>
              <a className="underline" href={'/college/' + r.code + '/login'}>
                Login page
              </a>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(location.origin + '/college/' + r.code + '/login');
                    say('Login link copied.');
                  } catch {
                    say('Copy the login page link manually.');
                  }
                }}
              >
                Copy link
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  wait(true);
                  try {
                    const b = await apiFetch<Brand>('/colleges/brand/' + r.code);
                    set({ ...blank, ...b, logo: b.logo || '' });
                    open('edit');
                    show('');
                    say('');
                  } catch {
                    say('Unable to load branding.');
                  } finally {
                    wait(false);
                  }
                }}
              >
                Edit branding
              </button>
            </>
          )}
        </div>
      ))}
    </section>
  );
}
