import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Copy,
  Check,
  Pin,
  Trash2,
  ExternalLink,
  Pencil,
  X,
  Save,
  NotebookPen,
  Link2,
  Code2,
  Sparkles,
  Bookmark
} from 'lucide-react';
import { STORAGE_KEYS, readStorage, writeStorage } from '../../utils/personalStorage';

type VaultCategory = 'catatan' | 'link' | 'kode' | 'prompt' | 'penting';

interface VaultItem {
  id: string;
  title: string;
  content: string;
  category: VaultCategory;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

const CATEGORY_META: Record<
  VaultCategory,
  { label: string; color: string; icon: React.ReactNode }
> = {
  catatan: {
    label: 'Catatan',
    color: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    icon: <NotebookPen className="h-3 w-3" />
  },
  link: {
    label: 'Link',
    color: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
    icon: <Link2 className="h-3 w-3" />
  },
  kode: {
    label: 'Kode',
    color: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    icon: <Code2 className="h-3 w-3" />
  },
  prompt: {
    label: 'Prompt AI',
    color: 'bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300',
    icon: <Sparkles className="h-3 w-3" />
  },
  penting: {
    label: 'Penting',
    color: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
    icon: <Bookmark className="h-3 w-3" />
  }
};

const SEED_ITEMS: VaultItem[] = [
  {
    id: 'seed-1',
    title: 'Template Prompt Review Kode',
    content:
      'Review kode TypeScript ini dari sisi performa, keamanan, dan edge case. Berikan saran perbaikan singkat beserta contoh kode bersihnya.',
    category: 'prompt',
    pinned: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'seed-2',
    title: 'Snippet Git Clean Branch',
    content: 'git status -s && git add . && git commit -m "chore: update"',
    category: 'kode',
    pinned: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
];

function extractFirstUrl(text: string): string | null {
  const match = text.match(/https?:\/\/[^\s)]+/i);
  return match ? match[0] : null;
}

export const QuickVaultTool: React.FC = () => {
  const [items, setItems] = useState<VaultItem[]>(() => {
    const raw = localStorage.getItem(STORAGE_KEYS.VAULT);
    if (!raw) return SEED_ITEMS;
    return readStorage<VaultItem[]>(STORAGE_KEYS.VAULT, []);
  });

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<VaultCategory>('catatan');
  const [filterCat, setFilterCat] = useState<'all' | VaultCategory>('all');
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editCategory, setEditCategory] = useState<VaultCategory>('catatan');

  useEffect(() => {
    writeStorage(STORAGE_KEYS.VAULT, items);
  }, [items]);

  const handleContentChange = (val: string) => {
    setContent(val);
    if (category === 'catatan' && /^https?:\/\/\S+/i.test(val.trim())) {
      setCategory('link');
    }
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedContent = content.trim();
    const trimmedTitle = title.trim();
    if (!trimmedContent && !trimmedTitle) return;

    const now = new Date().toISOString();
    const finalContent = trimmedContent || trimmedTitle;
    const finalTitle =
      trimmedTitle ||
      (extractFirstUrl(finalContent)
        ? finalContent.replace(/^https?:\/\//i, '').slice(0, 48)
        : finalContent.split('\n')[0].slice(0, 48));

    const newItem: VaultItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: finalTitle,
      content: finalContent,
      category,
      pinned: false,
      createdAt: now,
      updatedAt: now
    };

    setItems((prev) => [newItem, ...prev]);
    setTitle('');
    setContent('');
    setCategory('catatan');
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1600);
  };

  const handleTogglePin = (id: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, pinned: !item.pinned } : item))
    );
  };

  const handleDelete = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
    if (editingId === id) setEditingId(null);
  };

  const startEdit = (item: VaultItem) => {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditContent(item.content);
    setEditCategory(item.category);
  };

  const saveEdit = () => {
    if (!editingId) return;
    setItems((prev) =>
      prev.map((item) =>
        item.id === editingId
          ? {
              ...item,
              title: editTitle.trim() || item.title,
              content: editContent.trim() || item.content,
              category: editCategory,
              updatedAt: new Date().toISOString()
            }
          : item
      )
    );
    setEditingId(null);
  };

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...items]
      .filter((item) => {
        if (filterCat !== 'all' && item.category !== filterCat) return false;
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          item.content.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [items, filterCat, search]);

  return (
    <div className="space-y-6">
      {/* Quick Capture Form */}
      <form
        onSubmit={handleAdd}
        className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-2xs sm:p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
            Simpan Cepat (100% Lokal di Perangkat)
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(CATEGORY_META) as VaultCategory[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold transition ${
                  category === cat
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {CATEGORY_META[cat].icon}
                <span>{CATEGORY_META[cat].label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Judul singkat (opsional — otomatis terisi dari baris pertama)"
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
          />
          <textarea
            value={content}
            onChange={(e) => handleContentChange(e.target.value)}
            rows={3}
            placeholder="Tempel link, catatan cepat, snippet kode, atau prompt AI di sini..."
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-white"
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] text-slate-400">
              URL otomatis terdeteksi sebagai kategori Link.
            </span>
            <button
              type="submit"
              disabled={!content.trim() && !title.trim()}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              <span>Simpan ke Vault</span>
            </button>
          </div>
        </div>
      </form>

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setFilterCat('all')}
            className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              filterCat === 'all'
                ? 'bg-slate-900 text-white dark:bg-indigo-600'
                : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            Semua ({items.length})
          </button>
          {(Object.keys(CATEGORY_META) as VaultCategory[]).map((cat) => {
            const count = items.filter((i) => i.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setFilterCat(cat)}
                className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  filterCat === cat
                    ? 'bg-slate-900 text-white dark:bg-indigo-600'
                    : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {CATEGORY_META[cat].label} ({count})
              </button>
            );
          })}
        </div>

        <div className="relative sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari catatan / kode..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Vault List */}
      {filteredItems.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white/70 p-10 text-center dark:border-slate-700 dark:bg-slate-900/50">
          <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
            Vault masih kosong untuk filter ini
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Tambahkan catatan, link, snippet kode, atau prompt AI lewat form di atas.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredItems.map((item) => {
            const url = extractFirstUrl(item.content);
            const isEditing = editingId === item.id;
            const meta = CATEGORY_META[item.category];

            return (
              <div
                key={item.id}
                className={`flex min-w-0 flex-col justify-between rounded-3xl border p-5 shadow-2xs transition ${
                  item.pinned
                    ? 'border-indigo-300/80 bg-indigo-50/30 dark:border-indigo-500/40 dark:bg-indigo-950/20'
                    : 'border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                {isEditing ? (
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {(Object.keys(CATEGORY_META) as VaultCategory[]).map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setEditCategory(cat)}
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            editCategory === cat
                              ? 'bg-indigo-600 text-white'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {CATEGORY_META[cat].label}
                        </button>
                      ))}
                    </div>
                    <textarea
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      rows={4}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                      >
                        <X className="h-3.5 w-3.5" /> Batal
                      </button>
                      <button
                        type="button"
                        onClick={saveEdit}
                        className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-bold text-white"
                      >
                        <Save className="h-3.5 w-3.5" /> Simpan
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${meta.color}`}
                            >
                              {meta.icon}
                              {meta.label}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {new Date(item.updatedAt).toLocaleDateString('id-ID', {
                                day: 'numeric',
                                month: 'short'
                              })}
                            </span>
                          </div>
                          <h3 className="mt-2 text-sm font-extrabold text-slate-900 dark:text-white">
                            {item.title}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleTogglePin(item.id)}
                          className={`rounded-xl p-1.5 transition ${
                            item.pinned
                              ? 'text-indigo-600 hover:bg-indigo-100 dark:text-indigo-400 dark:hover:bg-slate-800'
                              : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800'
                          }`}
                          title={item.pinned ? 'Lepas sematan' : 'Sematkan'}
                        >
                          <Pin className={`h-4 w-4 ${item.pinned ? 'fill-current' : ''}`} />
                        </button>
                      </div>

                      <pre
                        className={`mt-2.5 max-h-40 max-w-full overflow-auto whitespace-pre-wrap break-words rounded-2xl p-3 text-xs leading-relaxed ${
                          item.category === 'kode'
                            ? 'bg-slate-900 font-mono text-emerald-300'
                            : 'bg-slate-50 font-sans text-slate-700 dark:bg-slate-950/60 dark:text-slate-300'
                        }`}
                      >
                        {item.content}
                      </pre>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopy(item.id, item.content)}
                          className="inline-flex items-center gap-1 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
                        >
                          {copiedId === item.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                              <span>Tersalin!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>Salin</span>
                            </>
                          )}
                        </button>
                        {url && (
                          <a
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-sky-400 hover:text-sky-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>Buka Link</span>
                          </a>
                        )}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                          title="Edit"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          className="rounded-xl p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                          title="Hapus"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

